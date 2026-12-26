import * as THREE from 'three';

interface SplashParticle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  maxAge: number;
  baseScale: number;
}

interface RippleParticle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  age: number;
  maxAge: number;
  maxScale: number;
  mesh: THREE.Mesh;
  material: THREE.MeshBasicMaterial;
}

interface DustParticle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  maxAge: number;
  startScale: number;
  endScale: number;
  mesh: THREE.Mesh;
  material: THREE.MeshLambertMaterial;
}

interface BubbleParticle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vy: number;
  wobblePhase: number;
  wobbleAmp: number;
  wobbleFreq: number;
  age: number;
  maxAge: number;
  baseScale: number;
  mesh: THREE.Mesh;
  material: THREE.MeshStandardMaterial;
}

const SPLASH_POOL_SIZE = 64;
const RIPPLE_POOL_SIZE = 20;
const DUST_POOL_SIZE = 32;
const BUBBLE_POOL_SIZE = 28;
const GRAVITY = -9.8;

/** Generates a soft concentric double-ring water ripple texture for crisp surface expansion */
function createWaterRippleTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  const cx = size * 0.5;
  const cy = size * 0.5;

  // Outer crisp aqua-white ring
  const outer = ctx.createRadialGradient(cx, cy, size * 0.34, cx, cy, size * 0.49);
  outer.addColorStop(0.0, 'rgba(225, 248, 255, 0.0)');
  outer.addColorStop(0.42, 'rgba(225, 248, 255, 0.85)');
  outer.addColorStop(0.68, 'rgba(255, 255, 255, 0.95)');
  outer.addColorStop(1.0, 'rgba(225, 248, 255, 0.0)');
  ctx.fillStyle = outer;
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.49, 0, Math.PI * 2);
  ctx.fill();

  // Subtle secondary inner concentric wave crest
  const inner = ctx.createRadialGradient(cx, cy, size * 0.18, cx, cy, size * 0.31);
  inner.addColorStop(0.0, 'rgba(210, 245, 255, 0.0)');
  inner.addColorStop(0.5, 'rgba(220, 248, 255, 0.48)');
  inner.addColorStop(1.0, 'rgba(210, 245, 255, 0.0)');
  ctx.fillStyle = inner;
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.31, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Zero-GC pooled Three.js particle effects system for human exploration in Zhucheng3D:
 * - 64 instanced water splash droplets with gravity arc (1 draw call)
 * - 20 expanding concentric water surface ripple rings locked at waterSurfaceY + 0.035
 * - 32 soft footstep & landing dust puffs
 * - 28 rising underwater bubbles that buoyantly wobble up to waterSurfaceY and pop
 */
export class PlayerEffects {
  readonly group = new THREE.Group();

  // 1. Pooled Water Splash Droplets (InstancedMesh = 1 draw call, zero per-frame allocations)
  private readonly splashMesh: THREE.InstancedMesh;
  private readonly splashGeo: THREE.SphereGeometry;
  private readonly splashMat: THREE.MeshStandardMaterial;
  private readonly splashPool: SplashParticle[] = [];
  private splashCursor = 0;

  // 2. Pooled Expanding Water Surface Ripples
  private readonly rippleGeo: THREE.PlaneGeometry;
  private readonly rippleTex: THREE.CanvasTexture;
  private readonly ripplePool: RippleParticle[] = [];
  private rippleCursor = 0;

  // 3. Pooled Footstep / Landing Dust Puffs
  private readonly dustGeo: THREE.SphereGeometry;
  private readonly dustPool: DustParticle[] = [];
  private dustCursor = 0;

  // 4. Pooled Rising Underwater Bubbles
  private readonly bubbleGeo: THREE.SphereGeometry;
  private readonly bubblePool: BubbleParticle[] = [];
  private bubbleCursor = 0;

  // Pre-allocated scratch matrix & color for zero-GC updates
  private readonly tmpMatrix = new THREE.Matrix4();
  private readonly tmpPos = new THREE.Vector3();
  private readonly tmpQuat = new THREE.Quaternion();
  private readonly tmpScale = new THREE.Vector3();
  private readonly zeroMatrix = new THREE.Matrix4().makeScale(0, 0, 0);

  // Deterministic lightweight pseudo-random seed (fast, zero allocations)
  private rngState = 0x5f3759df;

