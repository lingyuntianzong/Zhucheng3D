import { legacyBuildings } from '../world/ordinaryBuildings';
import * as THREE from 'three';
import { AnchorSpec, LightingPreset, WorldManifest } from '../types/world';
import { terrainField } from '../world/terrain';
import { BuildingDoorPortal } from './types';
import { HALL_ENTRANCES } from '../landmarks/hallEntrances';
import { cafeDoor } from '../landmarks/renmin/blocks';

interface Site {
  door: BuildingDoorPortal;
  room: BuiltInterior;
  width: number;
  depth: number;
  height: number;
}

interface BuiltInterior {
  group: THREE.Group;
  pointLights: { light: THREE.PointLight; dayIntensity: number; duskIntensity: number; nightIntensity: number }[];
  windowMats: { mat: THREE.MeshStandardMaterial; dayEmissive: number; duskEmissive: number; nightEmissive: number }[];
  animatedLanterns: { obj: THREE.Object3D; phase: number; amp: number }[];
  animatedAccents: { mat: THREE.MeshStandardMaterial; base: number; amp: number; speed: number; phase: number }[];
}

/** Recursively flag an Object3D and all descendant meshes as non-collidable */
function markNonCollidable(obj: THREE.Object3D): void {
  obj.userData.nonCollidable = true;
  obj.traverse((child) => {
    child.userData.nonCollidable = true;
  });
}

/** Create a procedural CanvasTexture with helper draw callback */
function makeCanvasTex(
  w: number,
  h: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  draw(ctx, w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  if (repeatX !== 1 || repeatY !== 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  return tex;
}

/** Create weathered granite texture for exterior city wall stairs & waterfront steps */
function createWeatheredGraniteTexture(repeatX = 2, repeatY = 2): THREE.CanvasTexture {
  return makeCanvasTex(
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = '#b9b4aa';
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 950; i++) {
        const rx = (i * 73) % w;
        const ry = (i * 139) % h;
        const shade = 152 + ((i * 29) % 58);
        ctx.fillStyle = `rgb(${shade},${shade - 3},${shade - 8})`;
        ctx.fillRect(rx, ry, 2 + (i % 4), 2 + ((i * 3) % 3));
      }
      ctx.strokeStyle = 'rgba(72, 68, 62, 0.34)';
      ctx.lineWidth = 2;
      for (let y = 0; y <= h; y += 64) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }
      for (let row = 0; row < 4; row++) {
        const off = (row % 2) * 48;
        for (let x = off; x < w; x += 96) {
          ctx.beginPath();
          ctx.moveTo(x, row * 64);
          ctx.lineTo(x, (row + 1) * 64);
          ctx.stroke();
        }
      }
    },
    repeatX,
    repeatY,
  );
}

/** Create dark ancient brick masonry texture for Chaoran Tai staircase buttresses */
function createCityBrickTexture(repeatX = 2, repeatY = 2): THREE.CanvasTexture {
  return makeCanvasTex(
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = '#6f747b';
      ctx.fillRect(0, 0, w, h);
      const rowH = 32;
      const colW = 64;
      for (let r = 0; r < h / rowH; r++) {
        const off = (r % 2) * (colW * 0.5);
        for (let c = -1; c <= w / colW; c++) {
          const v = 96 + (((r * 17 + c * 31) & 15) * 2);
          ctx.fillStyle = `rgb(${v},${v + 3},${v + 7})`;
          ctx.fillRect(c * colW + off + 2, r * rowH + 2, colW - 4, rowH - 4);
        }
      }
    },
    repeatX,
    repeatY,
  );
}

/** Create warm wood plank texture for café, loft & classical timber halls */
function createWoodPlankTexture(baseHex: string, grainHex: string, repeatX = 4, repeatY = 4): THREE.CanvasTexture {
  return makeCanvasTex(
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = baseHex;
      ctx.fillRect(0, 0, w, h);
      const planks = 8;
      const ph = h / planks;
      for (let p = 0; p < planks; p++) {
        ctx.fillStyle = p % 2 === 0 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.05)';
        ctx.fillRect(0, p * ph, w, ph);
        ctx.strokeStyle = grainHex;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(0, p * ph);
        ctx.lineTo(w, p * ph);
        ctx.stroke();
        // Subtle grain lines
        ctx.strokeStyle = 'rgba(0,0,0,0.07)';
        ctx.lineWidth = 1;
        for (let g = 1; g < 4; g++) {
          const gy = p * ph + (g * ph) / 4;
          ctx.beginPath();
          ctx.moveTo(0, gy);
          ctx.bezierCurveTo(w * 0.33, gy + 2, w * 0.66, gy - 2, w, gy);
          ctx.stroke();
        }
        // Plank end seam
        const seamX = ((p * 89 + 40) % (w - 32)) + 16;
        ctx.strokeStyle = grainHex;
        ctx.beginPath();
        ctx.moveTo(seamX, p * ph);
        ctx.lineTo(seamX, (p + 1) * ph);
        ctx.stroke();
      }
    },
    repeatX,
    repeatY,
  );
}

/** Create stone / marble / terrazzo tile floor texture */
function createTileFloorTexture(
  baseHex: string,
  veinHex: string,
  groutHex: string,
  tiles = 4,
  repeatX = 5,
  repeatY = 5,
): THREE.CanvasTexture {
  return makeCanvasTex(
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = baseHex;
      ctx.fillRect(0, 0, w, h);
      const step = w / tiles;
      for (let r = 0; r < tiles; r++) {
        for (let c = 0; c < tiles; c++) {
          ctx.fillStyle = (r + c) % 2 === 0 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.03)';
          ctx.fillRect(c * step, r * step, step, step);
        }
      }
      ctx.strokeStyle = veinHex;
      ctx.lineWidth = 1.2;
      for (let i = 0; i < 18; i++) {
        const x0 = (i * 53) % w;
        const y0 = (i * 97) % h;
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.quadraticCurveTo(x0 + 28, y0 + 18, x0 + 56, y0 - 12);
        ctx.stroke();
      }
      ctx.strokeStyle = groutHex;
      ctx.lineWidth = 2;
      for (let i = 0; i <= tiles; i++) {
        ctx.beginPath();
        ctx.moveTo(i * step, 0);
        ctx.lineTo(i * step, h);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, i * step);
        ctx.lineTo(w, i * step);
        ctx.stroke();
      }
    },
    repeatX,
    repeatY,
  );
}

/** Create a clean walkable staircase with overlapping steps, solid side stringers, and optional railings */
function addWalkableStaircase(
  parent: THREE.Group,
  opts: {
    startX: number;
    startY: number;
    startZ: number;
    dirX: number; // unit direction of ascent in XZ
    dirZ: number;
    length: number;
    height: number;
    width: number;
    stepCount: number;
    treadMat: THREE.Material;
    riserMat: THREE.Material;
    railMat?: THREE.Material;
    railLeft?: boolean;
    railRight?: boolean;
    solidUnder?: boolean;
  },
): void {
  const {
    startX,
    startY,
    startZ,
    dirX,
    dirZ,
    length,
    height,
    width,
    stepCount,
    treadMat,
    riserMat,
    railMat,
    railLeft = false,
    railRight = false,
    solidUnder = true,
  } = opts;

  const stairGroup = new THREE.Group();
  const rotY = Math.atan2(dirX, dirZ); // local +Z aligns with (dirX, dirZ)
  stairGroup.position.set(startX, startY, startZ);
  stairGroup.rotation.y = rotY;

  const stepRise = height / stepCount;
  const stepTread = length / stepCount;

  // Individual crisp walkable steps with slight overlap so ground raycasts never slip between treads
  for (let i = 0; i < stepCount; i++) {
    const topY = (i + 1) * stepRise;
    const stepH = solidUnder ? topY : Math.max(stepRise + 0.14, 0.28);
    const cz = (i + 0.5) * stepTread;
    const treadDepth = stepTread + 0.04;

    const riser = new THREE.Mesh(new THREE.BoxGeometry(width, stepH, treadDepth), riserMat);
    riser.position.set(0, topY - stepH * 0.5, cz);
    riser.castShadow = true;
    riser.receiveShadow = true;
    stairGroup.add(riser);

    // Thin contrasting granite/oak tread cap on top of each step
    const cap = new THREE.Mesh(new THREE.BoxGeometry(width + 0.04, 0.05, treadDepth + 0.02), treadMat);
    cap.position.set(0, topY - 0.024, cz);
    cap.receiveShadow = true;
    stairGroup.add(cap);
  }

  // Smooth sloped collision-backing stringer flush beneath nosings for hitch-free descent
  const slopeLen = Math.hypot(length, height);
  const slopeAngle = Math.atan2(height, length);
  const backing = new THREE.Mesh(new THREE.BoxGeometry(width - 0.04, 0.14, slopeLen), riserMat);
  backing.position.set(0, height * 0.5 - 0.09, length * 0.5);
  backing.rotation.x = -slopeAngle;
  stairGroup.add(backing);

  // Optional side handrails & posts
  if (railMat && (railLeft || railRight)) {
    const sides: number[] = [];
    if (railLeft) sides.push(width * 0.5 - 0.06);
    if (railRight) sides.push(-width * 0.5 + 0.06);
    for (const sx of sides) {
      const topRail = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.09, slopeLen + 0.2), railMat);
      topRail.position.set(sx, height * 0.5 + 0.94, length * 0.5);
      topRail.rotation.x = -slopeAngle;
      topRail.castShadow = true;
      stairGroup.add(topRail);

      const midRail = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, slopeLen), railMat);
      midRail.position.set(sx, height * 0.5 + 0.52, length * 0.5);
      midRail.rotation.x = -slopeAngle;
      stairGroup.add(midRail);

      const postCount = Math.max(3, Math.round(length / 1.35) + 1);
      for (let p = 0; p < postCount; p++) {
        const t = p / (postCount - 1);
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.98, 0.09), railMat);
        post.position.set(sx, t * height + 0.49, t * length);
        post.castShadow = true;
        stairGroup.add(post);
      }
    }
  }

  parent.add(stairGroup);
}

/** Add a clean glass/wood/stone safety railing along an edge segment between (x1, z1) and (x2, z2) at floorY */
function addBalustradeRun(
  parent: THREE.Group,
  x1: number,
  z1: number,
  x2: number,
  z2: number,
  floorY: number,
  height: number,
  frameMat: THREE.Material,
  panelMat?: THREE.Material,
): void {
  const dx = x2 - x1;
  const dz = z2 - z1;
  const len = Math.hypot(dx, dz);
  if (len < 0.15) return;
  const rotY = -Math.atan2(dz, dx);
  const mx = (x1 + x2) * 0.5;
  const mz = (z1 + z2) * 0.5;

  const g = new THREE.Group();
  g.position.set(mx, floorY, mz);
  g.rotation.y = rotY;

  // Top handrail
  const topBar = new THREE.Mesh(new THREE.BoxGeometry(len + 0.08, 0.09, 0.11), frameMat);
  topBar.position.y = height;
  topBar.castShadow = true;
  g.add(topBar);

  // Bottom curb rail
  const botBar = new THREE.Mesh(new THREE.BoxGeometry(len, 0.08, 0.09), frameMat);
  botBar.position.y = 0.05;
  g.add(botBar);

  if (panelMat) {
    const panel = new THREE.Mesh(new THREE.BoxGeometry(len - 0.1, height - 0.14, 0.04), panelMat);
    panel.position.y = height * 0.5 + 0.02;
    g.add(panel);
  } else {
    const midBar = new THREE.Mesh(new THREE.BoxGeometry(len, 0.06, 0.07), frameMat);
    midBar.position.y = height * 0.52;
    g.add(midBar);
  }

  const posts = Math.max(2, Math.round(len / 1.8) + 1);
  for (let i = 0; i < posts; i++) {
    const t = i / (posts - 1) - 0.5;
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.1, height, 0.1), frameMat);
    post.position.set(t * len, height * 0.5, 0);
    post.castShadow = true;
    g.add(post);
  }

  parent.add(g);
}

/** Hinges are on the jambs. No closed panel or collision plane across the 3 m opening. */
function addOpenDoor(parent: THREE.Group, wallZ: number, frameColor: number, doorColor: number) {
  const frame = new THREE.MeshStandardMaterial({color: frameColor});
  const wood = new THREE.MeshStandardMaterial({color: doorColor});
  const brass = new THREE.MeshStandardMaterial({color: 0xd4ae68, metalness: .6});
  for (const side of [-1, 1]) {
    const jamb = new THREE.Mesh(new THREE.BoxGeometry(.16, 3.14, .7), frame);
    jamb.position.set(1.57 * side, 1.57, wallZ + .14);
    const leaf = new THREE.Mesh(new THREE.BoxGeometry(.1, 2.94, 1.46), wood);
    leaf.position.set(1.53 * side, 1.49, wallZ - .76);
    const pull = new THREE.Mesh(new THREE.BoxGeometry(.08, .56, .065), brass);
    pull.position.set(1.45 * side, 1.14, wallZ - 1.31);
    parent.add(jamb, leaf, pull);
  }
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(3.38, .17, .74), frame);
  lintel.position.set(0, 3.08, wallZ + .14);
  parent.add(lintel);
}

function addRoomShell(
  parent: THREE.Group,
  minX: number,
  maxX: number,
  minZ: number,
  maxZ: number,
  height: number,
  floorMat: THREE.Material,
  wallMat: THREE.Material,
  ceilingMat: THREE.Material,
  trimMat?: THREE.Material,
  glazedFront = false,
): void {
  const w = maxX - minX;
  const d = maxZ - minZ;
  const cx = (minX + maxX) * 0.5;
  const cz = (minZ + maxZ) * 0.5;
  const thick = 0.5;

  // Solid floor slab (top at y = 0.00)
  const floor = new THREE.Mesh(new THREE.BoxGeometry(w + thick * 2, 0.44, d + thick * 2), floorMat);
  floor.position.set(cx, -0.22, cz);
  floor.receiveShadow = true;
  parent.add(floor);

  // Ceiling slab (underside at y = height)
  const ceiling = new THREE.Mesh(new THREE.BoxGeometry(w + thick * 2, 0.44, d + thick * 2), ceilingMat);
  ceiling.position.set(cx, height + 0.22, cz);
  parent.add(ceiling);

  // North (-Z), South (+Z), West (-X), East (+X) solid walls
  const north = new THREE.Mesh(new THREE.BoxGeometry(w + thick * 2, height, thick), wallMat);
  north.position.set(cx, height * 0.5, minZ - thick * 0.5);
  north.receiveShadow = true;
  const wing = (w + thick * 2 - 3) / 2;
  for (const side of [-1, 1]) {
    // The street building already supplies solid glass. Keep only the spandrel
    // above that glass, not an opaque wall directly behind the display window.
    const opening = glazedFront ? 4.35 : 0;
    const south = new THREE.Mesh(new THREE.BoxGeometry(wing, height - opening, thick), wallMat);
    south.position.set(side * (1.5 + wing / 2), (height + opening) / 2, maxZ + thick / 2);
    south.receiveShadow = true;
    parent.add(south);
    if (trimMat) {
      const base = new THREE.Mesh(new THREE.BoxGeometry(wing - thick, .22, .08), trimMat);
      base.position.set(side * (1.5 + (wing - thick) / 2), .11, maxZ - .04);
      parent.add(base);
    }
  }
  const transom = new THREE.Mesh(new THREE.BoxGeometry(3, height - 3, thick), wallMat);
  transom.position.set(0, (height + 3) / 2, maxZ + thick / 2);
  parent.add(transom);
  const west = new THREE.Mesh(new THREE.BoxGeometry(thick, height, d), wallMat);
  west.position.set(minX - thick * 0.5, height * 0.5, cz);
  west.receiveShadow = true;
  const east = new THREE.Mesh(new THREE.BoxGeometry(thick, height, d), wallMat);
  east.position.set(maxX + thick * 0.5, height * 0.5, cz);
  east.receiveShadow = true;
  parent.add(north, west, east);

  if (trimMat) {
    // The skirting ends at each jamb.
    const baseN = new THREE.Mesh(new THREE.BoxGeometry(w, 0.22, 0.08), trimMat);
    baseN.position.set(cx, 0.11, minZ + 0.04);
    const baseW = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.22, d), trimMat);
    baseW.position.set(minX + 0.04, 0.11, cz);
    const baseE = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.22, d), trimMat);
    baseE.position.set(maxX - 0.04, 0.11, cz);
    parent.add(baseN, baseW, baseE);
  }
}

