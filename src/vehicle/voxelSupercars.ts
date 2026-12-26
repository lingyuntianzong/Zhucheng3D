import * as THREE from 'three';

export type SupercarId = 'ferrari' | 'koenigsegg';

export interface SupercarSpec {
  id: SupercarId;
  name: string;
  badge: string;
  subtitle: string;
  maxKmh: number;
  accelMultiplier: number;
  gripBonus: number;
  downforceScale: number;
  accentHex: number;
  caliperHex: number;
  rimHex: number;
  flameCoreHex: number;
  flameOuterHex: number;
  exhaustOffsets: [number, number, number][];
}

export const SUPERCAR_SPECS: Record<SupercarId, SupercarSpec> = {
  ferrari: {
    id: 'ferrari',
    name: '法拉利 SF90 XX',
    badge: 'FERRARI',
    subtitle: 'Rosso Corsa 像素旗舰超跑',
    maxKmh: 1000,
    accelMultiplier: 1.05,
    gripBonus: 1.08,
    downforceScale: 1.12,
    accentHex: 0xdc141c,
    caliperHex: 0xf8ca18,
    rimHex: 0xdce4ee,
    flameCoreHex: 0xffe484,
    flameOuterHex: 0xff5a18,
    exhaustOffsets: [
      [-0.3, -0.14, 2.36],
      [0.3, -0.14, 2.36],
    ],
  },
  koenigsegg: {
    id: 'koenigsegg',
    name: '科尼赛格 Jesko Absolut',
    badge: 'KOENIGSEGG',
    subtitle: '幽灵碳纤维 · F-15 双尾翼极速超跑',
    maxKmh: 1000,
    accelMultiplier: 1.1,
    gripBonus: 1.02,
    downforceScale: 0.96,
    accentHex: 0xff5a14,
    caliperHex: 0xff5a14,
    rimHex: 0x9aa8b8,
    flameCoreHex: 0xb6ecff,
    flameOuterHex: 0x2e8bff,
    exhaustOffsets: [[0, -0.22, 2.46]],
  },
};

export interface BuiltSupercarVisual {
  root: THREE.Group;
  exteriorCanopy: THREE.Group;
  boostFlames: THREE.Group;
  cockpitDashAccent: number;
}

const VOXEL_SIZE = 0.085;
// Base Y maps voxel iy=0 to local y = -0.58 (bottom of front splitter, ~17cm above asphalt when chassis.y=0.75!)
const BASE_Y = -0.58;

/**
 * Compact 3D voxel sculptor with hidden-face culling & subtle vertex AO shading.
 * Compiles ~1,800 micro-voxels into ~8 merged BufferGeometries (blazing fast, crisp MagicaVoxel aesthetic!).
 */
class VoxelSculptor {
  private readonly cells = new Map<string, string>();
  private readonly coords = new Map<string, [number, number, number]>();

  private key(ix: number, iy: number, iz: number): string {
    return `${ix},${iy},${iz}`;
  }

  set(ix: number, iy: number, iz: number, mat: string): void {
    const k = this.key(ix, iy, iz);
    this.cells.set(k, mat);
    this.coords.set(k, [ix, iy, iz]);
  }

  clear(ix: number, iy: number, iz: number): void {
    const k = this.key(ix, iy, iz);
    this.cells.delete(k);
    this.coords.delete(k);
  }

  has(ix: number, iy: number, iz: number): boolean {
    return this.cells.has(this.key(ix, iy, iz));
  }

  /** Fill inclusive box in voxel indices; X grid is symmetric via [-12..-1] and [0..11] around x=0 */
  fillBox(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, mat: string): void {
    for (let x = x0; x <= x1; x++) {
      for (let y = y0; y <= y1; y++) {
        for (let z = z0; z <= z1; z++) {
          this.set(x, y, z, mat);
        }
      }
    }
  }

  /** Symmetric fill using positive distance from center: ax=0 maps to ix=0 and ix=-1; ax=11 maps to ix=11 and ix=-12 */
  fillSym(ax0: number, ax1: number, y0: number, y1: number, z0: number, z1: number, mat: string): void {
    for (let ax = ax0; ax <= ax1; ax++) {
      for (let y = y0; y <= y1; y++) {
        for (let z = z0; z <= z1; z++) {
          this.set(ax, y, z, mat);
          this.set(-ax - 1, y, z, mat);
        }
      }
    }
  }

  carveSym(ax0: number, ax1: number, y0: number, y1: number, z0: number, z1: number): void {
    for (let ax = ax0; ax <= ax1; ax++) {
      for (let y = y0; y <= y1; y++) {
        for (let z = z0; z <= z1; z++) {
          this.clear(ax, y, z);
          this.clear(-ax - 1, y, z);
        }
      }
    }
  }