  constructor() {
    this.group.name = 'ZhuchengPlayerEffects';

    // --- 1. Splash Droplets (64 instanced droplets) ---
    this.splashGeo = new THREE.SphereGeometry(0.052, 7, 6);
    this.splashMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.14,
      metalness: 0.02,
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
    });
    this.splashMesh = new THREE.InstancedMesh(this.splashGeo, this.splashMat, SPLASH_POOL_SIZE);
    this.splashMesh.frustumCulled = false;
    this.splashMesh.castShadow = false;
    this.splashMesh.receiveShadow = false;
    this.splashMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

    const dropletColor = new THREE.Color();
    for (let i = 0; i < SPLASH_POOL_SIZE; i++) {
      this.splashPool.push({
        active: false,
        x: 0,
        y: 0,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        age: 0,
        maxAge: 0.6,
        baseScale: 1,
      });
      this.splashMesh.setMatrixAt(i, this.zeroMatrix);
      // Crisp light-aqua to pure foam-white droplet variation
      dropletColor.setHex(i % 3 === 0 ? 0xffffff : i % 3 === 1 ? 0xd9f7ff : 0xb5ecfc);
      this.splashMesh.setColorAt(i, dropletColor);
    }
    this.splashMesh.instanceMatrix.needsUpdate = true;
    if (this.splashMesh.instanceColor) {
      this.splashMesh.instanceColor.needsUpdate = true;
    }
    this.group.add(this.splashMesh);

    // --- 2. Concentric Water Surface Ripples (20 rings) ---
    this.rippleGeo = new THREE.PlaneGeometry(2.0, 2.0);
    this.rippleGeo.rotateX(-Math.PI / 2);
    this.rippleTex = createWaterRippleTexture();

    for (let i = 0; i < RIPPLE_POOL_SIZE; i++) {
      const mat = new THREE.MeshBasicMaterial({
        map: this.rippleTex,
        color: 0xe6faff,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      });
      const mesh = new THREE.Mesh(this.rippleGeo, mat);
      mesh.visible = false;
      mesh.castShadow = false;
      mesh.receiveShadow = false;
      this.group.add(mesh);
      this.ripplePool.push({
        active: false,
        x: 0,
        y: 0,
        z: 0,
        age: 0,
        maxAge: 1.1,
        maxScale: 1.5,
        mesh,
        material: mat,
      });
    }

    // --- 3. Footstep / Landing Dust Puffs (32 soft light-gray spheres) ---
    this.dustGeo = new THREE.SphereGeometry(0.105, 8, 7);
    for (let i = 0; i < DUST_POOL_SIZE; i++) {
      const mat = new THREE.MeshLambertMaterial({
        color: i % 2 === 0 ? 0xe5e7eb : 0xd9dde3,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(this.dustGeo, mat);
      mesh.visible = false;
      mesh.castShadow = false;
      mesh.receiveShadow = false;
      this.group.add(mesh);
      this.dustPool.push({
        active: false,
        x: 0,
        y: 0,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        age: 0,
        maxAge: 0.55,
        startScale: 0.45,
        endScale: 1.25,
        mesh,
        material: mat,
      });
    }

    // --- 4. Rising Underwater Bubbles (28 translucent cyan-white bubbles) ---
    this.bubbleGeo = new THREE.SphereGeometry(0.044, 8, 7);
    for (let i = 0; i < BUBBLE_POOL_SIZE; i++) {
      const mat = new THREE.MeshStandardMaterial({
        color: 0xdcf9ff,
        emissive: 0x76dcfa,
        emissiveIntensity: 0.28,
        roughness: 0.08,
        metalness: 0.04,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(this.bubbleGeo, mat);
      mesh.visible = false;
      mesh.castShadow = false;
      mesh.receiveShadow = false;
      this.group.add(mesh);
      this.bubblePool.push({
        active: false,
        x: 0,
        y: 0,
        z: 0,
        vy: 0.85,
        wobblePhase: 0,
        wobbleAmp: 0.04,
        wobbleFreq: 5.0,
        age: 0,
        maxAge: 2.2,
        baseScale: 1,
        mesh,
        material: mat,
      });
    }
  }

  private rand(): number {
    let x = this.rngState;
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    this.rngState = x >>> 0;
    return this.rngState / 0xffffffff;
  }

  emitSplashBurst(x: number, y: number, z: number, intensity = 1.0, count = 14): void {
    const clampedIntensity = THREE.MathUtils.clamp(intensity, 0.25, 2.6);
    const spawnCount = Math.min(SPLASH_POOL_SIZE, Math.max(1, Math.round(count)));

    for (let i = 0; i < spawnCount; i++) {
      const p = this.splashPool[this.splashCursor];
      this.splashCursor = (this.splashCursor + 1) % SPLASH_POOL_SIZE;

      const angle = this.rand() * Math.PI * 2;
      const radialSpeed = (0.65 + this.rand() * 1.95) * clampedIntensity;
      const upSpeed = (1.65 + this.rand() * 2.45) * clampedIntensity;

      p.active = true;
      p.x = x + (this.rand() - 0.5) * 0.24;
      p.y = y + 0.04 + this.rand() * 0.12;
      p.z = z + (this.rand() - 0.5) * 0.24;
      p.vx = Math.cos(angle) * radialSpeed;
      p.vy = upSpeed;
      p.vz = Math.sin(angle) * radialSpeed;
      p.age = 0;
      p.maxAge = 0.42 + this.rand() * 0.46;
      p.baseScale = (0.55 + this.rand() * 0.85) * Math.min(1.5, 0.75 + clampedIntensity * 0.35);
    }
  }

  emitWaterRipple(x: number, y: number, z: number, maxScale = 1.65): void {
    const r = this.ripplePool[this.rippleCursor];
    this.rippleCursor = (this.rippleCursor + 1) % RIPPLE_POOL_SIZE;

    r.active = true;
    r.x = x;
    r.y = y + 0.035;
    r.z = z;
    r.age = 0;
    r.maxAge = 0.88 + this.rand() * 0.44;
    r.maxScale = THREE.MathUtils.clamp(maxScale, 0.4, 4.5);

    r.mesh.position.set(x, r.y, z);
    r.mesh.scale.set(0.18, 1, 0.18);
    r.material.opacity = 0.72;
    r.mesh.visible = true;
  }

  emitDustPuff(x: number, y: number, z: number, count = 5): void {
    const spawnCount = Math.min(DUST_POOL_SIZE, Math.max(1, Math.round(count)));

    for (let i = 0; i < spawnCount; i++) {
      const d = this.dustPool[this.dustCursor];
      this.dustCursor = (this.dustCursor + 1) % DUST_POOL_SIZE;

      const angle = this.rand() * Math.PI * 2;
      const spread = 0.22 + this.rand() * 0.72;

      d.active = true;
      d.x = x + (this.rand() - 0.5) * 0.18;
      d.y = y + 0.05 + this.rand() * 0.07;
      d.z = z + (this.rand() - 0.5) * 0.18;
      d.vx = Math.cos(angle) * spread;
      d.vy = 0.26 + this.rand() * 0.44;
      d.vz = Math.sin(angle) * spread;
      d.age = 0;
      d.maxAge = 0.38 + this.rand() * 0.34;
      d.startScale = 0.36 + this.rand() * 0.26;
      d.endScale = d.startScale + 0.65 + this.rand() * 0.55;

      d.mesh.position.set(d.x, d.y, d.z);
      d.mesh.scale.setScalar(d.startScale);
      d.material.opacity = 0.46;
      d.mesh.visible = true;
    }
  }

  emitBubble(x: number, y: number, z: number): void {
    const b = this.bubblePool[this.bubbleCursor];
    this.bubbleCursor = (this.bubbleCursor + 1) % BUBBLE_POOL_SIZE;

    b.active = true;
    b.x = x + (this.rand() - 0.5) * 0.24;
    b.y = y;
    b.z = z + (this.rand() - 0.5) * 0.24;
    b.vy = 0.62 + this.rand() * 0.65;
    b.wobblePhase = this.rand() * Math.PI * 2;
    b.wobbleAmp = 0.024 + this.rand() * 0.036;
    b.wobbleFreq = 4.2 + this.rand() * 3.2;
    b.age = 0;
    b.maxAge = 1.6 + this.rand() * 1.4;
    b.baseScale = 0.55 + this.rand() * 0.95;

    b.mesh.position.set(b.x, b.y, b.z);
    b.mesh.scale.setScalar(b.baseScale);
    b.material.opacity = 0.66;
    b.mesh.visible = true;
  }

  update(dt: number, waterSurfaceY: number): void {
    const clampedDt = Math.min(Math.max(dt, 0.0001), 0.05);

    // 1. Update Splash Droplets (InstancedMesh)
    let splashDirty = false;
    for (let i = 0; i < SPLASH_POOL_SIZE; i++) {
      const p = this.splashPool[i];
      if (!p.active) continue;

      p.age += clampedDt;
      p.vy += GRAVITY * clampedDt;
      p.vx *= 1 - clampedDt * 0.85;
      p.vz *= 1 - clampedDt * 0.85;
      p.x += p.vx * clampedDt;
      p.y += p.vy * clampedDt;
      p.z += p.vz * clampedDt;

      if (p.age >= p.maxAge || (p.vy < 0 && p.y < waterSurfaceY - 0.12)) {
        p.active = false;
        this.splashMesh.setMatrixAt(i, this.zeroMatrix);
        splashDirty = true;
        continue;
      }

      const lifeT = p.age / p.maxAge;
      const scale = p.baseScale * (1 - lifeT * lifeT);
      // Slight vertical stretch proportional to vertical velocity for crisp water-drop arc
      const stretchY = THREE.MathUtils.clamp(1 + Math.abs(p.vy) * 0.14, 1.0, 1.85);
      this.tmpPos.set(p.x, p.y, p.z);
      this.tmpScale.set(scale, scale * stretchY, scale);
      this.tmpMatrix.compose(this.tmpPos, this.tmpQuat, this.tmpScale);
      this.splashMesh.setMatrixAt(i, this.tmpMatrix);
      splashDirty = true;
    }
    if (splashDirty) {
      this.splashMesh.instanceMatrix.needsUpdate = true;
    }

    // 2. Update Concentric Water Surface Ripples (each locked cleanly to its spawn water surface height)
    for (let i = 0; i < RIPPLE_POOL_SIZE; i++) {
      const r = this.ripplePool[i];
      if (!r.active) continue;

      r.age += clampedDt;
      if (r.age >= r.maxAge) {
        r.active = false;
        r.mesh.visible = false;
        continue;
      }

      const t = r.age / r.maxAge;
      const easeOut = 1 - (1 - t) * (1 - t);
      const radius = THREE.MathUtils.lerp(0.18, r.maxScale, easeOut);
      r.mesh.position.set(r.x, r.y, r.z);
      r.mesh.scale.set(radius, 1, radius);
      // Crisp fade-in during first 10%, smooth fade-out across remaining lifetime
      const fadeIn = Math.min(1, t / 0.1);
      r.material.opacity = 0.74 * fadeIn * (1 - t) * (1 - t * 0.35);
    }

    // 3. Update Footstep & Landing Dust Puffs
    const dustDrag = Math.exp(-3.4 * clampedDt);
    for (let i = 0; i < DUST_POOL_SIZE; i++) {
      const d = this.dustPool[i];
      if (!d.active) continue;

      d.age += clampedDt;
      if (d.age >= d.maxAge) {
        d.active = false;
        d.mesh.visible = false;
        continue;
      }

      d.vx *= dustDrag;
      d.vy *= dustDrag;
      d.vz *= dustDrag;
      d.x += d.vx * clampedDt;
      d.y += d.vy * clampedDt;
      d.z += d.vz * clampedDt;

      const t = d.age / d.maxAge;
      const ease = 1 - (1 - t) * (1 - t);
      const scale = THREE.MathUtils.lerp(d.startScale, d.endScale, ease);
      d.mesh.position.set(d.x, d.y, d.z);
      d.mesh.scale.setScalar(scale);
      d.material.opacity = 0.44 * (1 - t) * (1 - t);
    }

    // 4. Update Rising Underwater Bubbles (pop cleanly at waterSurfaceY!)
    for (let i = 0; i < BUBBLE_POOL_SIZE; i++) {
      const b = this.bubblePool[i];
      if (!b.active) continue;

      b.age += clampedDt;
      b.y += b.vy * clampedDt;

      if (b.age >= b.maxAge || b.y >= waterSurfaceY - 0.02) {
        b.active = false;
        b.mesh.visible = false;
        continue;
      }

      const wobble = b.age * b.wobbleFreq + b.wobblePhase;
      const wx = b.x + Math.sin(wobble) * b.wobbleAmp;
      const wz = b.z + Math.cos(wobble * 0.85) * b.wobbleAmp;
      const lifeT = b.age / b.maxAge;
      const scale = b.baseScale * (0.85 + lifeT * 0.38);

      b.mesh.position.set(wx, b.y, wz);
      b.mesh.scale.setScalar(scale);
      b.material.opacity = 0.68 * (1 - lifeT * 0.45);
    }
  }

  dispose(): void {
    this.splashGeo.dispose();
    this.splashMat.dispose();
    this.rippleGeo.dispose();
    this.rippleTex.dispose();
    for (let i = 0; i < this.ripplePool.length; i++) {
      this.ripplePool[i].material.dispose();
    }
    this.dustGeo.dispose();
    for (let i = 0; i < this.dustPool.length; i++) {
      this.dustPool[i].material.dispose();
    }
    this.bubbleGeo.dispose();
    for (let i = 0; i < this.bubblePool.length; i++) {
      this.bubblePool[i].material.dispose();
    }
  }
}