/** Architectural additions, permanently mounted in the same space as terrain and traffic. */
export class EnterableBuildingsManager {
  readonly exteriorAdditionsGroup = new THREE.Group();
  private readonly sites: Site[] = [];
  private readonly exteriorLanternMats: THREE.MeshStandardMaterial[] = [];
  private readonly lights = [new THREE.PointLight(0xffffff, 0), new THREE.PointLight(0xffffff, 0)];
  private currentPreset: LightingPreset = 'sunny';
  private active: Site | null = null;
  private nearest: Site | null = null;

  constructor(manifest: WorldManifest) {
    this.exteriorAdditionsGroup.name = 'enterable_exterior_additions';
    this.exteriorAdditionsGroup.add(...this.lights);
    const anchors = manifest.anchors;
    const findAnchor = (id: string): AnchorSpec | undefined => anchors.find((a) => a.id === id);

    // 1. Open-world additive walkable stairs & access bridges
    const chaoran = findAnchor('chaoran_tai');
    if (chaoran) {
      this.buildChaoranTaiWalkableAccess(chaoran);
    }
    const cangwan = findAnchor('cangwan_park');
    if (cangwan) {
      this.buildCangwanWaterfrontSteps(cangwan);
    }
    const weihe = findAnchor('weihe_park');
    if (weihe) {
      this.buildWeiheWaterfrontSteps(weihe);
    }

    for (const e of HALL_ENTRANCES) {
      const anchor = findAnchor(e.anchorId);
      if (!anchor) continue;
      const { id, yaw, width, depth, height } = e;
      const x = anchor.x + e.x, z = anchor.z + e.z;
      const y = terrainField.getHeight(anchor.x, anchor.z) + e.y;
      const theme = id.startsWith('school_hall_') ? 'school_hall' : id;
      let room: BuiltInterior;
      switch (theme) {
        case 'chaoran_hall': room = this.buildChaoranHallInterior(); break;
        case 'museum_hall': room = this.buildMuseumHallInterior(); break;
        case 'dinosaur_hall': room = this.buildDinosaurHallInterior(); break;
        case 'school_hall': room = this.buildSchoolHallInterior(); break;
        default: throw new Error(`Missing hall geometry: ${id}`);
      }
      this.mount({ id, x, y, z, yaw, theme, name: anchor.name, subtitle: '沿门厅步入 · 室内为推演布置' },
        room, width, depth, height);
    }
    // Keep the historic debug ID; the aerial roof does not establish a tenant.
    const cafe = legacyBuildings();
    const { x, y, z, yaw } = cafeDoor;
    this.mount({ id: 'heping_cafe', x, y: terrainField.getHeight(x, z) + y, z, yaw,
      name: cafe ? '老城书咖' : '人民东路沿街门厅', theme: 'heping_cafe',
      subtitle: cafe ? '沿街书咖 · 示意店址与布置' : '门位与室内为推演，商户未核实' },
      cafe ? this.buildHepingCafeInterior() : this.buildStreetLobby(), 15, 13, 5.24);
    this.applyLighting('sunny');
  }

  private mount(door: BuildingDoorPortal, room: BuiltInterior, width: number, depth: number, height: number) {
    // All five distinct plans end at z=7 with 0.5 m of masonry. Recess the
    // outer skin by 2 cm, within the overlap of the threshold and landing.
    room.group.rotation.y = door.yaw;
    room.group.position.set(door.x - 7.52 * Math.sin(door.yaw), door.y, door.z - 7.52 * Math.cos(door.yaw));
    room.group.name = `interior_${door.id}`;
    this.exteriorAdditionsGroup.add(room.group);
    this.sites.push({door, room, width, depth, height});
  }

  getPortals(): readonly BuildingDoorPortal[] {
    return this.sites.map(({door}) => ({...door}));
  }

  getActiveInterior() { return this.active?.door ?? null; }

  /** The only result of passing a threshold is a location label. No controller writes. */
  locate(x: number, y: number, z: number): BuildingDoorPortal | null {
    this.active = null;
    let near: BuildingDoorPortal | null = null;
    for (const site of this.sites) {
      const d = site.door, dx = x - d.x, dz = z - d.z, dy = y - d.y;
      const u = dx * Math.cos(d.yaw) - dz * Math.sin(d.yaw);
      const v = dx * Math.sin(d.yaw) + dz * Math.cos(d.yaw);
      if (Math.abs(u) < site.width / 2 && v < -.02 && v > -site.depth && dy > -.25 && dy < site.height - .44) {
        this.active = site;
        return null;
      }
      if (Math.abs(u) < 2.3 && v >= 0 && v < 4 && Math.abs(dy) < 1.3) near = d;
    }
    return near;
  }

  // Two light slots follow the closest hall. Adding six hemispheres or all the
  // local fixtures to the scene would brighten the entire city and recompile shaders.
  private updateLights() {
    for (const [i, light] of this.lights.entries()) {
      const room = this.nearest?.room;
      if (!room) { light.intensity = 0; continue; }
      const source = room.pointLights[i];
      light.copy(source.light);
      light.position.applyQuaternion(room.group.quaternion).add(room.group.position);
      light.intensity = 3 * (this.currentPreset === 'sunny' ? source.dayIntensity :
        this.currentPreset === 'dusk' ? source.duskIntensity : source.nightIntensity);
    }
  }

  updateTime(elapsedSec: number, camera: THREE.Vector3) {
    let closest: Site | null = null, best = 65 * 65;
    for (const site of this.sites) {
      const dist = site.room.group.position.distanceToSquared(camera);
      if (dist < best) { closest = site; best = dist; }
    }
    if (closest !== this.nearest) {
      this.nearest = closest;
      this.updateLights();
    }
    if (closest) {
      const lanterns = closest.room.animatedLanterns;
      for (let i = 0; i < lanterns.length; i++) {
        const l = lanterns[i];
        l.obj.rotation.z = Math.sin(elapsedSec * 1.25 + l.phase) * l.amp;
        l.obj.rotation.x = Math.cos(elapsedSec * 0.95 + l.phase) * l.amp * 0.6;
      }
      const accents = closest.room.animatedAccents;
      for (let i = 0; i < accents.length; i++) {
        const a = accents[i];
        a.mat.emissiveIntensity = a.base + Math.sin(elapsedSec * a.speed + a.phase) * a.amp;
      }
    }
  }

  applyLighting(preset: LightingPreset): void {
    this.currentPreset = preset;

    // Exterior Chaoran Tai staircase lanterns
    const lanternEm = preset === 'night' ? 1.35 : preset === 'dusk' ? 0.75 : 0.18;
    for (const m of this.exteriorLanternMats) {
      m.emissiveIntensity = lanternEm;
    }

    this.updateLights();
    for (const { room } of this.sites) {
      for (const wm of room.windowMats) {
        wm.mat.emissiveIntensity = preset === 'sunny' ? wm.dayEmissive : preset === 'dusk' ? wm.duskEmissive : wm.nightEmissive;
      }
    }
  }