  /** Carve rounded wheel wells cleanly around front & rear tires so wide voxel wheels sit flush without clipping */
  carveWheelWells(): void {
    // Front wheel center at z = -1.36 -> iz ≈ -16; Rear wheel center at z = +1.34 -> iz ≈ +16
    const wheelCentersZ = [-16, 16];
    for (const cz of wheelCentersZ) {
      for (let dz = -5; dz <= 5; dz++) {
        for (let iy = 0; iy <= 7; iy++) {
          const zDist = dz * VOXEL_SIZE;
          const yDist = BASE_Y + (iy + 0.5) * VOXEL_SIZE - -0.37;
          const r = Math.hypot(zDist, yDist);
          if (r < 0.44) {
            this.carveSym(7, 12, iy, iy, cz + dz, cz + dz);
          }
        }
      }
    }
  }

  /** Compile occupied voxels into merged per-material Meshes, splitting canopy keys into canopyGroup */
  compile(
    materials: Record<string, THREE.Material>,
    canopyKeys: Set<string>,
  ): { bodyGroup: THREE.Group; canopyGroup: THREE.Group } {
    const bodyGroup = new THREE.Group();
    const canopyGroup = new THREE.Group();

    const buckets = new Map<
      string,
      { pos: number[]; norm: number[]; col: number[]; idx: number[]; v: number; isCanopy: boolean }
    >();

    // 6 cardinal face templates (verified outward CCW winding!)
    const FACES: {
      dir: [number, number, number];
      corners: [number, number, number][];
      shade: number;
    }[] = [
      {
        dir: [1, 0, 0],
        corners: [
          [1, 0, 1],
          [1, 0, 0],
          [1, 1, 0],
          [1, 1, 1],
        ],
        shade: 0.94,
      },
      {
        dir: [-1, 0, 0],
        corners: [
          [0, 0, 0],
          [0, 0, 1],
          [0, 1, 1],
          [0, 1, 0],
        ],
        shade: 0.94,
      },
      {
        dir: [0, 1, 0],
        corners: [
          [0, 1, 1],
          [1, 1, 1],
          [1, 1, 0],
          [0, 1, 0],
        ],
        shade: 1.04,
      },
      {
        dir: [0, -1, 0],
        corners: [
          [0, 0, 0],
          [1, 0, 0],
          [1, 0, 1],
          [0, 0, 1],
        ],
        shade: 0.72,
      },
      {
        dir: [0, 0, 1],
        corners: [
          [0, 0, 1],
          [1, 0, 1],
          [1, 1, 1],
          [0, 1, 1],
        ],
        shade: 0.9,
      },
      {
        dir: [0, 0, -1],
        corners: [
          [1, 0, 0],
          [0, 0, 0],
          [0, 1, 0],
          [1, 1, 0],
        ],
        shade: 0.97,
      },
    ];

    for (const [k, matKey] of this.cells.entries()) {
      const [ix, iy, iz] = this.coords.get(k)!;
      const isCanopy = canopyKeys.has(matKey);
      const bucketId = `${isCanopy ? 'C:' : 'B:'}${matKey}`;
      let b = buckets.get(bucketId);
      if (!b) {
        b = { pos: [], norm: [], col: [], idx: [], v: 0, isCanopy };
        buckets.set(bucketId, b);
      }

      const xBase = ix * VOXEL_SIZE;
      const yBase = BASE_Y + iy * VOXEL_SIZE;
      const zBase = iz * VOXEL_SIZE;

      for (const f of FACES) {
        const [dx, dy, dz] = f.dir;
        const neighborKey = this.cells.get(this.key(ix + dx, iy + dy, iz + dz));
        // Cull shared internal faces between two solid voxels in the same visibility group
        if (neighborKey && canopyKeys.has(neighborKey) === isCanopy) continue;

        const s = f.shade;
        for (const [cx, cy, cz] of f.corners) {
          b.pos.push(xBase + cx * VOXEL_SIZE, yBase + cy * VOXEL_SIZE, zBase + cz * VOXEL_SIZE);
          b.norm.push(dx, dy, dz);
          // Subtle voxel relief shading per face + height gradient so micro-voxels pop crisp
          const heightAO = Math.min(1.04, 0.88 + iy * 0.015);
          const vShade = Math.min(1.06, s * heightAO);
          b.col.push(vShade, vShade, vShade);
        }
        const v = b.v;
        b.idx.push(v, v + 1, v + 2, v, v + 2, v + 3);
        b.v += 4;
      }
    }

    for (const [bucketId, b] of buckets.entries()) {
      if (b.pos.length === 0) continue;
      const matKey = bucketId.slice(2);
      const mat = materials[matKey];
      if (!mat) continue;

      const geom = new THREE.BufferGeometry();
      geom.setAttribute('position', new THREE.Float32BufferAttribute(b.pos, 3));
      geom.setAttribute('normal', new THREE.Float32BufferAttribute(b.norm, 3));
      geom.setAttribute('color', new THREE.Float32BufferAttribute(b.col, 3));
      geom.setIndex(b.idx);

      const mesh = new THREE.Mesh(geom, mat);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      if (b.isCanopy) canopyGroup.add(mesh);
      else bodyGroup.add(mesh);
    }

    return { bodyGroup, canopyGroup };
  }
}