  /**
   * 1. Chaoran Tai City Wall Granite Staircase, Over-Parapet Arch-Step Bridge & Hall Porch Steps
   * Exact 1:1 local coordinate match with src/landmarks/chaoranTai.ts!
   */
  private buildChaoranTaiWalkableAccess(anchor: AnchorSpec): void {
    const group = new THREE.Group();
    group.name = 'chaoran_tai_walkable_stairs';
    group.position.set(anchor.x, terrainField.getHeight(anchor.x, anchor.z), anchor.z);
    const rotY = Math.atan2(anchor.spawn.x - anchor.x, anchor.spawn.z - anchor.z);
    group.rotation.y = rotY;

    const graniteTex = createWeatheredGraniteTexture(3, 2);
    const brickTex = createCityBrickTexture(2, 2);
    const treadMat = new THREE.MeshStandardMaterial({
      map: graniteTex,
      color: 0xd8d3c9,
      roughness: 0.88,
      metalness: 0.04,
    });
    const riserMat = new THREE.MeshStandardMaterial({
      map: graniteTex,
      color: 0xb4afa4,
      roughness: 0.92,
    });
    const masonryMat = new THREE.MeshStandardMaterial({
      map: brickTex,
      color: 0x868b92,
      roughness: 0.93,
    });
    const railStoneMat = new THREE.MeshStandardMaterial({
      color: 0x676b72,
      roughness: 0.84,
      metalness: 0.06,
    });
    const lanternGlowMat = new THREE.MeshStandardMaterial({
      color: 0xffe4aa,
      emissive: new THREE.Color(0xffb448),
      emissiveIntensity: 0.18,
      roughness: 0.35,
    });
    this.exteriorLanternMats.push(lanternGlowMat);

    // (a1) South Approach Entry Staircase beside East Corner Bastion (x = 41.7, z = 19.4 -> 14.4, y = 0 -> 2.22m)
    // Clears the East Corner Bastion plinth (x >= 43.0) and smoothly bridges OVER the lower ramp curb!
    addWalkableStaircase(group, {
      startX: 41.7,
      startY: 0.0,
      startZ: 19.4,
      dirX: 0,
      dirZ: -1,
      length: 5.0,
      height: 2.22,
      width: 2.4,
      stepCount: 10, // rise 0.222m, tread 0.50m
      treadMat,
      riserMat,
      railMat: railStoneMat,
      railLeft: true,
      railRight: true,
      solidUnder: true,
    });

    // Lower Turn Landing Platform (x ∈ [40.40, 42.95], z ∈ [10.68, 14.45], top y = 2.22m)
    const lowerLanding = new THREE.Mesh(new THREE.BoxGeometry(2.55, 2.22, 3.77), masonryMat);
    lowerLanding.position.set(41.68, 1.11, 12.565);
    lowerLanding.castShadow = true;
    lowerLanding.receiveShadow = true;
    group.add(lowerLanding);
    const lowerLandingCap = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.1, 3.82), treadMat);
    lowerLandingCap.position.set(41.68, 2.18, 12.565);
    lowerLandingCap.receiveShadow = true;
    group.add(lowerLandingCap);
    // Low stone guard rail on east edge of lower landing (south & west remain wide open for stair flow)
    addBalustradeRun(group, 42.88, 10.74, 42.88, 14.38, 2.22, 0.78, railStoneMat);

    // Subtle stone guide lanterns flanking the ground stair entrance at z = 19.8
    for (const lx of [40.2, 43.2]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.46, 1.45, 0.46), riserMat);
      post.position.set(lx, 0.725, 19.8);
      post.castShadow = true;
      const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.42, 0.32), lanternGlowMat);
      bulb.position.set(lx, 1.66, 19.8);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(0.45, 0.34, 4), railStoneMat);
      cap.rotation.y = Math.PI * 0.25;
      cap.position.set(lx, 2.02, 19.8);
      group.add(post, bulb, cap);
    }

    // (a2) Main East-Side City Wall Granite Staircase along the ancient stone ramp
    // Climbs WEST from x = 40.45 (y = 2.22m) to x = 22.15 (y = 11.00m) along z = 12.15 (width 2.95m)
    // Lands flush onto the Crest Pier (x ∈ [19.55, 22.15], y = 11.00m) with zero blocking or z-fighting!
    const mainSpanX = 18.3;
    const mainRiseY = 8.78;
    addWalkableStaircase(group, {
      startX: 40.45,
      startY: 2.22,
      startZ: 12.15,
      dirX: -1,
      dirZ: 0,
      length: mainSpanX,
      height: mainRiseY,
      width: 2.95,
      stepCount: 38, // rise 0.231m, tread 0.482m
      treadMat,
      riserMat,
      solidUnder: false,
    });

    // Solid masonry wedge filling cleanly between our stepped granite treads and existing rampDeck underneath
    const wedgeLen = Math.hypot(mainSpanX, mainRiseY);
    const wedgeAng = Math.atan2(mainRiseY, mainSpanX);
    const mainMidX = 40.45 - mainSpanX * 0.5;
    const stairFiller = new THREE.Mesh(new THREE.BoxGeometry(wedgeLen, 1.35, 2.92), masonryMat);
    stairFiller.position.set(mainMidX, 2.22 + mainRiseY * 0.5 - 0.76, 12.15);
    stairFiller.rotation.z = -wedgeAng;
    stairFiller.castShadow = true;
    stairFiller.receiveShadow = true;
    group.add(stairFiller);

    // Matching granite outer parapet coping along south edge of main staircase (z = 13.66)
    const stairRail = new THREE.Mesh(new THREE.BoxGeometry(wedgeLen + 0.25, 0.78, 0.28), railStoneMat);
    stairRail.position.set(mainMidX, 2.22 + mainRiseY * 0.5 + 0.36, 13.66);
    stairRail.rotation.z = -wedgeAng;
    stairRail.castShadow = true;
    group.add(stairRail);

    // (b) Crest Landing & Over-Parapet Arch-Step Bridge
    // Crest pier supports both the crest landing (z ∈ [10.65, 13.65]) & south ascending flight (z ∈ [13.65, 18.50])
    const crestPier = new THREE.Mesh(new THREE.BoxGeometry(2.6, 11.0, 7.85), masonryMat);
    crestPier.position.set(20.85, 5.5, 14.575);
    crestPier.castShadow = true;
    crestPier.receiveShadow = true;
    group.add(crestPier);

    const crestCap = new THREE.Mesh(new THREE.BoxGeometry(2.64, 0.12, 3.05), treadMat);
    crestCap.position.set(20.85, 10.96, 12.175);
    crestCap.receiveShadow = true;
    group.add(crestCap);
    // North edge safety balustrade only (east edge opens to main stairs, south edge opens to bridge flight!)
    addBalustradeRun(group, 19.62, 10.72, 22.08, 10.72, 11.0, 0.82, railStoneMat);

    // 6-step stone flight ascending SOUTH along the central bastion flank (z = 13.65 -> 16.05, y = 11.00 -> 12.52m)
    // Positioned cleanly south of East Side Hall (which ends at z = 12.1) and clears the x = 19.2 merlons (top 12.40m)!
    addWalkableStaircase(group, {
      startX: 20.85,
      startY: 11.0,
      startZ: 13.65,
      dirX: 0,
      dirZ: 1,
      length: 2.4,
      height: 1.52,
      width: 2.5,
      stepCount: 6, // rise 0.253m, tread 0.40m
      treadMat,
      riserMat,
      railMat: railStoneMat,
      railLeft: true,
      railRight: false,
      solidUnder: true,
    });

    // Upper Over-Parapet Arch-Bridge Deck (x ∈ [18.45, 22.15], z ∈ [16.00, 18.50], top y = 12.52m)
    // Cleanly clears the x = 19.2 battlement merlons (top 12.40m) with zero clipping!
    const bridgeDeck = new THREE.Mesh(new THREE.BoxGeometry(3.75, 0.34, 2.52), treadMat);
    bridgeDeck.position.set(20.3, 12.35, 17.25);
    bridgeDeck.castShadow = true;
    bridgeDeck.receiveShadow = true;
    group.add(bridgeDeck);

    // Supporting side masonry cheek under east half of upper bridge deck
    const bridgeEastSup = new THREE.Mesh(new THREE.BoxGeometry(2.55, 1.55, 2.52), masonryMat);
    bridgeEastSup.position.set(20.85, 11.6, 17.25);
    group.add(bridgeEastSup);

    // Low dark-stone safety balustrades framing the upper over-parapet bridge deck
    addBalustradeRun(group, 18.52, 18.44, 22.08, 18.44, 12.52, 0.84, railStoneMat);
    addBalustradeRun(group, 22.08, 16.05, 22.08, 18.44, 12.52, 0.84, railStoneMat);
    addBalustradeRun(group, 18.52, 16.05, 19.55, 16.05, 12.52, 0.84, railStoneMat);

    // 7-step stone flight descending WEST from bridge crest (x = 18.48, y = 12.52m) onto Chaoran Tai bastion deck (x = 15.12, y = 10.90m)
    addWalkableStaircase(group, {
      startX: 15.12,
      startY: 10.9,
      startZ: 17.25,
      dirX: 1,
      dirZ: 0,
      length: 3.36,
      height: 1.62,
      width: 2.5,
      stepCount: 7, // rise 0.231m, tread 0.48m
      treadMat,
      riserMat,
      railMat: railStoneMat,
      railLeft: true,
      railRight: true,
      solidUnder: true,
    });

    // Warm traditional bridge crest stone lantern welcoming visitors onto Chaoran Tai terrace
    const crestLanternBase = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.72, 0.42), railStoneMat);
    crestLanternBase.position.set(18.55, 12.88, 18.38);
    const crestLanternBulb = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.36, 0.28), lanternGlowMat);
    crestLanternBulb.position.set(18.55, 13.42, 18.38);
    const crestLanternCap = new THREE.Mesh(new THREE.ConeGeometry(0.38, 0.28, 4), railStoneMat);
    crestLanternCap.rotation.y = Math.PI * 0.25;
    crestLanternCap.position.set(18.55, 13.72, 18.38);
    group.add(crestLanternBase, crestLanternBulb, crestLanternCap);

    // (c) Front Porch Granite Steps up to Chaoran Tai Main Hall Podium (bastion deck y = 10.90 -> podium y = 11.30 at z = 12.55)
    addWalkableStaircase(group, {
      startX: 0,
      startY: 10.9,
      startZ: 13.75,
      dirX: 0,
      dirZ: -1,
      length: 1.25,
      height: 0.42,
      width: 5.2,
      stepCount: 2, // rise 0.21m, tread 0.625m
      treadMat,
      riserMat,
      solidUnder: true,
    });
    for (const sx of [-2.82, 2.82]) {
      const cheek = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.56, 1.38), railStoneMat);
      cheek.position.set(sx, 11.18, 13.12);
      cheek.castShadow = true;
      group.add(cheek);
    }

    this.exteriorAdditionsGroup.add(group);
  }

  /**
   * 2a. Cangwan Park Waterfront Access Granite Steps (west balcony edge + south shoreline)
   * Lets players walk smoothly into Cangwan Lake to swim and walk effortlessly back out!
   */
  private buildCangwanWaterfrontSteps(anchor: AnchorSpec): void {
    const group = new THREE.Group();
    group.name = 'cangwan_waterfront_steps';
    group.position.y = terrainField.getHeight(anchor.x, anchor.z);

    const graniteTex = createWeatheredGraniteTexture(2, 2);
    const treadMat = new THREE.MeshStandardMaterial({ map: graniteTex, color: 0xd9d4ca, roughness: 0.86 });
    const riserMat = new THREE.MeshStandardMaterial({ map: graniteTex, color: 0xb7b1a6, roughness: 0.9 });
    const curbMat = new THREE.MeshStandardMaterial({ color: 0x9b968c, roughness: 0.85 });

    // (1) West Viewing Balcony South-Edge Swim Steps:
    // Matches Cangwan Phase 8 west viewing terrace (Y_WALK = 0.00m) cleanly with ZERO protruding lip!
    const westSteps = new THREE.Group();
    westSteps.name = 'cangwan_west_swim_steps';
    // Step down going south-southeast (+Z, +X slightly into lake) from y = 0.00m down to y = -1.40m
    const wDir = new THREE.Vector2(0.42, 0.91).normalize();
    // Build ascending from water (-1.40) flush up to viewing terrace (0.00)
    const stepsLen = 4.4;
    const startWx = -307.6 + wDir.x * stepsLen;
    const startWz = 822.4 + wDir.y * stepsLen;
    addWalkableStaircase(westSteps, {
      startX: startWx,
      startY: -1.4,
      startZ: startWz,
      dirX: -wDir.x,
      dirZ: -wDir.y,
      length: stepsLen,
      height: 1.4,
      width: 3.6,
      stepCount: 7, // rise 0.20m, top flush at 0.00m
      treadMat,
      riserMat,
      solidUnder: true,
    });
    group.add(westSteps);

    // (2) South Shoreline Swim Access Bridge-Steps over the lakeside chain into Cangwan Lake (world (-291.5, 851.0))
    const southSteps = new THREE.Group();
    southSteps.name = 'cangwan_south_swim_steps';
    // Short 4-step stone rise from south promenade (z = 853.8, y = 0) up to coping landing (z = 851.8, y = 0.88m)
    // clearing the 0.82m chain, then 10 wide steps descending NORTH into the lake to y = -1.32m!
    addWalkableStaircase(southSteps, {
      startX: -291.8,
      startY: 0.0,
      startZ: 853.8,
      dirX: 0,
      dirZ: -1,
      length: 1.8,
      height: 0.9,
      width: 3.2,
      stepCount: 4,
      treadMat,
      riserMat,
      solidUnder: true,
    });
    const land = new THREE.Mesh(new THREE.BoxGeometry(3.25, 0.9, 1.3), riserMat);
    land.position.set(-291.8, 0.45, 851.35);
    land.receiveShadow = true;
    southSteps.add(land);
    for (const sx of [-1.52, 1.52]) {
      const curb = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.28, 1.3), curbMat);
      curb.position.set(-291.8 + sx, 1.04, 851.35);
      southSteps.add(curb);
    }
    addWalkableStaircase(southSteps, {
      startX: -291.8,
      startY: -1.3,
      startZ: 845.2,
      dirX: 0,
      dirZ: 1,
      length: 5.5,
      height: 2.2,
      width: 3.2,
      stepCount: 10, // rise 0.22m, tread 0.55m
      treadMat,
      riserMat,
      solidUnder: true,
    });
    group.add(southSteps);

    this.exteriorAdditionsGroup.add(group);
  }

  /**
   * 2b. Weihe Park Waterfront Access Granite Steps (off timber viewing deck & SE peninsula embankment)
   */
  private buildWeiheWaterfrontSteps(anchor: AnchorSpec): void {
    const graniteTex = createWeatheredGraniteTexture(2, 2);
    const treadMat = new THREE.MeshStandardMaterial({ map: graniteTex, color: 0xd8d3c9, roughness: 0.86 });
    const riserMat = new THREE.MeshStandardMaterial({ map: graniteTex, color: 0xb5afa3, roughness: 0.9 });

    const group = new THREE.Group();
    group.name = 'weihe_waterfront_steps';
    group.position.set(anchor.x, terrainField.getHeight(anchor.x, anchor.z), anchor.z);

    // Match weihePark.ts viewing deck math:
    // riverDir = normalize(-0.44, 0.9), deckCenter = riverDir * 104, deckRot = atan2(riverDir.x, riverDir.y)
    // Deck is 50m wide along tangent (cos(deckRot), -sin(deckRot)) and 17m deep along riverDir, top y = +0.26m
    const riverDir = new THREE.Vector2(-0.44, 0.9).normalize();
    const deckRot = Math.atan2(riverDir.x, riverDir.y);
    const tangX = Math.cos(deckRot);
    const tangZ = -Math.sin(deckRot);
    const deckCx = riverDir.x * 104;
    const deckCz = riverDir.y * 104;

    // Wide granite steps extending off the open east end of the timber viewing deck (offset +25.0m along tangent)
    const stepTopX = deckCx + tangX * 25.0;
    const stepTopZ = deckCz + tangZ * 25.0;
    const stepsLen = 4.8;
    addWalkableStaircase(group, {
      startX: stepTopX + tangX * stepsLen,
      startY: -1.42,
      startZ: stepTopZ + tangZ * stepsLen,
      dirX: -tangX,
      dirZ: -tangZ,
      length: stepsLen,
      height: 1.68,
      width: 4.6,
      stepCount: 8, // rise 0.21m, tread 0.60m
      treadMat,
      riserMat,
      solidUnder: true,
    });

    // Second granite waterfront stair directly off the south-east circular peninsula shore into Weihe River
    // Peninsula centered at (+6, -6), radius 116m, top y ≈ -0.03m
    const shoreDir = new THREE.Vector2(0.58, 0.815).normalize();
    const shoreStartX = 6 + shoreDir.x * 115.2;
    const shoreStartZ = -6 + shoreDir.y * 115.2;
    const shoreLen = 4.2;
    addWalkableStaircase(group, {
      startX: shoreStartX + shoreDir.x * shoreLen,
      startY: -1.4,
      startZ: shoreStartZ + shoreDir.y * shoreLen,
      dirX: -shoreDir.x,
      dirZ: -shoreDir.y,
      length: shoreLen,
      height: 1.4,
      width: 4.8,
      stepCount: 7, // rise 0.20m, tread 0.60m
      treadMat,
      riserMat,
      solidUnder: true,
    });

    this.exteriorAdditionsGroup.add(group);
  }

  /**
   * Interior 1: 超然台正阁 · 东坡诗词阁 (18m × 14m × 7.6m, x ∈ [-9, 9], z ∈ [-7, 7])
   */
  private buildChaoranHallInterior(): BuiltInterior {
    const group = new THREE.Group();
    group.name = 'interior_chaoran_hall';

    const floorTex = createTileFloorTexture('#6e706c', 'rgba(40,42,40,0.18)', '#474945', 4, 6, 5);
    const floorMat = new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.78 });
    const wallMat = new THREE.MeshStandardMaterial({ color: 0xe6dccb, roughness: 0.85 });
    const ceilingMat = new THREE.MeshStandardMaterial({ color: 0x3b261c, roughness: 0.78 });
    const lacquerMat = new THREE.MeshStandardMaterial({ color: 0x6e1f1a, roughness: 0.44, metalness: 0.1 });
    const darkWoodMat = new THREE.MeshStandardMaterial({ color: 0x3a2419, roughness: 0.62 });
    const warmWoodMat = new THREE.MeshStandardMaterial({
      map: createWoodPlankTexture('#6c452b', '#412716', 3, 3),
      roughness: 0.65,
    });
    const stonePlinthMat = new THREE.MeshStandardMaterial({ color: 0xc9c3b6, roughness: 0.82 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xd9a848, roughness: 0.34, metalness: 0.62 });
    const celadonMat = new THREE.MeshStandardMaterial({ color: 0x79a69d, roughness: 0.26, metalness: 0.12 });
    const bronzeMat = new THREE.MeshStandardMaterial({ color: 0x5c4c34, roughness: 0.42, metalness: 0.6 });

    const windowMat = new THREE.MeshStandardMaterial({
      color: 0xf7e7c8,
      emissive: new THREE.Color(0xffd28a),
      emissiveIntensity: 0.45,
      roughness: 0.5,
    });

    addRoomShell(group, -9, 9, -7, 7, 7.6, floorMat, wallMat, ceilingMat, darkWoodMat);
    addOpenDoor(group, 7.0, 0x4b1814, 0x6a201b);

    // Woven crimson-gold auspicious cloud central runner carpet (non-collidable)
    const rugTex = makeCanvasTex(256, 512, (ctx, w, h) => {
      ctx.fillStyle = '#7d1e1c';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#dca94e';
      ctx.lineWidth = 10;
      ctx.strokeRect(14, 14, w - 28, h - 28);
      ctx.strokeStyle = '#f2cc78';
      ctx.lineWidth = 3;
      ctx.strokeRect(28, 28, w - 56, h - 56);
      // Decorative central medallions
      for (let i = 0; i < 4; i++) {
        const cy = 96 + i * 106;
        ctx.beginPath();
        ctx.arc(w / 2, cy, 34, 0, Math.PI * 2);
        ctx.stroke();
      }
    });
    const rug = new THREE.Mesh(
      new THREE.PlaneGeometry(4.2, 10.6),
      new THREE.MeshStandardMaterial({ map: rugTex, roughness: 0.92 }),
    );
    rug.rotation.x = -Math.PI * 0.5;
    rug.position.set(0, 0.014, -0.3);
    markNonCollidable(rug);
    group.add(rug);

    // 8 Monumental Red-Lacquered Timber Pillars on carved granite plinths
    const colPositions: [number, number][] = [
      [-6.0, -4.6],
      [6.0, -4.6],
      [-6.0, -0.4],
      [6.0, -0.4],
      [-6.0, 3.8],
      [6.0, 3.8],
      [-2.8, -5.6],
      [2.8, -5.6],
    ];
    for (const [cx, cz] of colPositions) {
      const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.44, 0.38, 12), stonePlinthMat);
      plinth.position.set(cx, 0.19, cz);
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.29, 7.25, 14), lacquerMat);
      col.position.set(cx, 3.95, cz);
      col.castShadow = true;
      group.add(plinth, col);
    }

    // Exposed Classical Timber Ceiling Beams & Cross Rafters
    for (const bz of [-4.6, -0.4, 3.8]) {
      const tieBeam = new THREE.Mesh(new THREE.BoxGeometry(17.8, 0.44, 0.36), darkWoodMat);
      tieBeam.position.set(0, 7.18, bz);
      group.add(tieBeam);
      const brace = new THREE.Mesh(new THREE.BoxGeometry(12.2, 0.28, 0.26), lacquerMat);
      brace.position.set(0, 6.72, bz);
      group.add(brace);
    }
    for (let rx = -7.5; rx <= 7.5; rx += 1.5) {
      const rafter = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.22, 13.8), darkWoodMat);
      rafter.position.set(rx, 7.42, 0);
      group.add(rafter);
    }

    // Centerpiece Giant Silk-Mounted Calligraphy Scroll on North Wall: 《水调歌头·明月几时有》 & 《超然台记》
    const mainScrollTex = makeCanvasTex(1024, 640, (ctx, w, h) => {
      // Aged brocade border
      ctx.fillStyle = '#a88c5c';
      ctx.fillRect(0, 0, w, h);
      // Warm Xuan paper inner sheet
      const paperGrad = ctx.createLinearGradient(0, 0, 0, h);
      paperGrad.addColorStop(0, '#f4e9cf');
      paperGrad.addColorStop(1, '#e8d7b2');
      ctx.fillStyle = paperGrad;
      ctx.fillRect(34, 34, w - 68, h - 68);
      ctx.strokeStyle = '#6d5432';
      ctx.lineWidth = 4;
      ctx.strokeRect(34, 34, w - 68, h - 68);

      // Subtle ink-wash moon & distant mountain silhouette behind calligraphy
      ctx.fillStyle = 'rgba(195, 165, 108, 0.24)';
      ctx.beginPath();
      ctx.arc(210, 160, 68, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(72, 68, 62, 0.08)';
      ctx.beginPath();
      ctx.moveTo(34, h - 34);
      ctx.quadraticCurveTo(260, 400, 480, 500);
      ctx.quadraticCurveTo(720, 410, w - 34, 520);
      ctx.lineTo(w - 34, h - 34);
      ctx.closePath();
      ctx.fill();

      // Vertical classical Chinese calligraphy columns (right to left)
      ctx.fillStyle = '#231c17';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      // Title column on far right
      ctx.font = '900 44px "KaiTi", "STKaiti", "SimSun", serif';
      const titleChars = [...'水调歌头·超然台'];
      titleChars.forEach((ch, idx) => ctx.fillText(ch, 916, 102 + idx * 54));

      // Verse columns
      ctx.font = '700 32px "KaiTi", "STKaiti", "SimSun", serif';
      const cols = [
        '明月几时有把酒问青天',
        '不知天上宫阙今夕是何年',
        '我欲乘风归去又恐琼楼玉宇',
        '起舞弄清影何似在人间',
        '但愿人长久千里共婵娟',
        '凡物皆有可观苟有可观皆有可乐',
        '游于物之外是以无往而不乐',
        '熙宁八年东坡居士苏轼题于密州',
      ];
      cols.forEach((line, ci) => {
        const cx = 824 - ci * 92;
        const chars = [...line];
        const step = Math.min(42, 460 / chars.length);
        chars.forEach((ch, ri) => ctx.fillText(ch, cx, 98 + ri * step));
      });

      // Red imperial-style seal stamp ("东坡")
      ctx.fillStyle = '#b42b23';
      ctx.fillRect(108, 490, 44, 68);
      ctx.fillStyle = '#f4e9cf';
      ctx.font = '800 22px "SimSun", serif';
      ctx.fillText('东', 130, 510);
      ctx.fillText('坡', 130, 540);
    });

    const scrollPanel = new THREE.Mesh(
      new THREE.BoxGeometry(6.6, 4.1, 0.12),
      new THREE.MeshStandardMaterial({ map: mainScrollTex, roughness: 0.72 }),
    );
    scrollPanel.position.set(0, 3.7, -6.88);
    group.add(scrollPanel);

    // Carved sandalwood scroll rollers top & bottom
    for (const ry of [1.62, 5.78]) {
      const roller = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 7.1, 10), darkWoodMat);
      roller.rotation.z = Math.PI * 0.5;
      roller.position.set(0, ry, -6.82);
      group.add(roller);
    }

    // Flanking Couplet Scrolls (对联) on north wall
    const makeCouplet = (text: string, xPos: number) => {
      const tex = makeCanvasTex(128, 512, (ctx, w, h) => {
        ctx.fillStyle = '#8b241e';
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = '#e5bd67';
        ctx.lineWidth = 6;
        ctx.strokeRect(8, 8, w - 16, h - 16);
        ctx.fillStyle = '#f8e2a2';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = '900 50px "KaiTi", "STKaiti", serif';
        [...text].forEach((ch, idx) => ctx.fillText(ch, w / 2, 68 + idx * 62));
      });
      const m = new THREE.Mesh(
        new THREE.BoxGeometry(0.85, 3.5, 0.08),
        new THREE.MeshStandardMaterial({ map: tex, roughness: 0.65 }),
      );
      m.position.set(xPos, 3.6, -6.88);
      group.add(m);
    };
    makeCouplet('超然物外清风远', -4.35);
    makeCouplet('明月密州诗意长', 4.35);

    // Su Shi Scholar Study Desk, Armchair, Inkstone, Brush Rest & Incense Burner
    const deskGroup = new THREE.Group();
    deskGroup.position.set(0, 0, -4.1);
    const deskTop = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.12, 1.18), darkWoodMat);
    deskTop.position.y = 0.84;
    deskTop.castShadow = true;
    deskTop.receiveShadow = true;
    deskGroup.add(deskTop);
    const deskApron = new THREE.Mesh(new THREE.BoxGeometry(2.74, 0.2, 0.96), lacquerMat);
    deskApron.position.y = 0.7;
    deskGroup.add(deskApron);
    for (const sx of [-1.32, 1.32]) {
      for (const sz of [-0.46, 0.46]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.82, 0.12), darkWoodMat);
        leg.position.set(sx, 0.41, sz);
        deskGroup.add(leg);
      }
    }
    // Unfurled paper scroll + inkstone + brush stand + celadon teacup on desk
    const paper = new THREE.Mesh(
      new THREE.BoxGeometry(1.15, 0.015, 0.56),
      new THREE.MeshStandardMaterial({ color: 0xf4ead3, roughness: 0.85 }),
    );
    paper.position.set(-0.15, 0.91, 0);
    const inkstone = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.05, 0.34),
      new THREE.MeshStandardMaterial({ color: 0x22252a, roughness: 0.45 }),
    );
    inkstone.position.set(0.75, 0.92, -0.14);
    const teapot = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), celadonMat);
    teapot.position.set(-1.05, 0.99, 0.12);
    const incense = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.1, 0.22, 10), bronzeMat);
    incense.position.set(1.1, 1.01, 0.22);
    deskGroup.add(paper, inkstone, teapot, incense);

    // Carved Ming-style scholar armchair behind the desk
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.08, 0.68), darkWoodMat);
    seat.position.set(0, 0.5, -1.02);
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.72, 0.08), lacquerMat);
    back.position.set(0, 0.88, -1.32);
    deskGroup.add(seat, back);
    for (const sx of [-0.34, 0.34]) {
      for (const sz of [-1.32, -0.72]) {
        const cl = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.5, 0.07), darkWoodMat);
        cl.position.set(sx, 0.25, sz);
        deskGroup.add(cl);
      }
    }
    group.add(deskGroup);

    // Antique Display Plinths flanking the hall with Celadon Vases & Bronze Vessels
    const displaySpots: [number, number, boolean][] = [
      [4.4, -2.5, true],
      [4.4, 1.3, false],
      [-4.4, -2.5, false],
    ];
    for (const [dx, dz, isVase] of displaySpots) {
      const stand = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.05, 1.15), darkWoodMat);
      stand.position.set(dx, 0.525, dz);
      stand.castShadow = true;
      group.add(stand);
      const topTrim = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.08, 1.22), goldMat);
      topTrim.position.set(dx, 1.06, dz);
      group.add(topTrim);

      if (isVase) {
        const vaseBody = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), celadonMat);
        vaseBody.scale.set(1, 1.45, 1);
        vaseBody.position.set(dx, 1.42, dz);
        const vaseNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.08, 0.32, 12), celadonMat);
        vaseNeck.position.set(dx, 1.82, dz);
        group.add(vaseBody, vaseNeck);
      } else {
        const urn = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.2, 0.42, 10), bronzeMat);
        urn.position.set(dx, 1.31, dz);
        const lid = new THREE.Mesh(new THREE.ConeGeometry(0.27, 0.18, 10), bronzeMat);
        lid.position.set(dx, 1.6, dz);
        group.add(urn, lid);
      }
    }

    // Classical Lattice Windows on East, West & South walls
    const addLatticeWindow = (wx: number, wy: number, wz: number, rotY: number, ww: number, wh: number) => {
      const wg = new THREE.Group();
      wg.position.set(wx, wy, wz);
      wg.rotation.y = rotY;
      const pane = new THREE.Mesh(new THREE.PlaneGeometry(ww, wh), windowMat);
      wg.add(pane);
      const outerT = new THREE.Mesh(new THREE.BoxGeometry(ww + 0.16, 0.12, 0.12), darkWoodMat);
      outerT.position.y = wh * 0.5;
      const outerB = outerT.clone();
      outerB.position.y = -wh * 0.5;
      wg.add(outerT, outerB);
      for (let i = -2; i <= 2; i++) {
        const mull = new THREE.Mesh(new THREE.BoxGeometry(0.06, wh, 0.08), darkWoodMat);
        mull.position.x = (i / 2) * (ww * 0.48);
        wg.add(mull);
      }
      const midH = new THREE.Mesh(new THREE.BoxGeometry(ww, 0.06, 0.08), darkWoodMat);
      wg.add(midH);
      markNonCollidable(wg);
      group.add(wg);
    };
    addLatticeWindow(-4.6, 2.0, 6.94, Math.PI, 3.2, 2.1);
    addLatticeWindow(4.6, 2.0, 6.94, Math.PI, 3.2, 2.1);
    addLatticeWindow(8.94, 5.2, -1.5, -Math.PI * 0.5, 4.4, 2.1);
    addLatticeWindow(-8.94, 5.2, -1.5, Math.PI * 0.5, 4.4, 2.1);

    // WALKABLE WOODEN STAIRCASE along West Wall (x = -7.7, climbing SOUTH z = -3.2 -> +3.8, y = 0 -> 3.40m)
    // Leads onto a panoramic South & East 2nd-floor viewing gallery overlooking the giant Su Shi Scroll!
    const deckThick = 0.26;
    const addDeckSlab = (cx: number, cz: number, w: number, d: number) => {
      const slab = new THREE.Mesh(new THREE.BoxGeometry(w, deckThick, d), warmWoodMat);
      slab.position.set(cx, 3.4 - deckThick * 0.5, cz);
      slab.castShadow = true;
      slab.receiveShadow = true;
      group.add(slab);
    };

    addWalkableStaircase(group, {
      startX: -7.7,
      startY: 0.0,
      startZ: -3.2,
      dirX: 0,
      dirZ: 1,
      length: 7.0,
      height: 3.4,
      width: 2.1,
      stepCount: 15, // rise 0.227m, tread 0.467m
      treadMat: warmWoodMat,
      riserMat: darkWoodMat,
      railMat: lacquerMat,
      railLeft: true,
      railRight: false,
      solidUnder: true,
    });

    // South 2nd-Floor Panoramic Gallery overlooking the entire Hall & Giant Calligraphy Scroll (z ∈ [3.8, 7.0])
    addDeckSlab(0, 5.4, 18.0, 3.2);
    // East 2nd-Floor Side Viewing Wing (x ∈ [6.2, 9.0], z ∈ [-5.2, 3.8])
    addDeckSlab(7.6, -0.7, 2.8, 9.0);
    // Carved lacquer balustrades along all open balcony edges
    addBalustradeRun(group, -6.6, 3.88, 6.28, 3.88, 3.4, 0.98, lacquerMat);
    addBalustradeRun(group, 6.28, 3.88, 6.28, -5.15, 3.4, 0.98, lacquerMat);
    addBalustradeRun(group, 6.28, -5.15, 8.92, -5.15, 3.4, 0.98, lacquerMat);

    // Cozy scholar tea table on the South 2nd-floor gallery
    const teaTable = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.52, 0.68, 12), darkWoodMat);
    teaTable.position.set(2.4, 3.74, 5.4);
    const teaCup = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.06, 0.12, 8), celadonMat);
    teaCup.position.set(2.2, 4.14, 5.3);
    group.add(teaTable, teaCup);

    // Suspended Glowing Red-and-Gold Palace Lanterns (宫灯)
    const animatedLanterns: BuiltInterior['animatedLanterns'] = [];
    const lanternGlassMat = new THREE.MeshStandardMaterial({
      color: 0xffd788,
      emissive: new THREE.Color(0xff9436),
      emissiveIntensity: 1.05,
      roughness: 0.3,
    });
    const lanternPositions: [number, number, number][] = [
      [-3.2, 5.65, -2.5],
      [3.2, 5.65, -2.5],
      [-3.2, 5.65, 1.5],
      [3.2, 5.65, 1.5],
    ];
    lanternPositions.forEach(([lx, ly, lz], idx) => {
      const pivot = new THREE.Group();
      pivot.position.set(lx, 7.25, lz);
      const cordLen = 7.25 - ly;
      const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, cordLen, 6), goldMat);
      cord.position.y = -cordLen * 0.5;
      const capTop = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.44, 0.16, 6), lacquerMat);
      capTop.position.y = -cordLen;
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.34, 0.62, 6), lanternGlassMat);
      body.position.y = -cordLen - 0.38;
      const capBot = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.24, 0.14, 6), lacquerMat);
      capBot.position.y = -cordLen - 0.74;
      const tassel = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.02, 0.48, 6), lacquerMat);
      tassel.position.y = -cordLen - 1.04;
      pivot.add(cord, capTop, body, capBot, tassel);
      markNonCollidable(pivot);
      group.add(pivot);
      animatedLanterns.push({ obj: pivot, phase: idx * 1.4, amp: 0.032 });
    });

    // Warm Classical Interior Lighting
    const p1 = new THREE.PointLight(0xffcb82, 2.2, 24, 1.3);
    p1.position.set(0, 5.8, -2.2);
    const p2 = new THREE.PointLight(0xffb866, 1.8, 22, 1.4);
    p2.position.set(0, 5.6, 3.2);

    return {
      group,
      pointLights: [
        { light: p1, dayIntensity: 2.1, duskIntensity: 2.5, nightIntensity: 2.8 },
        { light: p2, dayIntensity: 1.7, duskIntensity: 2.1, nightIntensity: 2.4 },
      ],
      windowMats: [{ mat: windowMat, dayEmissive: 0.62, duskEmissive: 0.32, nightEmissive: 0.12 }],
      animatedLanterns,
      animatedAccents: [],
    };
  }

  private buildStreetLobby(): BuiltInterior {
    const group = new THREE.Group();
    const stone = new THREE.MeshStandardMaterial({color:0xd7d0bf});
    const trim = new THREE.MeshStandardMaterial({color:0x494743});
    const floor = new THREE.MeshStandardMaterial({map:createTileFloorTexture('#c9c3b8','#817c78','#a09b96',4,4,3)});
    const lamp = new THREE.MeshStandardMaterial({color:0xfff8de, emissive:0xffebc4});
    addRoomShell(group,-7,7,-5,7,4.8,floor,stone,stone,trim,true);
    addOpenDoor(group,7,0x474e51,0x776656);
    const strip = (mat:THREE.Material,x:number,y:number,z:number,w:number,h:number,d:number) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);
      m.position.set(x,y,z);
      group.add(m);
    };
    for(const side of [-1,1]) {
      // Close the return to the glazing; the other three walls stop at z=7.
      strip(stone,side*7.25,2.175,7.25,.5,4.35,.50);
      strip(trim,side*4.25,.11,7.25,5.5,.22,.5);
      strip(trim,side*6.94,1,1,.12,.12,12);
      for(const z of [-3,1,5]) {
        strip(stone,side*6.78,2.4,z,.42,4.8,.68);
        strip(trim,side*6.75,.23,z,.5,.46,.74);
        strip(lamp,side*3.2,4.72,z,3.84,.12,.24);
      }
    }
    for (const z of [-3,1,5]) strip(stone,0,4.57,z-.56,14,.46,.41);
    for (let i=-4;i<=4;i++) strip(trim,i*1.45,2.23,-4.978,.025,4.46,.04);
    const pointLights = [-2,4].map(z=>{
      const light=new THREE.PointLight(0xffefcd,2,18,1.3);
      light.position.set(0,3.87,z);
      return {light,dayIntensity:2,duskIntensity:2.3,nightIntensity:2.6};
    });
    return {group,pointLights,windowMats:[],animatedLanterns:[],animatedAccents:[]};
  }

  /**
   * Interior 2: 和平街 · 老城书咖 (14m × 12m × 4.8m, x ∈ [-7, 7], z ∈ [-5, 7])
   */
  private buildHepingCafeInterior(): BuiltInterior {
    const group = new THREE.Group();
    group.name = 'interior_heping_cafe';

    const oakTex = createWoodPlankTexture('#b68656', '#7b5532', 5, 5);
    const floorMat = new THREE.MeshStandardMaterial({ map: oakTex, roughness: 0.68 });
    const wallMat = new THREE.MeshStandardMaterial({ color: 0xf4ece0, roughness: 0.86 });
    const ceilingMat = new THREE.MeshStandardMaterial({ color: 0xe6dcd0, roughness: 0.88 });
    const shelfWoodMat = new THREE.MeshStandardMaterial({ color: 0x6b4528, roughness: 0.66 });
    const walnutMat = new THREE.MeshStandardMaterial({ color: 0x4b2f1c, roughness: 0.58 });
    const marbleMat = new THREE.MeshStandardMaterial({
      map: createTileFloorTexture('#f3f1ec', 'rgba(130,130,136,0.22)', 'rgba(170,170,170,0.2)', 2, 2, 1),
      roughness: 0.28,
      metalness: 0.08,
    });
    const chromeMat = new THREE.MeshStandardMaterial({ color: 0xd8e0e8, roughness: 0.22, metalness: 0.84 });
    const blackMetalMat = new THREE.MeshStandardMaterial({ color: 0x24282e, roughness: 0.45, metalness: 0.55 });
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0xd8eef8,
      roughness: 0.15,
      metalness: 0.15,
      transparent: true,
      opacity: 0.32,
    });
    const storefrontGlowMat = new THREE.MeshStandardMaterial({
      color: 0xc8e4f5,
      emissive: new THREE.Color(0xfff1d6),
      emissiveIntensity: 0.72,
      roughness: 0.22,
    });

    addRoomShell(group, -7, 7, -5, 7, 4.8, floorMat, wallMat, ceilingMat, walnutMat);
    addOpenDoor(group, 7.0, 0x3b2a1e, 0x5c3e28);

    // Wide Floor-to-Ceiling Glass Storefront Windows flanking the South Door
    for (const sx of [-4.25, 4.25]) {
      const win = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 3.6), storefrontGlowMat);
      win.rotation.y = Math.PI;
      win.position.set(sx, 2.05, 6.94);
      markNonCollidable(win);
      group.add(win);
      for (const mx of [-2.3, 0, 2.3]) {
        const mull = new THREE.Mesh(new THREE.BoxGeometry(0.1, 3.7, 0.14), blackMetalMat);
        mull.position.set(sx + mx, 2.05, 6.92);
        group.add(mull);
      }
    }

    // Floor-to-Ceiling Wooden Bookshelves lining West (x = -6.65) and East (x = +6.65) walls
    // Books packed efficiently with a single InstancedMesh!
    const bookPlacements: { x: number; y: number; z: number; sx: number; sy: number; sz: number; hex: number }[] = [];
    const bookPalette = [0x9e342d, 0x26547c, 0xd89d38, 0x2e6f56, 0xe8dfd0, 0x6a436e, 0xc26538, 0x3a5a78];

    for (const side of [-1, 1]) {
      const bx = side * 6.62;
      // Tall back panel + 6 vertical dividers + 6 horizontal shelves
      const back = new THREE.Mesh(new THREE.BoxGeometry(0.12, 4.2, 9.6), walnutMat);
      back.position.set(side * 6.9, 2.1, 0.8);
      group.add(back);
      for (let d = 0; d <= 5; d++) {
        const dz = -4.0 + d * 1.92;
        const div = new THREE.Mesh(new THREE.BoxGeometry(0.62, 4.2, 0.1), shelfWoodMat);
        div.position.set(bx, 2.1, dz);
        div.castShadow = true;
        group.add(div);
      }
      for (let s = 0; s <= 6; s++) {
        const sy = 0.28 + s * 0.62;
        const shelf = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.06, 9.6), shelfWoodMat);
        shelf.position.set(bx, sy, 0.8);
        group.add(shelf);
        if (s < 6) {
          // Fill shelf with lively books
          let curZ = -3.86;
          let bi = s * 17 + (side > 0 ? 5 : 0);
          while (curZ < 5.45) {
            const thick = 0.06 + ((bi * 7) % 4) * 0.022;
            const bh = 0.34 + ((bi * 11) % 5) * 0.042;
            const bd = 0.36 + ((bi * 5) % 3) * 0.04;
            if (Math.abs(((curZ + 4.0) % 1.92) - 0) > 0.12 && ((bi * 13) % 11) !== 0) {
              bookPlacements.push({
                x: bx - side * 0.06,
                y: sy + 0.03 + bh * 0.5,
                z: curZ + thick * 0.5,
                sx: bd,
                sy: bh,
                sz: thick * 0.92,
                hex: bookPalette[bi % bookPalette.length],
              });
            }
            curZ += thick + 0.015;
            bi++;
          }
        }
      }
    }

    if (bookPlacements.length > 0) {
      const bookInst = new THREE.InstancedMesh(
        new THREE.BoxGeometry(1, 1, 1),
        new THREE.MeshStandardMaterial({ roughness: 0.72 }),
        bookPlacements.length,
      );
      const dummy = new THREE.Object3D();
      const col = new THREE.Color();
      bookPlacements.forEach((bp, idx) => {
        dummy.position.set(bp.x, bp.y, bp.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(bp.sx, bp.sy, bp.sz);
        dummy.updateMatrix();
        bookInst.setMatrixAt(idx, dummy.matrix);
        col.setHex(bp.hex);
        bookInst.setColorAt(idx, col);
      });
      bookInst.instanceMatrix.needsUpdate = true;
      if (bookInst.instanceColor) bookInst.instanceColor.needsUpdate = true;
      markNonCollidable(bookInst);
      group.add(bookInst);
    }

    // North Espresso Bar Counter (marble top, espresso machine, illuminated pastry case)
    const counterBase = new THREE.Mesh(new THREE.BoxGeometry(7.8, 1.02, 1.05), walnutMat);
    counterBase.position.set(0.6, 0.51, -2.55);
    counterBase.castShadow = true;
    counterBase.receiveShadow = true;
    const counterTop = new THREE.Mesh(new THREE.BoxGeometry(8.0, 0.1, 1.24), marbleMat);
    counterTop.position.set(0.6, 1.06, -2.55);
    counterTop.receiveShadow = true;
    group.add(counterBase, counterTop);

    // Gleaming Dual-Group Espresso Machine
    const espBody = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.62, 0.58), chromeMat);
    espBody.position.set(-1.3, 1.42, -2.6);
    const espHead = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.18, 0.66), blackMetalMat);
    espHead.position.set(-1.3, 1.76, -2.55);
    group.add(espBody, espHead);

    // Glass Pastry Display Case with Croissants & Cakes
    const pastryBase = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.12, 0.72), blackMetalMat);
    pastryBase.position.set(2.3, 1.16, -2.52);
    const pastryGlass = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.76, 0.68), glassMat);
    pastryGlass.position.set(2.3, 1.56, -2.52);
    const pastryMat = new THREE.MeshStandardMaterial({ color: 0xd99342, roughness: 0.65 });
    const cakeMat = new THREE.MeshStandardMaterial({ color: 0xf7e6d4, roughness: 0.5 });
    for (let k = 0; k < 4; k++) {
      const p = new THREE.Mesh(
        k % 2 === 0 ? new THREE.SphereGeometry(0.11, 8, 6) : new THREE.CylinderGeometry(0.12, 0.13, 0.14, 10),
        k % 2 === 0 ? pastryMat : cakeMat,
      );
      p.position.set(1.65 + k * 0.42, 1.32, -2.52);
      group.add(p);
    }
    group.add(pastryBase, pastryGlass);

    // Chalkboard Menu behind the Espresso Bar (CanvasTexture)
    const menuTex = makeCanvasTex(768, 384, (ctx, w, h) => {
      ctx.fillStyle = '#232a27';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#9c7344';
      ctx.lineWidth = 14;
      ctx.strokeRect(7, 7, w - 14, h - 14);
      ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      ctx.lineWidth = 2;
      ctx.strokeRect(24, 24, w - 48, h - 48);

      ctx.fillStyle = '#f8e6b8';
      ctx.textAlign = 'center';
      ctx.font = '900 42px "Microsoft YaHei", sans-serif';
      ctx.fillText('和平街 · 老城书咖  COFFEE & BOOKS', w / 2, 74, w - 80);

      ctx.font = '600 22px "Microsoft YaHei", sans-serif';
      ctx.fillStyle = '#e7efe9';
      ctx.textAlign = 'left';
      const leftMenu = [
        '诸城手冲咖啡  Origin .... ¥32',
        '超然桂花拿铁  Latte ..... ¥28',
        '老城冰美式    Americano . ¥22',
      ];
      const rightMenu = [
        '海盐焦糖玛奇朵 .......... ¥30',
        '现烤黄油可颂  Croissant . ¥18',
        '手作提拉米苏  Tiramisu .. ¥34',
      ];
      leftMenu.forEach((line, i) => ctx.fillText(line, 44, 158 + i * 64));
      rightMenu.forEach((line, i) => ctx.fillText(line, 416, 158 + i * 64));
    });
    const menuBoard = new THREE.Mesh(
      new THREE.BoxGeometry(5.6, 2.2, 0.1),
      new THREE.MeshStandardMaterial({ map: menuTex, roughness: 0.85 }),
    );
    menuBoard.position.set(0.6, 2.75, -4.9);
    group.add(menuBoard);

    // 4 Cozy Café Tables, Wooden Chairs, Coffee Cups & Warm Edison Pendant Lamps
    const cupMat = new THREE.MeshStandardMaterial({ color: 0xfaf7f0, roughness: 0.25 });
    const bulbMat = new THREE.MeshStandardMaterial({
      color: 0xffe5a0,
      emissive: new THREE.Color(0xffaa38),
      emissiveIntensity: 1.4,
      roughness: 0.2,
    });
    const tableCoords: [number, number][] = [
      [-3.2, 0.4],
      [3.2, 0.4],
      [-3.2, 3.6],
      [3.2, 3.6],
    ];
    for (const [tx, tz] of tableCoords) {
      const top = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.72, 0.06, 16), shelfWoodMat);
      top.position.set(tx, 0.78, tz);
      top.castShadow = true;
      top.receiveShadow = true;
      const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.76, 8), blackMetalMat);
      ped.position.set(tx, 0.38, tz);
      const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.4, 0.04, 12), blackMetalMat);
      foot.position.set(tx, 0.02, tz);
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.05, 0.1, 8), cupMat);
      cup.position.set(tx + 0.18, 0.86, tz - 0.1);
      const book = new THREE.Mesh(
        new THREE.BoxGeometry(0.28, 0.035, 0.22),
        new THREE.MeshStandardMaterial({ color: 0x2c6078, roughness: 0.75 }),
      );
      book.position.set(tx - 0.2, 0.83, tz + 0.12);
      book.rotation.y = 0.4;
      group.add(top, ped, foot, cup, book);

      // Pair of chairs
      for (const sx of [-0.92, 0.92]) {
        const cSeat = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.06, 0.46), walnutMat);
        cSeat.position.set(tx + sx, 0.46, tz);
        const cBack = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.46, 0.44), walnutMat);
        cBack.position.set(tx + sx + (sx > 0 ? 0.2 : -0.2), 0.72, tz);
        const cLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.06, 0.44, 6), blackMetalMat);
        cLeg.position.set(tx + sx, 0.22, tz);
        group.add(cSeat, cBack, cLeg);
      }

      // Hanging Edison Pendant Lamp overhead (non-collidable)
      const lamp = new THREE.Group();
      lamp.position.set(tx, 4.8, tz);
      const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 1.9, 6), blackMetalMat);
      cord.position.y = -0.95;
      const shade = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.22, 12, 1, true), blackMetalMat);
      shade.position.y = -1.92;
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 8), bulbMat);
      bulb.position.y = -2.02;
      lamp.add(cord, shade, bulb);
      markNonCollidable(lamp);
      group.add(lamp);
    }

    // Potted indoor plants flanking the bar
    const potMat = new THREE.MeshStandardMaterial({ color: 0xc2704e, roughness: 0.82 });
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x3b7d48, roughness: 0.78 });
    for (const [px, pz] of [
      [-5.3, -3.8],
      [5.5, -3.8],
    ]) {
      const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.24, 0.56, 10), potMat);
      pot.position.set(px, 0.28, pz);
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.9, 6), walnutMat);
      stem.position.set(px, 0.9, pz);
      const foliage = new THREE.Mesh(new THREE.SphereGeometry(0.54, 10, 8), leafMat);
      foliage.position.set(px, 1.55, pz);
      group.add(pot, stem, foliage);
    }

    // Warm Café Lighting
    const p1 = new THREE.PointLight(0xffd28e, 2.0, 18, 1.3);
    p1.position.set(0, 3.7, -1.8);
    const p2 = new THREE.PointLight(0xffca7a, 1.8, 18, 1.35);
    p2.position.set(-2.5, 3.6, 2.8);

    return {
      group,
      pointLights: [
        { light: p1, dayIntensity: 1.9, duskIntensity: 2.3, nightIntensity: 2.6 },
        { light: p2, dayIntensity: 1.6, duskIntensity: 2.0, nightIntensity: 2.3 },
      ],
      windowMats: [{ mat: storefrontGlowMat, dayEmissive: 0.78, duskEmissive: 0.42, nightEmissive: 0.16 }],
      animatedLanterns: [],
      animatedAccents: [],
    };
  }

  /**
   * Interior 3: 诸城博物馆 · 齐鲁青铜展厅 (22m × 18m × 8.6m, x ∈ [-11, 11], z ∈ [-11, 7])
   */
  private buildMuseumHallInterior(): BuiltInterior {
    const group = new THREE.Group();
    group.name = 'interior_museum_hall';

    const marbleTex = createTileFloorTexture('#ebe6db', 'rgba(148,136,114,0.22)', '#cbc3b3', 4, 7, 6);
    const floorMat = new THREE.MeshStandardMaterial({ map: marbleTex, roughness: 0.34, metalness: 0.08 });
    const wallMat = new THREE.MeshStandardMaterial({ color: 0xe8e2d5, roughness: 0.78 });
    const ceilingMat = new THREE.MeshStandardMaterial({ color: 0xded8cb, roughness: 0.85 });
    const stoneColMat = new THREE.MeshStandardMaterial({ color: 0xd9d2c4, roughness: 0.65 });
    const bronzeTrimMat = new THREE.MeshStandardMaterial({ color: 0x8a6d3f, roughness: 0.36, metalness: 0.68 });
    const patinaBronzeMat = new THREE.MeshStandardMaterial({ color: 0x4b6e5e, roughness: 0.44, metalness: 0.56 });
    const blackPotteryMat = new THREE.MeshStandardMaterial({ color: 0x1c1e22, roughness: 0.16, metalness: 0.35 });
    const jadeMat = new THREE.MeshStandardMaterial({ color: 0x95c9a8, roughness: 0.22, metalness: 0.15 });
    const plinthMat = new THREE.MeshStandardMaterial({ color: 0x3b3834, roughness: 0.58 });
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0xdcf0ff,
      roughness: 0.12,
      metalness: 0.18,
      transparent: true,
      opacity: 0.22,
    });
    const skylightMat = new THREE.MeshStandardMaterial({
      color: 0xfff8ea,
      emissive: new THREE.Color(0xfff0d0),
      emissiveIntensity: 0.78,
      roughness: 0.25,
    });

    addRoomShell(group, -11, 11, -11, 7, 8.6, floorMat, wallMat, ceilingMat, bronzeTrimMat);
    addOpenDoor(group, 7.0, 0x6f5934, 0x3b352c);

    // Overhead Recessed Architectural Skylight Panels
    for (const sz of [-5.5, 0.5]) {
      const sky = new THREE.Mesh(new THREE.BoxGeometry(10.5, 0.12, 3.8), skylightMat);
      sky.position.set(0, 8.54, sz);
      markNonCollidable(sky);
      group.add(sky);
    }

    // 8 Fluted Classical Limestone Columns framing the grand atrium
    for (const sx of [-7.0, 7.0]) {
      for (const sz of [-7.0, -3.0, 1.0, 4.6]) {
        const base = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.46, 1.15), stoneColMat);
        base.position.set(sx, 0.23, sz);
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.44, 7.8, 16), stoneColMat);
        col.position.set(sx, 4.35, sz);
        col.castShadow = true;
        const cap = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.38, 1.22), bronzeTrimMat);
        cap.position.set(sx, 8.38, sz);
        group.add(base, col, cap);
      }
    }

    // North Wall Glowing Exhibition Title Banner (visible both from ground floor & mezzanine!)
    const bannerTex = makeCanvasTex(1024, 256, (ctx, w, h) => {
      const g = ctx.createLinearGradient(0, 0, w, 0);
      g.addColorStop(0, '#362d22');
      g.addColorStop(0.5, '#54442e');
      g.addColorStop(1, '#362d22');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#d9b15f';
      ctx.lineWidth = 6;
      ctx.strokeRect(10, 10, w - 20, h - 20);
      ctx.fillStyle = '#fae5a8';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '900 66px "KaiTi", "Microsoft YaHei", serif';
      ctx.fillText('诸城博物馆 · 舜帝故里 · 齐鲁名城', w / 2, 106, w - 80);
      ctx.fillStyle = '#d7c69c';
      ctx.font = '600 30px "Microsoft YaHei", sans-serif';
      ctx.fillText('ZHUCHENG MUSEUM — QILU BRONZE & LONGSHAN HERITAGE HALL', w / 2, 184, w - 80);
    });
    const bannerMat = new THREE.MeshStandardMaterial({
      map: bannerTex,
      emissive: new THREE.Color(0xffe19c),
      emissiveMap: bannerTex,
      emissiveIntensity: 0.38,
      roughness: 0.45,
    });
    const banner = new THREE.Mesh(new THREE.BoxGeometry(11.4, 2.5, 0.14), bannerMat);
    banner.position.set(0, 7.04, -10.88);
    group.add(banner);

    // Centerpiece Monumental Bronze Tripod Ding (商周青铜大鼎) on an illuminated circular marble dais
    const dais = new THREE.Mesh(new THREE.CylinderGeometry(2.35, 2.55, 0.56, 24), plinthMat);
    dais.position.set(0, 0.28, -2.2);
    dais.castShadow = true;
    dais.receiveShadow = true;
    const daisRim = new THREE.Mesh(new THREE.TorusGeometry(2.36, 0.05, 8, 32), bronzeTrimMat);
    daisRim.rotation.x = Math.PI * 0.5;
    daisRim.position.set(0, 0.57, -2.2);
    group.add(dais, daisRim);

    const ding = new THREE.Group();
    ding.position.set(0, 0.56, -2.2);
    // 3 solid bronze tripod legs
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + Math.PI * 0.16;
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.13, 1.15, 10), patinaBronzeMat);
      leg.position.set(Math.cos(a) * 0.62, 0.58, Math.sin(a) * 0.62);
      leg.castShadow = true;
      ding.add(leg);
    }
    // Deep cauldron bowl + carved band relief + 2 upright loop ears
    const bowl = new THREE.Mesh(
      new THREE.SphereGeometry(0.95, 16, 12, 0, Math.PI * 2, Math.PI * 0.35, Math.PI * 0.65),
      patinaBronzeMat,
    );
    bowl.position.y = 1.62;
    bowl.castShadow = true;
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.86, 0.1, 10, 24), bronzeTrimMat);
    rim.rotation.x = Math.PI * 0.5;
    rim.position.y = 1.98;
    ding.add(bowl, rim);
    for (const sx of [-0.88, 0.88]) {
      const ear = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.065, 8, 16, Math.PI), patinaBronzeMat);
      ear.position.set(sx, 2.02, 0);
      ding.add(ear);
    }
    group.add(ding);

    // 4 Illuminated Glass Display Pedestals showcasing Zhucheng archaeological treasures
    const addDisplayCase = (
      x: number,
      z: number,
      title: string,
      buildArtifact: (parent: THREE.Group) => void,
    ) => {
      const cg = new THREE.Group();
      cg.position.set(x, 0, z);
      const ped = new THREE.Mesh(new THREE.BoxGeometry(1.55, 1.05, 1.55), plinthMat);
      ped.position.y = 0.525;
      ped.castShadow = true;
      const top = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.06, 1.62), bronzeTrimMat);
      top.position.y = 1.07;
      const vitrine = new THREE.Mesh(new THREE.BoxGeometry(1.42, 1.38, 1.42), glassMat);
      vitrine.position.y = 1.78;
      cg.add(ped, top, vitrine);

      // Small plaque on front face
      const pTex = makeCanvasTex(256, 80, (ctx, w, h) => {
        ctx.fillStyle = '#25211c';
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = '#d4af5e';
        ctx.lineWidth = 4;
        ctx.strokeRect(4, 4, w - 8, h - 8);
        ctx.fillStyle = '#f8e6b8';
        ctx.font = '700 28px "Microsoft YaHei", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(title, w / 2, h / 2, w - 28);
      });
      const plaque = new THREE.Mesh(
        new THREE.BoxGeometry(1.1, 0.32, 0.04),
        new THREE.MeshStandardMaterial({ map: pTex, roughness: 0.5 }),
      );
      plaque.position.set(0, 0.68, 0.79);
      cg.add(plaque);

      const art = new THREE.Group();
      art.position.y = 1.1;
      buildArtifact(art);
      cg.add(art);
      group.add(cg);
    };

    // 1. Longshan Black Eggshell Pottery Goblet (龙山蛋壳黑陶高柄杯)
    addDisplayCase(-4.2, -4.6, '龙山蛋壳黑陶杯', (a) => {
      const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.22, 0.16, 14), blackPotteryMat);
      foot.position.y = 0.08;
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.42, 12), blackPotteryMat);
      stem.position.y = 0.36;
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.08, 0.34, 16), blackPotteryMat);
      cup.position.y = 0.72;
      a.add(foot, stem, cup);
    });
    // 2. Bronze Zun Vessel (商周青铜尊)
    addDisplayCase(4.2, -4.6, '商周青铜尊', (a) => {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.28, 0.32, 14), patinaBronzeMat);
      base.position.y = 0.16;
      const belly = new THREE.Mesh(new THREE.SphereGeometry(0.32, 14, 10), patinaBronzeMat);
      belly.position.y = 0.46;
      const flare = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.18, 0.38, 16), patinaBronzeMat);
      flare.position.y = 0.8;
      a.add(base, belly, flare);
    });
    // 3. Bronze Bianzhong Chime Bells (齐鲁编钟)
    addDisplayCase(-4.2, 1.4, '春秋编钟', (a) => {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.08, 0.08), bronzeTrimMat);
      bar.position.y = 0.92;
      a.add(bar);
      for (const sx of [-0.48, 0.48]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.94, 0.08), bronzeTrimMat);
        post.position.set(sx, 0.47, 0);
        a.add(post);
      }
      for (let i = 0; i < 4; i++) {
        const sc = 0.72 + i * 0.12;
        const bell = new THREE.Mesh(new THREE.CylinderGeometry(0.06 * sc, 0.11 * sc, 0.32 * sc, 8), patinaBronzeMat);
        bell.position.set(-0.3 + i * 0.2, 0.64 - i * 0.03, 0);
        a.add(bell);
      }
    });
    // 4. Northern Qi Carved Stone Bodhisattva Statue (北齐石刻菩萨立像 — Zhucheng's signature national treasure)
    addDisplayCase(4.2, 1.4, '北齐石刻菩萨立像', (a) => {
      const limestoneMat = new THREE.MeshStandardMaterial({ color: 0xddd2be, roughness: 0.72, metalness: 0.04 });
      const lotusBase = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.30, 0.14, 12), plinthMat);
      lotusBase.position.y = 0.07;
      const robe = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.15, 0.56, 10), limestoneMat);
      robe.position.y = 0.42;
      const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.09, 0.28, 10), limestoneMat);
      torso.position.y = 0.78;
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 8), limestoneMat);
      head.position.y = 1.00;
      const halo = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.22, 0.04, 16), limestoneMat);
      halo.rotation.x = Math.PI * 0.5;
      halo.position.set(0, 0.96, -0.10);
      a.add(lotusBase, robe, torso, head, halo);
    });

    // SWEEPING SYMMETRIC GRAND MARBLE STAIRCASES (East x = +9.45 & West x = -9.45, climbing NORTH z = +1.8 -> -6.8, y = 0 -> 3.80m)
    for (const side of [-1, 1]) {
      addWalkableStaircase(group, {
        startX: side * 9.45,
        startY: 0.0,
        startZ: 1.8,
        dirX: 0,
        dirZ: -1,
        length: 8.6,
        height: 3.8,
        width: 2.5,
        stepCount: 17, // rise 0.224m, tread 0.506m
        treadMat: floorMat,
        riserMat: stoneColMat,
        railMat: bronzeTrimMat,
        railLeft: side > 0,
        railRight: side < 0,
        solidUnder: true,
      });
    }

    // Elevated North Mezzanine Viewing Gallery (y = 3.80m, z ∈ [-11.0, -6.8], spanning full width 22m!)
    const mezz = new THREE.Mesh(new THREE.BoxGeometry(22.0, 0.34, 4.2), floorMat);
    mezz.position.set(0, 3.63, -8.9);
    mezz.castShadow = true;
    mezz.receiveShadow = true;
    group.add(mezz);

    // Glass-and-Bronze Mezzanine Railings overlooking the monumental Bronze Ding & atrium
    addBalustradeRun(group, -8.15, -6.88, 8.15, -6.88, 3.8, 1.02, bronzeTrimMat, glassMat);

    // Bright Grand Museum Lighting
    const p1 = new THREE.PointLight(0xfff1d6, 2.3, 28, 1.2);
    p1.position.set(0, 7.2, -2.2);
    const p2 = new THREE.PointLight(0xffe7ba, 1.8, 24, 1.3);
    p2.position.set(0, 6.8, 3.8);

    return {
      group,
      pointLights: [
        { light: p1, dayIntensity: 2.2, duskIntensity: 2.5, nightIntensity: 2.8 },
        { light: p2, dayIntensity: 1.7, duskIntensity: 2.0, nightIntensity: 2.3 },
      ],
      windowMats: [{ mat: skylightMat, dayEmissive: 0.85, duskEmissive: 0.55, nightEmissive: 0.32 }],
      animatedLanterns: [],
      animatedAccents: [],
    };
  }

  /**
   * Interior 4: 诸城恐龙博物馆 · 山东龙巨型骨架大厅 (24m × 18m × 10.6m, x ∈ [-12, 12], z ∈ [-11, 7])
   */
  private buildDinosaurHallInterior(): BuiltInterior {
    const group = new THREE.Group();
    group.name = 'interior_dinosaur_hall';

    const slateFloorTex = createTileFloorTexture('#2c3440', 'rgba(86,120,156,0.16)', '#1d232b', 4, 7, 6);
    const floorMat = new THREE.MeshStandardMaterial({ map: slateFloorTex, roughness: 0.45, metalness: 0.16 });
    const wallMat = new THREE.MeshStandardMaterial({ color: 0x222832, roughness: 0.78 });
    const ceilingMat = new THREE.MeshStandardMaterial({ color: 0x171c24, roughness: 0.85 });
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x454f5e, roughness: 0.38, metalness: 0.72 });
    const oakTreadMat = new THREE.MeshStandardMaterial({
      map: createWoodPlankTexture('#8c6642', '#573c24', 3, 2),
      roughness: 0.62,
    });
    const plinthMat = new THREE.MeshStandardMaterial({ color: 0x343b46, roughness: 0.62 });
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0x8ed8ff,
      roughness: 0.12,
      metalness: 0.25,
      transparent: true,
      opacity: 0.24,
    });
    const blueGlowMat = new THREE.MeshStandardMaterial({
      color: 0x58ccff,
      emissive: new THREE.Color(0x289ef0),
      emissiveIntensity: 1.0,
      roughness: 0.3,
    });
    const amberGlowMat = new THREE.MeshStandardMaterial({
      color: 0xffd27a,
      emissive: new THREE.Color(0xff9f38),
      emissiveIntensity: 0.9,
      roughness: 0.3,
    });

    addRoomShell(group, -12, 12, -11, 7, 10.6, floorMat, wallMat, ceilingMat, steelMat);
    addOpenDoor(group, 7.0, 0x3b4858, 0x242c38);

    // Architectural Recessed Blue & Gold Exhibition Uplight Strips along walls
    for (const sx of [-11.88, 11.88]) {
      for (const sz of [-6.0, -1.5, 3.0]) {
        const strip = new THREE.Mesh(new THREE.BoxGeometry(0.12, 8.2, 0.28), blueGlowMat);
        strip.position.set(sx, 4.6, sz);
        markNonCollidable(strip);
        group.add(strip);
      }
    }

    // North Wall Illuminated Exhibition Title Banner
    const titleTex = makeCanvasTex(1024, 256, (ctx, w, h) => {
      ctx.fillStyle = '#141d29';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#48b8f0';
      ctx.lineWidth = 6;
      ctx.strokeRect(10, 10, w - 20, h - 20);
      ctx.fillStyle = '#ffe5a3';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '900 62px "Microsoft YaHei", sans-serif';
      ctx.fillText('巨型山东龙 · SHANTUNGOSAURUS', w / 2, 104, w - 80);
      ctx.fillStyle = '#8ad6ff';
      ctx.font = '600 30px "Microsoft YaHei", sans-serif';
      ctx.fillText('诸城恐龙博物馆 · 白垩纪晚期世界最大鸭嘴龙化石骨架', w / 2, 182, w - 80);
    });
    const titleMat = new THREE.MeshStandardMaterial({
      map: titleTex,
      emissive: new THREE.Color(0x88d4ff),
      emissiveMap: titleTex,
      emissiveIntensity: 0.45,
      roughness: 0.4,
    });
    const titleBoard = new THREE.Mesh(new THREE.BoxGeometry(12.2, 2.4, 0.14), titleMat);
    titleBoard.position.set(0, 7.8, -10.88);
    group.add(titleBoard);

    // =========================================================================
    // CENTERPIECE 3D GIANT SHANTUNGOSAURUS (山东龙) FOSSIL SKELETON ON OVAL PLINTH
    // =========================================================================
    const exhibit = new THREE.Group();
    exhibit.position.set(0, 0, -2.0);
    exhibit.rotation.y = 0.22; // Slight dramatic museum 3/4 exhibition angle!

    // Oval Dark-Granite Exhibition Plinth (scaled for 16.6m Shantungosaurus inside the 24m hall)
    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(1, 1.06, 0.66, 28), plinthMat);
    plinth.scale.set(7.6, 1, 2.75);
    plinth.position.y = 0.33;
    plinth.castShadow = true;
    plinth.receiveShadow = true;
    exhibit.add(plinth);

    const glowRing = new THREE.Mesh(new THREE.TorusGeometry(1, 0.018, 8, 48), amberGlowMat);
    glowRing.rotation.x = Math.PI * 0.5;
    glowRing.scale.set(7.65, 2.78, 1);
    glowRing.position.y = 0.67;
    markNonCollidable(glowRing);
    exhibit.add(glowRing);

    // Sculpted Ivory-Bone Fossil Material
    const boneMat = new THREE.MeshStandardMaterial({
      color: 0xe6dcc6,
      roughness: 0.52,
      metalness: 0.08,
    });
    const boneDarkMat = new THREE.MeshStandardMaterial({
      color: 0xc2b598,
      roughness: 0.62,
    });

    const addBoneSeg = (
      a: THREE.Vector3,
      b: THREE.Vector3,
      rA: number,
      rB: number,
      mat: THREE.Material = boneMat,
      segs = 8,
    ) => {
      const dir = new THREE.Vector3().subVectors(b, a);
      const len = dir.length();
      if (len < 0.02) return;
      const m = new THREE.Mesh(new THREE.CylinderGeometry(rB, rA, len, segs), mat);
      m.position.copy(a).add(b).multiplyScalar(0.5);
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
      m.castShadow = true;
      exhibit.add(m);
      const j = new THREE.Mesh(new THREE.SphereGeometry(rB * 1.04, segs, 6), mat);
      j.position.copy(b);
      exhibit.add(j);
    };

    // Articulated Curved Spine from Tail Tip (x = -6.0) -> Hips (x = -0.8) -> Shoulders (x = +2.4) -> Head (x = +5.2, y = 5.45)
    const spineCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-5.9, 2.75, 0), // Tail tip
      new THREE.Vector3(-4.2, 3.05, 0),
      new THREE.Vector3(-2.4, 3.45, 0),
      new THREE.Vector3(-0.8, 3.85, 0), // Massive pelvic hip
      new THREE.Vector3(0.8, 4.15, 0), // Dorsal arch peak
      new THREE.Vector3(2.3, 3.85, 0), // Shoulder girdle
      new THREE.Vector3(3.4, 4.35, 0), // Neck base curving gracefully up
      new THREE.Vector3(4.3, 5.15, 0), // Upper neck
      new THREE.Vector3(4.95, 5.45, 0), // Skull base
    ]);

    const vertebraeCount = 34;
    for (let i = 0; i < vertebraeCount; i++) {
      const t0 = i / vertebraeCount;
      const t1 = (i + 1) / vertebraeCount;
      const p0 = spineCurve.getPoint(t0);
      const p1 = spineCurve.getPoint(t1);
      // Thicker through hips/torso, tapering toward tail tip and neck
      const radius = t0 < 0.35 ? 0.08 + t0 * 0.42 : t0 < 0.72 ? 0.24 : Math.max(0.11, 0.24 - (t0 - 0.72) * 0.42);
      addBoneSeg(p0, p1, radius, radius * 0.96, boneMat, 7);

      // Tall neural dorsal spines along vertebrae
      if (i > 2 && i < vertebraeCount - 2) {
        const spineH = t0 > 0.22 && t0 < 0.74 ? 0.56 : 0.28;
        const nSpine = new THREE.Mesh(new THREE.BoxGeometry(0.11, spineH, 0.09), boneDarkMat);
        nSpine.position.set(p0.x, p0.y + spineH * 0.55, 0);
        exhibit.add(nSpine);
      }
    }

    // Articulated Hollow Ribcage (13 paired arched fossil ribs!)
    for (let r = 0; r < 13; r++) {
      const t = 0.38 + (r / 12) * 0.32; // torso span
      const top = spineCurve.getPoint(t);
      const ribDepth = Math.sin(((r + 1) / 14) * Math.PI) * 1.45 + 0.55;
      const ribSpread = Math.sin(((r + 1) / 14) * Math.PI) * 0.85 + 0.35;
      for (const sz of [-1, 1]) {
        const rMid = new THREE.Vector3(top.x + 0.05, top.y - ribDepth * 0.48, sz * ribSpread);
        const rBot = new THREE.Vector3(top.x + 0.14, top.y - ribDepth, sz * ribSpread * 0.55);
        addBoneSeg(top, rMid, 0.065, 0.055, boneMat, 6);
        addBoneSeg(rMid, rBot, 0.055, 0.038, boneMat, 6);
      }
    }

    // Pelvic Girdle (Ilium / Pubis / Ischium)
    for (const sz of [-0.55, 0.55]) {
      const ilium = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.46, 0.16), boneDarkMat);
      ilium.position.set(-0.75, 3.72, sz);
      exhibit.add(ilium);
    }

    // Sculpted Shantungosaurus Duck-Billed Skull & Open Jaw (head at x = +5.0..6.35, y = 5.45m!)
    const skullGroup = new THREE.Group();
    skullGroup.position.set(5.05, 5.45, 0);
    skullGroup.rotation.z = -0.18;
    const cranium = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.52, 0.48), boneMat);
    cranium.position.set(0.25, 0.05, 0);
    const snout = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.34, 0.42), boneMat);
    snout.position.set(0.88, -0.04, 0);
    const jaw = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.18, 0.36), boneDarkMat);
    jaw.position.set(0.75, -0.32, 0);
    jaw.rotation.z = -0.16;
    // Recessed dark eye sockets
    const socketMat = new THREE.MeshStandardMaterial({ color: 0x1a1e26, roughness: 0.9 });
    for (const sz of [-0.245, 0.245]) {
      const eye = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.04, 10), socketMat);
      eye.rotation.x = Math.PI * 0.5;
      eye.position.set(0.32, 0.08, sz);
      skullGroup.add(eye);
    }
    skullGroup.add(cranium, snout, jaw);
    exhibit.add(skullGroup);

    // Powerful Articulated Hind Legs (planted cleanly on plinth top y = 0.66m!)
    for (const [sz, strideX] of [
      [-0.68, 0.35],
      [0.68, -0.38],
    ]) {
      const hip = new THREE.Vector3(-0.75, 3.65, sz);
      const knee = new THREE.Vector3(-0.4 + strideX * 0.5, 2.35, sz * 1.05);
      const ankle = new THREE.Vector3(-0.85 + strideX, 1.32, sz * 1.02);
      const foot = new THREE.Vector3(-0.55 + strideX, 0.72, sz * 1.02);
      addBoneSeg(hip, knee, 0.24, 0.19, boneMat, 9);
      addBoneSeg(knee, ankle, 0.17, 0.14, boneMat, 8);
      addBoneSeg(ankle, foot, 0.13, 0.14, boneMat, 8);
      // Three spreading fossil toes
      for (const tz of [-0.24, 0, 0.24]) {
        addBoneSeg(foot, new THREE.Vector3(foot.x + 0.45, 0.68, foot.z + tz), 0.075, 0.04, boneDarkMat, 6);
      }
    }

    // Articulated Forelimbs & Scapulae
    for (const [sz, reachX] of [
      [-0.78, 0.22],
      [0.78, -0.18],
    ]) {
      const shld = new THREE.Vector3(2.35, 3.55, sz);
      const elbow = new THREE.Vector3(2.05 + reachX * 0.5, 2.55, sz * 1.06);
      const wrist = new THREE.Vector3(2.5 + reachX, 1.65, sz * 1.02);
      const hand = new THREE.Vector3(2.72 + reachX, 1.48, sz * 0.98);
      addBoneSeg(shld, elbow, 0.15, 0.12, boneMat, 8);
      addBoneSeg(elbow, wrist, 0.11, 0.085, boneMat, 7);
      addBoneSeg(wrist, hand, 0.08, 0.055, boneDarkMat, 6);
    }

    // Dark Steel Museum Armature Support Stanchions connecting plinth to spine
    for (const sx of [-3.4, -0.8, 2.3]) {
      const t = (sx + 5.9) / 10.85;
      const pt = spineCurve.getPoint(Math.max(0.05, Math.min(0.95, t)));
      const stanchion = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, pt.y - 0.66, 8), steelMat);
      stanchion.position.set(pt.x, 0.66 + (pt.y - 0.66) * 0.5, 0);
      exhibit.add(stanchion);
    }

    group.add(exhibit);

    // Side Exhibition Information Plaques & Fossil Egg Clutch Display
    const addInfoStand = (px: number, pz: number, rotY: number, heading: string, body: string) => {
      const sg = new THREE.Group();
      sg.position.set(px, 0, pz);
      sg.rotation.y = rotY;
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.0, 0.16), steelMat);
      leg.position.y = 0.5;
      const pTex = makeCanvasTex(384, 224, (ctx, w, h) => {
        ctx.fillStyle = '#182230';
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = '#50c4ff';
        ctx.lineWidth = 4;
        ctx.strokeRect(6, 6, w - 12, h - 12);
        ctx.fillStyle = '#ffe59c';
        ctx.font = '800 30px "Microsoft YaHei", sans-serif';
        ctx.fillText(heading, 22, 54);
        ctx.fillStyle = '#d4e8f8';
        ctx.font = '500 22px "Microsoft YaHei", sans-serif';
        ctx.fillText(body, 22, 114);
        ctx.fillText('发现地：山东诸城白垩纪地层', 22, 162);
      });
      const board = new THREE.Mesh(
        new THREE.BoxGeometry(1.35, 0.78, 0.06),
        new THREE.MeshStandardMaterial({ map: pTex, roughness: 0.4 }),
      );
      board.position.set(0, 1.12, 0.06);
      board.rotation.x = -0.52;
      sg.add(leg, board);
      group.add(sg);
    };
    addInfoStand(-4.8, 3.0, 0.3, '巨大诸城龙 / 山东龙', '全长16.6米 · 站高9.1米');
    addInfoStand(4.8, 3.0, -0.3, '诸城暴龙与角龙', '亚洲顶级大型兽脚类化石群');

    // Display stand for the famous 1.63m giant femur ("华夏第一奇骨")
    const femurStand = new THREE.Group();
    // Keep the central entry aisle clear between the exhibit and its label.
    const femurX = 2.45;
    femurStand.position.set(femurX, 0, 3.35);
    const fPed = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.58, 0.72), plinthMat);
    fPed.position.y = 0.29;
    const fShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 1.63, 10), boneMat);
    fShaft.rotation.z = Math.PI * 0.5;
    fShaft.position.y = 0.80;
    for (const fx of [-0.81, 0.81]) {
      const fKnob = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 8), boneDarkMat);
      fKnob.position.set(fx, 0.80, 0);
      femurStand.add(fKnob);
    }
    femurStand.add(fPed, fShaft);
    group.add(femurStand);
    addInfoStand(femurX, 4.15, 0, '华夏第一奇骨 · 股骨', '实测长1.63米 · 巨型鸭嘴龙化石');

    // WALKABLE STAIRCASES & 2ND-FLOOR FOSSIL VIEWING SKYWALK (y = 4.00m — eye-to-eye with dinosaur skull!)
    for (const side of [-1, 1]) {
      addWalkableStaircase(group, {
        startX: side * 10.6,
        startY: 0.0,
        startZ: 2.6,
        dirX: 0,
        dirZ: -1,
        length: 8.6,
        height: 4.0,
        width: 2.2,
        stepCount: 18, // rise 0.222m, tread 0.478m
        treadMat: oakTreadMat,
        riserMat: steelMat,
        railMat: steelMat,
        railLeft: side > 0,
        railRight: side < 0,
        solidUnder: false,
      });
    }

    // North Skywalk Bridge (y = 4.00m, z ∈ [-11.0, -6.0], width 24m) + Central Viewing Overlook Balcony
    const skywalk = new THREE.Mesh(new THREE.BoxGeometry(24.0, 0.3, 5.0), steelMat);
    skywalk.position.set(0, 3.85, -8.5);
    skywalk.receiveShadow = true;
    const skywalkTop = new THREE.Mesh(new THREE.BoxGeometry(23.6, 0.06, 4.8), oakTreadMat);
    skywalkTop.position.set(0, 4.0, -8.5);
    skywalkTop.receiveShadow = true;
    group.add(skywalk, skywalkTop);

    // Cantilevered central dinosaur-viewing overlook jutting south to z = -4.6 right near the giant skull!
    const overlook = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.3, 1.6), steelMat);
    overlook.position.set(2.8, 3.85, -5.2);
    const overlookTop = new THREE.Mesh(new THREE.BoxGeometry(7.0, 0.06, 1.5), oakTreadMat);
    overlookTop.position.set(2.8, 4.0, -5.2);
    overlookTop.receiveShadow = true;
    group.add(overlook, overlookTop);

    // Glass-and-Steel Skywalk Safety Balustrades
    addBalustradeRun(group, -9.45, -6.08, -0.75, -6.08, 4.02, 1.05, steelMat, glassMat);
    addBalustradeRun(group, -0.75, -6.08, -0.75, -4.45, 4.02, 1.05, steelMat, glassMat);
    addBalustradeRun(group, -0.75, -4.45, 6.35, -4.45, 4.02, 1.05, steelMat, glassMat);
    addBalustradeRun(group, 6.35, -4.45, 6.35, -6.08, 4.02, 1.05, steelMat, glassMat);
    addBalustradeRun(group, 6.35, -6.08, 9.45, -6.08, 4.02, 1.05, steelMat, glassMat);

    // Dramatic Exhibition Lighting (warm amber spotlight on fossil + cool museum blue ambient!)
    const p1 = new THREE.PointLight(0xffe1a8, 2.8, 28, 1.15);
    p1.position.set(1.2, 8.6, -1.6);
    const p2 = new THREE.PointLight(0x66c2ff, 1.8, 26, 1.3);
    p2.position.set(-7.5, 7.2, -3.5);

    return {
      group,
      pointLights: [
        { light: p1, dayIntensity: 2.6, duskIntensity: 2.9, nightIntensity: 3.2 },
        { light: p2, dayIntensity: 1.5, duskIntensity: 1.9, nightIntensity: 2.3 },
      ],
      windowMats: [],
      animatedLanterns: [],
      animatedAccents: [
        { mat: blueGlowMat, base: 0.92, amp: 0.22, speed: 1.8, phase: 0 },
        { mat: amberGlowMat, base: 0.85, amp: 0.18, speed: 2.2, phase: 1.2 },
      ],
    };
  }

  /**
   * Interior 5: 校园教学大厅与阶梯教室 (18m × 14m × 5.4m, x ∈ [-9, 9], z ∈ [-7, 7])
   */
  private buildSchoolHallInterior(): BuiltInterior {
    const group = new THREE.Group();
    group.name = 'interior_school_hall';

    const terrazzoTex = createTileFloorTexture('#dcdfe3', 'rgba(110,118,128,0.18)', '#bcc2c9', 4, 6, 5);
    const floorMat = new THREE.MeshStandardMaterial({ map: terrazzoTex, roughness: 0.55 });
    const wallMat = new THREE.MeshStandardMaterial({ color: 0xf4f5f0, roughness: 0.86 });
    const dadoMat = new THREE.MeshStandardMaterial({ color: 0xdce7e2, roughness: 0.78 });
    const ceilingMat = new THREE.MeshStandardMaterial({ color: 0xf0f2f4, roughness: 0.88 });
    const oakMat = new THREE.MeshStandardMaterial({
      map: createWoodPlankTexture('#c89c68', '#997042', 3, 2),
      roughness: 0.65,
    });
    const darkWoodMat = new THREE.MeshStandardMaterial({ color: 0x5c3e26, roughness: 0.68 });
    const frameMat = new THREE.MeshStandardMaterial({ color: 0xd8dfe6, roughness: 0.42, metalness: 0.35 });
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x4b535e, roughness: 0.5, metalness: 0.5 });
    const windowGlowMat = new THREE.MeshStandardMaterial({
      color: 0xd8f0ff,
      emissive: new THREE.Color(0xeef8ff),
      emissiveIntensity: 0.78,
      roughness: 0.2,
    });
    const ledPanelMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: new THREE.Color(0xf6faff),
      emissiveIntensity: 0.95,
      roughness: 0.2,
    });

    addRoomShell(group, -9, 9, -7, 7, 5.4, floorMat, wallMat, ceilingMat, dadoMat);
    addOpenDoor(group, 7.0, 0x5c3e26, 0x8b623c);

    // Raised Wooden Teacher Podium Platform on North Wall (z ∈ [-7.0, -4.4], y = 0.28m — walkable 1-step!)
    const podium = new THREE.Mesh(new THREE.BoxGeometry(14.0, 0.28, 2.55), oakMat);
    podium.position.set(0, 0.14, -5.72);
    podium.receiveShadow = true;
    group.add(podium);

    // Teacher Lectern Desk & Monitor
    const lectern = new THREE.Mesh(new THREE.BoxGeometry(1.75, 1.02, 0.82), darkWoodMat);
    lectern.position.set(0, 0.79, -5.05);
    lectern.castShadow = true;
    const monitor = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.36, 0.05), steelMat);
    monitor.position.set(0.35, 1.48, -5.08);
    monitor.rotation.x = -0.18;
    group.add(lectern, monitor);

    // Wide Classic Dark-Green Blackboard with Crisp White Chalk Diagrams (CanvasTexture)
    const boardTex = makeCanvasTex(1024, 320, (ctx, w, h) => {
      ctx.fillStyle = '#1e4234';
      ctx.fillRect(0, 0, w, h);
      // Subtle chalk dust smudge
      ctx.fillStyle = 'rgba(255,255,255,0.04)';
      ctx.fillRect(40, 30, w - 80, h - 60);

      ctx.strokeStyle = 'rgba(245, 250, 246, 0.9)';
      ctx.fillStyle = 'rgba(245, 250, 246, 0.92)';
      ctx.lineWidth = 3;

      // Left column: Calculus / Physics formulas
      ctx.font = '700 30px "Microsoft YaHei", sans-serif';
      ctx.fillText('诸城校园阶梯课堂 · 重点解析', 46, 56);
      ctx.font = '600 26px "Times New Roman", serif';
      ctx.fillText('1.  f(x) = a·sin(ωx + φ) + k', 52, 118);
      ctx.fillText('2.  ∫₀^π sin(x) dx = 2', 52, 168);
      ctx.fillText('3.  F = ma    Eₖ = ½mv²', 52, 218);
      ctx.fillText('4.  Δx = v₀t + ½at²', 52, 268);

      // Center: Coordinate axes + parabolic curve + unit circle geometry diagram
      ctx.beginPath();
      ctx.moveTo(460, 260);
      ctx.lineTo(700, 260);
      ctx.moveTo(580, 290);
      ctx.lineTo(580, 50);
      ctx.stroke();
      ctx.strokeStyle = '#ffe588';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(485, 245);
      ctx.quadraticCurveTo(580, 40, 675, 245);
      ctx.stroke();

      // Right: Triangle geometry + encouragement note
      ctx.strokeStyle = '#9be8ff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(770, 245);
      ctx.lineTo(955, 245);
      ctx.lineTo(845, 95);
      ctx.closePath();
      ctx.stroke();
      ctx.fillStyle = '#ffe8a8';
      ctx.font = '700 28px "KaiTi", "Microsoft YaHei", serif';
      ctx.fillText('博学笃志 · 切问近思', 755, 62);
    });
    const blackboard = new THREE.Mesh(
      new THREE.BoxGeometry(8.8, 2.05, 0.08),
      new THREE.MeshStandardMaterial({ map: boardTex, roughness: 0.88 }),
    );
    blackboard.position.set(0, 2.38, -6.92);
    const boardTray = new THREE.Mesh(new THREE.BoxGeometry(8.95, 0.1, 0.18), frameMat);
    boardTray.position.set(0, 1.32, -6.86);
    group.add(blackboard, boardTray);

    // Iconic Red-and-Gold Chinese School Motto Banner above Blackboard: "勤奋 · 求实 · 创新"
    const mottoTex = makeCanvasTex(768, 128, (ctx, w, h) => {
      ctx.fillStyle = '#b62420';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#f3cb68';
      ctx.lineWidth = 6;
      ctx.strokeRect(6, 6, w - 12, h - 12);
      ctx.fillStyle = '#ffe699';
      ctx.font = '900 58px "KaiTi", "Microsoft YaHei", serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('勤  奋  ·  求  实  ·  创  新', w / 2, h / 2);
    });
    const mottoBoard = new THREE.Mesh(
      new THREE.BoxGeometry(7.2, 0.92, 0.08),
      new THREE.MeshStandardMaterial({ map: mottoTex, roughness: 0.55 }),
    );
    mottoBoard.position.set(0, 4.18, -6.92);
    group.add(mottoBoard);

    // 4 Stepped Amphitheater Rows of Student Desks & Benches (with wide 3.0m walkable central aisle!)
    // Rows at z = -2.2, -0.5, +1.2, +2.9, rising gently (+0.20m per row) toward south;
    // South entry concourse (z ∈ [4.2, 7.0]) remains flat at y = 0.0 with clean side access steps!
    const tierHeights = [0.0, 0.2, 0.4, 0.6];
    const tierZs = [-2.2, -0.5, 1.2, 2.9];
    for (let r = 0; r < 4; r++) {
      const ty = tierHeights[r];
      const tz = tierZs[r];
      for (const side of [-1, 1]) {
        const bx = side * 4.55;
        // Tier floor riser platform (walkable!)
        if (ty > 0.01) {
          const riser = new THREE.Mesh(new THREE.BoxGeometry(5.8, ty, 1.72), floorMat);
          riser.position.set(bx, ty * 0.5, tz);
          riser.receiveShadow = true;
          group.add(riser);
        }
        // Long oak lecture desk
        const deskTop = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.06, 0.54), oakMat);
        deskTop.position.set(bx, ty + 0.76, tz - 0.34);
        deskTop.castShadow = true;
        deskTop.receiveShadow = true;
        const modesty = new THREE.Mesh(new THREE.BoxGeometry(5.1, 0.46, 0.05), darkWoodMat);
        modesty.position.set(bx, ty + 0.52, tz - 0.58);
        group.add(deskTop, modesty);
        for (const lx of [-2.35, 0, 2.35]) {
          const leg = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.74, 0.42), steelMat);
          leg.position.set(bx + lx, ty + 0.37, tz - 0.34);
          group.add(leg);
        }
        // Student seating bench behind desk
        const bench = new THREE.Mesh(new THREE.BoxGeometry(5.1, 0.06, 0.34), oakMat);
        bench.position.set(bx, ty + 0.45, tz + 0.32);
        const benchBack = new THREE.Mesh(new THREE.BoxGeometry(5.1, 0.34, 0.05), oakMat);
        benchBack.position.set(bx, ty + 0.74, tz + 0.5);
        group.add(bench, benchBack);
        for (const lx of [-2.2, 0, 2.2]) {
          const bLeg = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.44, 0.3), steelMat);
          bLeg.position.set(bx + lx, ty + 0.22, tz + 0.32);
          group.add(bLeg);
        }
        // Scattered open notebooks on desks
        if ((r + (side > 0 ? 1 : 0)) % 2 === 0) {
          const nb = new THREE.Mesh(
            new THREE.BoxGeometry(0.36, 0.025, 0.26),
            new THREE.MeshStandardMaterial({ color: 0xf7f8fa, roughness: 0.8 }),
          );
          nb.position.set(bx - side * 1.1, ty + 0.805, tz - 0.32);
          nb.rotation.y = 0.12;
          group.add(nb);
        }
      }
    }

    // Gentle back access steps connecting the rear tier (z = 3.76, y = 0.60m) smoothly down to the flat south aisle!
    for (const side of [-1, 1]) {
      addWalkableStaircase(group, {
        startX: side * 4.55,
        startY: 0.0,
        startZ: 4.9,
        dirX: 0,
        dirZ: -1,
        length: 1.14,
        height: 0.6,
        width: 2.2,
        stepCount: 3, // rise 0.20m, tread 0.38m
        treadMat: floorMat,
        riserMat: dadoMat,
        solidUnder: true,
      });
    }

    // Tall Sunlit Classroom Windows along East & West Walls
    for (const side of [-1, 1]) {
      for (const wz of [-3.2, 0.6, 4.2]) {
        const win = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 2.7), windowGlowMat);
        win.rotation.y = side < 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
        win.position.set(side * 8.94, 2.65, wz);
        markNonCollidable(win);
        group.add(win);
        const sill = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.1, 3.0), frameMat);
        sill.position.set(side * 8.86, 1.28, wz);
        group.add(sill);
      }
    }

    // Clean Overhead LED Ceiling Light Panels
    for (const lx of [-4.2, 0, 4.2]) {
      for (const lz of [-3.5, 0.5, 4.2]) {
        const led = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.06, 0.65), ledPanelMat);
        led.position.set(lx, 5.36, lz);
        markNonCollidable(led);
        group.add(led);
      }
    }

    // Bright Crisp Classroom Lighting
    const p1 = new THREE.PointLight(0xf7fbff, 1.9, 24, 1.2);
    p1.position.set(0, 4.7, -3.2);
    const p2 = new THREE.PointLight(0xf7fbff, 1.8, 24, 1.2);
    p2.position.set(0, 4.7, 2.5);

    return {
      group,
      pointLights: [
        { light: p1, dayIntensity: 1.8, duskIntensity: 2.1, nightIntensity: 2.4 },
        { light: p2, dayIntensity: 1.7, duskIntensity: 2.0, nightIntensity: 2.3 },
      ],
      windowMats: [
        { mat: windowGlowMat, dayEmissive: 0.85, duskEmissive: 0.42, nightEmissive: 0.14 },
        { mat: ledPanelMat, dayEmissive: 0.85, duskEmissive: 1.05, nightEmissive: 1.2 },
      ],
      animatedLanterns: [],
      animatedAccents: [],
    };
  }
}