/** Build twin glowing exhaust jet flames (scaled dynamically by throttle / Nitro boost!) */
function buildBoostFlames(spec: SupercarSpec): THREE.Group {
  const g = new THREE.Group();
  const outerMat = new THREE.MeshBasicMaterial({
    color: spec.flameOuterHex,
    transparent: true,
    opacity: 0.82,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const coreMat = new THREE.MeshBasicMaterial({
    color: spec.flameCoreHex,
    transparent: true,
    opacity: 0.95,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  // Pixelated stepped voxel flame cones extending toward +Z behind exhaust outlets
  const seg1Geo = new THREE.BoxGeometry(0.16, 0.14, 0.42);
  const seg2Geo = new THREE.BoxGeometry(0.11, 0.1, 0.48);
  const seg3Geo = new THREE.BoxGeometry(0.06, 0.06, 0.38);
  const coreGeo = new THREE.BoxGeometry(0.09, 0.08, 0.34);

  for (const [ex, ey, ez] of spec.exhaustOffsets) {
    const jet = new THREE.Group();
    jet.position.set(ex, ey, ez);

    const s1 = new THREE.Mesh(seg1Geo, outerMat);
    s1.position.z = 0.2;
    const s2 = new THREE.Mesh(seg2Geo, outerMat);
    s2.position.z = 0.54;
    const s3 = new THREE.Mesh(seg3Geo, outerMat);
    s3.position.z = 0.86;
    const c = new THREE.Mesh(coreGeo, coreMat);
    c.position.z = 0.16;

    jet.add(s1, s2, s3, c);
    g.add(jet);
  }
  g.visible = false;
  return g;
}

/**
 * Sculpt the iconic Ferrari SF90 XX / LaFerrari pixelated supercar:
 * - Rosso Corsa crimson bodywork, F1 V-nose hood duct, comma LED matrix headlights
 * - Carbon front splitter, sculpted deep side air scoops, Scuderia yellow fender shields
 * - Low smoked-glass teardrop cockpit + twin flying buttresses + louvered red-glowing V8/V12 engine deck
 * - Quad squared-ring Ferrari taillights, high-mounted twin titanium exhausts, 5-strake carbon diffuser & active rear wing
 */
function buildFerrariVisual(
  headlightMat: THREE.MeshStandardMaterial,
  brakeLightMat: THREE.MeshStandardMaterial,
  reverseLightMat: THREE.MeshStandardMaterial,
): BuiltSupercarVisual {
  const s = new VoxelSculptor();

  // 1. Carbon undertray, razor-low front splitter with upturned dive-plane endplates & side skirts
  s.fillSym(0, 10, 0, 0, -28, 25, 'carbon');
  s.fillSym(0, 11, 0, 0, -24, 24, 'carbon');
  s.fillSym(11, 11, 1, 2, -27, -23, 'carbon'); // Front splitter aerodynamic endplates
  s.fillSym(0, 9, 0, 0, -28, -28, 'yellow'); // Subtle Modena yellow front splitter racing stripe

  // 2. Main Rosso Corsa lower sculpted body & wide muscular haunches
  s.fillSym(0, 10, 1, 3, -26, 24, 'body');
  s.fillSym(0, 11, 1, 4, -22, -10, 'body'); // Front flared wheel fenders
  s.fillSym(0, 11, 1, 5, 8, 23, 'body'); // Wide muscular rear engine haunches

  // Tapered F1-inspired V-nose front hood (low & sharp at -27..-19, sweeping up toward windshield)
  s.fillSym(0, 9, 1, 2, -27, -24, 'body');
  s.fillSym(0, 10, 3, 3, -24, -18, 'body');
  s.fillSym(2, 10, 4, 4, -21, -12, 'body');
  s.fillSym(5, 11, 5, 5, -19, -12, 'body'); // Sculpted front fender crests over tires
  s.fillSym(7, 11, 6, 6, -18, -14, 'body'); // Muscular flared wheel-arch tops cleanly tucking front tires
  // Front hood central carbon S-duct aero channel (LaFerrari / SF90 iconic nose recess!)
  s.fillSym(0, 2, 3, 3, -25, -20, 'carbon');
  s.fillSym(0, 3, 2, 2, -27, -25, 'carbon');
  // Front nose subtle Italian Tricolore micro-emblem + Modena yellow crest
  s.set(-1, 3, -26, 'yellow');
  s.set(0, 3, -26, 'yellow');

  // Front grille air intakes flanking nose
  s.fillSym(4, 9, 1, 1, -27, -26, 'carbon');

  // 3. Comma-shaped SF90 Matrix LED headlights wrapping up the front fenders
  s.fillSym(6, 9, 3, 3, -26, -24, 'headlight');
  s.fillSym(8, 10, 4, 4, -24, -22, 'headlight');
  s.fillSym(9, 10, 2, 2, -26, -26, 'headlight');

  // 4. Sculpted waist & deep side air-intake scoops channeling air to the mid-rear engine
  s.fillSym(0, 10, 4, 5, -11, 10, 'body');
  // Carve dramatic side intake scoop cavity behind doors
  s.carveSym(9, 11, 2, 4, 2, 10);
  s.fillSym(8, 8, 2, 4, 2, 10, 'bodyDark');
  s.fillSym(9, 10, 3, 3, 4, 11, 'carbon'); // Horizontal carbon intake splitter blade
  s.fillSym(10, 10, 1, 1, -8, 9, 'carbon'); // Carbon aero side sill edge
  // Iconic Scuderia Yellow fender shields behind front wheel arches!
  s.fillSym(11, 11, 4, 4, -9, -8, 'yellow');
  // Sculpted aerodynamic wing mirrors on thin carbon stalks
  s.fillSym(11, 12, 6, 6, -8, -7, 'carbon');
  s.fillSym(12, 13, 7, 7, -8, -7, 'body');

  // 5. Rear deck, muscular rear fenders, flying buttresses & glowing louvered V8/V12 engine bay!
  s.fillSym(0, 11, 5, 6, 9, 22, 'body');
  s.fillSym(6, 11, 6, 7, 9, 20, 'body');
  s.fillSym(7, 10, 7, 7, 6, 17, 'body'); // Twin sculpted flying buttresses
  // Recessed mid-engine bay with glowing red Ferrari V8/V12 cylinder banks visible under carbon louvers!
  s.carveSym(0, 5, 6, 7, 7, 19);
  s.fillSym(0, 5, 5, 5, 7, 19, 'carbon');
  s.fillSym(1, 3, 6, 6, 9, 17, 'engine'); // Twin glowing red valve covers!
  s.fillSym(0, 0, 6, 6, 9, 17, 'chrome'); // Central metallic intake plenum
  // Dark carbon aero louver slats spanning over engine bay
  for (const lz of [8, 11, 14, 17]) {
    s.fillSym(0, 5, 7, 7, lz, lz, 'carbon');
  }

  // 6. Low-slung smoked-glass teardrop cockpit canopy (hidden in Cockpit First-Person View)
  // Steep wraparound windshield sweeping from z=-12 to z=-4
  s.fillSym(0, 7, 5, 5, -12, -10, 'canopyGlass');
  s.fillSym(0, 7, 6, 6, -11, -8, 'canopyGlass');
  s.fillSym(0, 7, 7, 7, -9, -6, 'canopyGlass');
  s.fillSym(0, 6, 8, 8, -7, -4, 'canopyGlass');
  s.fillSym(0, 6, 9, 9, -5, 4, 'canopyGlass');
  // Side cockpit glass
  s.fillSym(6, 7, 6, 8, -6, 5, 'canopyGlass');
  // Sleek double-bubble roof panel (carbon center + Rosso Corsa outer rails!)
  s.fillSym(0, 5, 10, 10, -3, 5, 'canopyRoof');
  s.fillSym(0, 2, 10, 10, -3, 5, 'canopyCarbon');
  // Rear bulkhead window behind seats
  s.fillSym(0, 5, 7, 9, 5, 6, 'canopyGlass');
  // Black carbon A-pillars framing the windshield
  s.fillSym(7, 7, 6, 8, -10, -7, 'canopyCarbon');

  // 7. Aggressive rear fascia: quad squared-ring LED taillights, high twin exhausts & massive 5-strake carbon diffuser!
  s.fillSym(0, 10, 2, 5, 24, 25, 'carbon');
  s.fillSym(0, 10, 6, 6, 23, 24, 'body');
  // Iconic SF90 quad squared-ring glowing taillights
  s.fillSym(5, 9, 4, 5, 25, 25, 'taillight');
  s.fillSym(7, 7, 4, 5, 25, 25, 'carbon'); // Split each side into twin rings!
  // Crisp white reverse strip low on rear grille
  s.fillSym(4, 5, 2, 2, 25, 25, 'reverse');
  // SF90 signature high-mounted twin titanium exhaust outlets
  s.fillSym(2, 3, 4, 5, 25, 26, 'chrome');
  // Massive 5-strake Formula-inspired carbon rear diffuser extending beneath rear bumper
  s.fillSym(0, 10, 0, 1, 24, 26, 'carbon');
  for (const dx of [0, 3, 6, 9]) {
    s.fillSym(dx, dx, 0, 2, 25, 27, 'carbon');
  }
  // Crisp Italian Tricolore badge on rear deck lip
  s.set(-2, 6, 24, 'triGreen');
  s.set(-1, 6, 24, 'triGreen');
  s.set(0, 6, 24, 'triWhite');
  s.set(1, 6, 24, 'triRed');
  s.set(2, 6, 24, 'triRed');

  // 8. SF90 XX inspired elevated carbon active rear wing with Rosso Corsa endplates
  s.fillSym(4, 4, 7, 9, 22, 23, 'carbon'); // Twin swan-neck wing pylons
  s.fillSym(0, 11, 9, 9, 22, 25, 'carbon'); // Wide sculpted carbon airfoil blade
  s.fillSym(0, 10, 10, 10, 24, 25, 'carbon'); // Upturned Gurney trailing edge
  s.fillSym(11, 11, 8, 10, 21, 26, 'body'); // Rosso Corsa wing endplates
  s.fillSym(11, 11, 10, 10, 25, 26, 'yellow'); // Modena yellow wingtip accent

  // Carve crisp flared wheel arches for all 4 tires
  s.carveWheelWells();

  const materials: Record<string, THREE.Material> = {
    body: new THREE.MeshStandardMaterial({
      color: 0xe0161e,
      roughness: 0.22,
      metalness: 0.34,
      vertexColors: true,
    }),
    bodyDark: new THREE.MeshStandardMaterial({
      color: 0x7c0b10,
      roughness: 0.45,
      metalness: 0.2,
      vertexColors: true,
    }),
    carbon: new THREE.MeshStandardMaterial({
      color: 0x1c2028,
      roughness: 0.42,
      metalness: 0.32,
      vertexColors: true,
    }),
    yellow: new THREE.MeshStandardMaterial({
      color: 0xf8ca18,
      roughness: 0.28,
      metalness: 0.22,
      vertexColors: true,
    }),
    chrome: new THREE.MeshStandardMaterial({
      color: 0xdbe3ec,
      roughness: 0.18,
      metalness: 0.86,
      vertexColors: true,
    }),
    engine: new THREE.MeshStandardMaterial({
      color: 0xe62020,
      emissive: new THREE.Color(0xff2c1a),
      emissiveIntensity: 0.55,
      roughness: 0.32,
      metalness: 0.4,
      vertexColors: true,
    }),
    triGreen: new THREE.MeshStandardMaterial({ color: 0x009648, roughness: 0.3, vertexColors: true }),
    triWhite: new THREE.MeshStandardMaterial({ color: 0xf7f9fc, roughness: 0.3, vertexColors: true }),
    triRed: new THREE.MeshStandardMaterial({ color: 0xd61e26, roughness: 0.3, vertexColors: true }),
    canopyGlass: new THREE.MeshStandardMaterial({
      color: 0x284e75,
      emissive: new THREE.Color(0x0d2238),
      emissiveIntensity: 0.28,
      roughness: 0.14,
      metalness: 0.28,
      vertexColors: true,
    }),
    canopyRoof: new THREE.MeshStandardMaterial({
      color: 0xe0161e,
      roughness: 0.22,
      metalness: 0.34,
      vertexColors: true,
    }),
    canopyCarbon: new THREE.MeshStandardMaterial({
      color: 0x181c22,
      roughness: 0.35,
      metalness: 0.35,
      vertexColors: true,
    }),
    headlight: headlightMat,
    taillight: brakeLightMat,
    reverse: reverseLightMat,
  };

  const { bodyGroup, canopyGroup } = s.compile(
    materials,
    new Set(['canopyGlass', 'canopyRoof', 'canopyCarbon']),
  );

  const root = new THREE.Group();
  root.name = 'supercar_ferrari_voxel';
  root.add(bodyGroup, canopyGroup);
  const boostFlames = buildBoostFlames(SUPERCAR_SPECS.ferrari);
  root.add(boostFlames);

  return {
    root,
    exteriorCanopy: canopyGroup,
    boostFlames,
    cockpitDashAccent: 0xff2c24,
  };
}

/**
 * Sculpt the iconic Koenigsegg Jesko Absolut / Agera RS pixelated hypercar:
 * - Glacier Pearl Silver-White + full-length exposed Carbon Fiber central spine + Tangelo Racing Orange aero stripes
 * - Ultra-low needle nose with sweeping LED blade headlights
 * - Fighter-jet wraparound sapphire visor windshield (floating canopy, blacked-out A-pillars!)
 * - Jesko Absolut signature F-15 dual vertical rear stabilizer fins + active low-drag rear winglet bridge
 * - Signature Koenigsegg vertical cluster LED taillights, central titanium jet exhaust & massive carbon diffuser
 */
function buildKoenigseggVisual(
  headlightMat: THREE.MeshStandardMaterial,
  brakeLightMat: THREE.MeshStandardMaterial,
  reverseLightMat: THREE.MeshStandardMaterial,
): BuiltSupercarVisual {
  const s = new VoxelSculptor();

  // 1. Carbon undertray, elongated low-drag needle splitter & Tangelo Orange aero trim!
  s.fillSym(0, 10, 0, 0, -29, 26, 'carbon');
  s.fillSym(0, 11, 0, 0, -25, 25, 'carbon');
  s.fillSym(0, 10, 0, 0, -29, -29, 'orange'); // Signature Koenigsegg Tangelo Orange front splitter lip
  s.fillSym(11, 11, 0, 1, -27, -23, 'orange'); // Front aero winglets
  s.fillSym(11, 11, 0, 0, -9, 10, 'orange'); // Side carbon skirt orange racing stripe!

  // 2. Glacier Pearl Silver-White low-slung elongated body + exposed center carbon spine
  s.fillSym(0, 10, 1, 3, -27, 25, 'body');
  s.fillSym(0, 11, 1, 4, -23, -10, 'body'); // Sculpted teardrop front fenders
  s.fillSym(0, 11, 1, 5, 8, 25, 'body'); // Elongated Jesko Absolut low-drag rear clamshell

  // Sharp aerodynamic needle nose hood tapering smoothly
  s.fillSym(0, 8, 1, 2, -28, -25, 'body');
  s.fillSym(0, 10, 3, 3, -24, -18, 'body');
  s.fillSym(3, 10, 4, 4, -22, -12, 'body');
  s.fillSym(5, 11, 5, 5, -20, -12, 'body');
  s.fillSym(7, 11, 6, 6, -18, -14, 'body'); // Flared front fender tops cleanly framing wide front tires
  // Iconic Koenigsegg exposed carbon center hood stripe with twin orange pinstripes!
  s.fillSym(0, 1, 2, 3, -28, -22, 'carbon');
  s.fillSym(0, 2, 4, 4, -22, -12, 'carbon');
  s.fillSym(2, 2, 3, 3, -26, -22, 'orange');
  s.fillSym(3, 3, 4, 4, -21, -12, 'orange');

  // Front deep carbon cooling ducts
  s.fillSym(4, 9, 1, 2, -28, -27, 'carbon');

  // 3. Koenigsegg signature swept-back vertical/angled LED blade headlights
  s.fillSym(6, 7, 3, 3, -27, -25, 'headlight');
  s.fillSym(7, 8, 4, 4, -25, -22, 'headlight');
  s.fillSym(8, 9, 5, 5, -22, -20, 'headlight');

  // 4. Sculpted Koenigsegg waistline, dihedral door accent & deep aero side air channels
  s.fillSym(0, 10, 4, 5, -11, 11, 'body');
  // Deep carved Koenigsegg side intake channel + orange aero blade
  s.carveSym(9, 11, 2, 4, 1, 11);
  s.fillSym(8, 8, 2, 4, 1, 11, 'bodyDark');
  s.fillSym(9, 10, 2, 2, 2, 11, 'carbon');
  s.fillSym(10, 10, 4, 4, 3, 12, 'orange'); // Sweeping orange side aero accent!
  // Fighter-style thin carbon wing mirrors mounted forward on doors
  s.fillSym(11, 12, 6, 6, -9, -8, 'carbon');
  s.fillSym(12, 13, 6, 7, -9, -8, 'carbon');
  s.fillSym(13, 13, 7, 7, -9, -8, 'orange');

  // 5. Fighter-jet wraparound sapphire visor windshield (signature continuous Koenigsegg floating canopy!)
  s.fillSym(0, 8, 5, 5, -13, -9, 'canopyGlass');
  s.fillSym(0, 8, 6, 6, -12, -7, 'canopyGlass');
  s.fillSym(0, 8, 7, 7, -10, 5, 'canopyGlass'); // Full 180° wraparound visor glass!
  s.fillSym(0, 7, 8, 8, -8, 5, 'canopyGlass');
  s.fillSym(0, 6, 9, 9, -6, 4, 'canopyGlass');
  // Detachable Koenigsegg carbon targa roof with ghost-squadron Tangelo Orange twin stripes!
  s.fillSym(0, 5, 10, 10, -4, 4, 'canopyCarbon');
  s.fillSym(1, 1, 10, 10, -4, 4, 'canopyOrange');
  s.fillSym(4, 5, 10, 10, -3, 3, 'canopyBody');

  // 6. Elongated rear clamshell engine deck + Koenigsegg center carbon spine & heat vents
  s.fillSym(0, 11, 5, 6, 10, 24, 'body');
  s.fillSym(0, 4, 6, 7, 6, 22, 'carbon'); // Exposed carbon spine tapering down the rear deck
  s.fillSym(0, 2, 8, 8, 5, 13, 'carbon'); // Dorsal aero spine behind cockpit
  s.fillSym(1, 1, 7, 7, 14, 23, 'orange'); // Orange twin spine lines running to tail
  // Slotted heat extraction louvers on rear clamshell
  for (const lz of [11, 14, 17, 20]) {
    s.fillSym(5, 8, 6, 6, lz, lz, 'bodyDark');
  }

  // 7. JESKO ABSOLUT SIGNATURE: Dual F-15 Fighter-Jet Vertical Rear Stabilizer Fins!
  // Plus a sleek low-drag carbon active bridge winglet connecting the fins for instant hypercar drama
  for (let i = 0; i <= 14; i++) {
    const iz = 13 + i;
    const finTop = Math.min(12, 8 + Math.floor(i * 0.45));
    const finBot = 6;
    s.fillSym(7, 7, finBot, finTop, iz, iz, 'carbon');
    // Razor Tangelo Orange leading/top edge along both F-15 vertical stabilizer fins!
    s.fillSym(7, 7, finTop, finTop, iz, iz, 'orange');
  }
  // Sleek low-profile active aero tail blade bridging between the twin F-15 fins
  s.fillSym(0, 6, 9, 9, 24, 27, 'carbon');
  s.fillSym(0, 6, 9, 9, 27, 27, 'orange');

  // 8. Menacing Rear End: vertical-blade Koenigsegg LED taillights, central titanium jet exhaust & mega diffuser!
  s.fillSym(0, 10, 2, 5, 25, 26, 'carbon');
  s.fillSym(0, 10, 6, 6, 25, 25, 'body');
  // Iconic Koenigsegg angled cluster LED blade taillights
  s.fillSym(6, 9, 5, 5, 26, 26, 'taillight');
  s.fillSym(7, 10, 4, 4, 26, 26, 'taillight');
  s.fillSym(8, 10, 3, 3, 26, 26, 'taillight');
  // Central white reverse strip above exhaust
  s.fillSym(2, 4, 5, 5, 26, 26, 'reverse');
  // Iconic massive central titanium rectangular/hex jet exhaust outlet!
  s.fillSym(0, 2, 3, 4, 26, 27, 'chrome');
  s.fillSym(0, 1, 3, 4, 27, 27, 'bodyDark'); // Hollow dark jet nozzle interior
  // Giant multi-channel aerodynamic carbon rear diffuser with Tangelo Orange strake tips
  s.fillSym(0, 10, 0, 1, 25, 27, 'carbon');
  for (const dx of [0, 3, 6, 9]) {
    s.fillSym(dx, dx, 0, 2, 26, 28, 'carbon');
    s.fillSym(dx, dx, 0, 0, 28, 28, 'orange');
  }

  // Carve flared wheel wells for all 4 racing tires
  s.carveWheelWells();

  const materials: Record<string, THREE.Material> = {
    body: new THREE.MeshStandardMaterial({
      color: 0xeef3f8,
      roughness: 0.2,
      metalness: 0.42,
      vertexColors: true,
    }),
    bodyDark: new THREE.MeshStandardMaterial({
      color: 0x262e38,
      roughness: 0.48,
      metalness: 0.35,
      vertexColors: true,
    }),
    carbon: new THREE.MeshStandardMaterial({
      color: 0x161a21,
      roughness: 0.36,
      metalness: 0.38,
      vertexColors: true,
    }),
    orange: new THREE.MeshStandardMaterial({
      color: 0xff5a14,
      emissive: new THREE.Color(0xff4200),
      emissiveIntensity: 0.14,
      roughness: 0.26,
      metalness: 0.25,
      vertexColors: true,
    }),
    chrome: new THREE.MeshStandardMaterial({
      color: 0xd4dfe9,
      roughness: 0.16,
      metalness: 0.88,
      vertexColors: true,
    }),
    canopyGlass: new THREE.MeshStandardMaterial({
      color: 0x24486e,
      emissive: new THREE.Color(0x0c2036),
      emissiveIntensity: 0.3,
      roughness: 0.12,
      metalness: 0.3,
      vertexColors: true,
    }),
    canopyCarbon: new THREE.MeshStandardMaterial({
      color: 0x161a21,
      roughness: 0.32,
      metalness: 0.4,
      vertexColors: true,
    }),
    canopyOrange: new THREE.MeshStandardMaterial({
      color: 0xff5a14,
      roughness: 0.28,
      metalness: 0.24,
      vertexColors: true,
    }),
    canopyBody: new THREE.MeshStandardMaterial({
      color: 0xeef3f8,
      roughness: 0.2,
      metalness: 0.42,
      vertexColors: true,
    }),
    headlight: headlightMat,
    taillight: brakeLightMat,
    reverse: reverseLightMat,
  };

  const { bodyGroup, canopyGroup } = s.compile(
    materials,
    new Set(['canopyGlass', 'canopyCarbon', 'canopyOrange', 'canopyBody']),
  );

  const root = new THREE.Group();
  root.name = 'supercar_koenigsegg_voxel';
  root.add(bodyGroup, canopyGroup);
  const boostFlames = buildBoostFlames(SUPERCAR_SPECS.koenigsegg);
  root.add(boostFlames);

  return {
    root,
    exteriorCanopy: canopyGroup,
    boostFlames,
    cockpitDashAccent: 0xff621a,
  };
}

export function buildVoxelSupercar(
  id: SupercarId,
  headlightMat: THREE.MeshStandardMaterial,
  brakeLightMat: THREE.MeshStandardMaterial,
  reverseLightMat: THREE.MeshStandardMaterial,
): BuiltSupercarVisual {
  return id === 'koenigsegg'
    ? buildKoenigseggVisual(headlightMat, brakeLightMat, reverseLightMat)
    : buildFerrariVisual(headlightMat, brakeLightMat, reverseLightMat);
}

/**
 * Build a crisp pixelated/voxelized supercar racing wheel (radius = 0.38m, wide 0.33m tire)
 * with stepped voxel tread blocks, metallic/carbon 5-spoke centerlock rim & painted brake caliper accent!
 */
export function buildVoxelWheel(rimHex: number, caliperHex: number, isRear: boolean): THREE.Group {
  const wg = new THREE.Group();
  const width = isRear ? 0.35 : 0.31;

  const tireMat = new THREE.MeshStandardMaterial({ color: 0x181c22, roughness: 0.88, metalness: 0.05 });
  const rimMat = new THREE.MeshStandardMaterial({ color: rimHex, roughness: 0.24, metalness: 0.78 });
  const innerMat = new THREE.MeshStandardMaterial({ color: 0x20262f, roughness: 0.52, metalness: 0.45 });
  const caliperMat = new THREE.MeshStandardMaterial({ color: caliperHex, roughness: 0.32, metalness: 0.32 });

  // Octagonal voxelized tire built from 4 rotated stacked boxes (authentic pixelated silhouette!)
  const tireBlockGeo = new THREE.BoxGeometry(width, 0.74, 0.31);
  for (let i = 0; i < 4; i++) {
    const blk = new THREE.Mesh(tireBlockGeo, tireMat);
    blk.rotation.x = (i / 4) * Math.PI;
    blk.castShadow = true;
    wg.add(blk);
  }

  // Deep-dish inner wheel barrel
  const barrelGeo = new THREE.BoxGeometry(width + 0.014, 0.5, 0.21);
  for (let i = 0; i < 4; i++) {
    const b = new THREE.Mesh(barrelGeo, innerMat);
    b.rotation.x = (i / 4) * Math.PI;
    wg.add(b);
  }

  // Stepped 5-spoke voxelized racing rim visible on both wheel faces
  const spokeGeo = new THREE.BoxGeometry(width + 0.026, 0.068, 0.47);
  for (let i = 0; i < 5; i++) {
    const sp = new THREE.Mesh(spokeGeo, rimMat);
    sp.rotation.x = (i / 5) * Math.PI;
    wg.add(sp);
  }

  // Accent racing centerlock nut & brake caliper block
  const cap = new THREE.Mesh(new THREE.BoxGeometry(width + 0.042, 0.13, 0.13), caliperMat);
  wg.add(cap);

  return wg;
}
