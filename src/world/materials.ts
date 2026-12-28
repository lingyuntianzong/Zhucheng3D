import * as THREE from 'three';
import { LightingPreset, RoadTier } from '../types/world';
import { P, jitter, pick } from '../style/index';
import { PresetConfig } from './lighting';
import { updateGantrySignLighting } from './roadDetails';

const hexCss = (c: THREE.Color) => `#${c.getHexString()}`;

/** Phase 9 stylized architectural color palette for Zhucheng buildings (warm low-saturation tokens) */
export const BUILDING_PALETTE = [
  P.wall.ivory,    // 0: Warm travertine / ivory residential
  P.wall.cream,    // 1: Soft sandstone urban mid-rise
  P.glass.sky,     // 2: Soft architectural slate-commercial
  P.wall.tile,     // 3: Clean academic / civic tile concrete
  P.wall.concrete, // 4: Muted industrial concrete-grey
  P.wall.blush,    // 5: Warm terracotta-cream lakeside residential
];

const DELISI_TOWERS = [P.wall.apricot, P.wall.sand] as const;
const DOWNTOWN_TOWERS = [P.wall.tile, P.wall.concrete, P.glass.sky] as const;
const OLDTOWN_RESIDENTIAL = [P.wall.apricot, P.wall.ivory, P.wall.sand, P.wall.cream, P.wall.blush] as const;
const NANHU_RESIDENTIAL = [P.wall.cream, P.wall.sand, P.wall.ivory] as const;
const INDUSTRIAL_WALLS = [P.wall.concrete, P.wall.tile] as const;
const TERRACOTTA_ROOFS = [P.roof.terracotta, P.roof.terracottaDark] as const;
const SLATE_ROOFS = [P.roof.slate, P.roof.slateLight] as const;

/** Corridor-aware Zhucheng architectural wall tinting (grounded in Batch 2 refs/skyline_overview/ + P01 tokens) */
export function computeCorridorBuildingTint(
  cx: number,
  cz: number,
  h: number,
  styleIdx: number,
  out: THREE.Color,
): THREE.Color {
  const hash = Math.abs(Math.floor(cx * 7 + cz * 13));

  // 1. Delisi Century City corridor east of Chaoran Tai: iconic warm terracotta-apricot high-rises!
  if (h >= 24 && cx >= 55 && cx <= 540 && cz >= -260 && cz <= 360) {
    return jitter(pick(DELISI_TOWERS, hash), hash, 0.04, out);
  }

  // 2. Mizhou Rd / Xinghua Rd / Renmin Rd commercial downtown towers: sleek light slate-blue modern facades
  if (h >= 24 && cx >= -960 && cx <= 1250 && cz >= 220 && cz <= 1350) {
    return jitter(pick(DOWNTOWN_TOWERS, hash), hash, 0.035, out);
  }

  // 2B. Old-town / Fudong Mingdi / Beiguan / Mizhou mid-low-rise residential blocks (calibrated to refs/府东名邸/!)
  if (h >= 8.5 && h < 24 && cx >= -960 && cx <= 1250 && cz >= 160 && cz <= 1500) {
    return jitter(pick(OLDTOWN_RESIDENTIAL, hash), hash, 0.04, out);
  }

  // 3. Nanhu / Fengxiang Lake southern residential zone: warm travertine & sandstone
  if (cz >= 1850) {
    return jitter(pick(NANHU_RESIDENTIAL, hash), hash, 0.035, out);
  }

  // 4. Northern Economic Development Zone industrial / logistics belt
  if (cz <= -3650 && h <= 14) {
    return jitter(pick(INDUSTRIAL_WALLS, hash), hash, 0.03, out);
  }

  // Default: rich natural urban variation
  return jitter(BUILDING_PALETTE[styleIdx % BUILDING_PALETTE.length], hash, 0.04, out);
}

/** Pick authentic Zhucheng roof tile color (terracotta red / slate grey / industrial blue) */
export function computeRoofTileColor(cx: number, cz: number, h: number, out: THREE.Color): THREE.Color {
  const hash = Math.abs(Math.floor(cx * 11 + cz * 17));
  // Northern / eastern industrial factory zones: signature steel-blue & industrial red roofs
  if ((cz <= -3650 || cx >= 2100) && h <= 13.5) {
    return jitter(hash % 3 === 0 ? P.wall.brickRed : P.roof.steelBlue, hash, 0.035, out);
  }
  // Nanhu / Fengxiang lakeside villas & old-town blocks: higher proportion of warm terracotta tiles
  const redThreshold = cz >= 1750 ? 7 : 6; // 60~70% terracotta, 30~40% slate grey
  if (hash % 10 < redThreshold) {
    return jitter(pick(TERRACOTTA_ROOFS, hash), hash, 0.04, out);
  }
  return jitter(pick(SLATE_ROOFS, hash), hash, 0.035, out);
}

function createIntersectionAsphaltTexture(tier: RoadTier): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  const baseColors: Record<RoadTier, string> = {
    arterial: hexCss(P.ground.asphaltPatchDark),
    secondary: hexCss(P.ground.asphalt),
    collector: hexCss(P.ground.asphaltPatchLight),
    local: hexCss(P.ground.curb),
  };

  ctx.fillStyle = baseColors[tier];
  ctx.fillRect(0, 0, 256, 256);

  // Subtle matching asphalt micro-grain (seamless tiling, zero lane markings or curbs)
  ctx.fillStyle = 'rgba(255,255,255,0.022)';
  for (let i = 0; i < 220; i++) {
    const gx = (i * 53) % 256;
    const gy = (i * 97) % 256;
    ctx.fillRect(gx, gy, 2, 2);
  }
  ctx.fillStyle = 'rgba(0,0,0,0.025)';
  for (let i = 0; i < 160; i++) {
    const gx = (i * 71 + 19) % 256;
    const gy = (i * 113 + 37) % 256;
    ctx.fillRect(gx, gy, 3, 3);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createRoadTexture(tier: RoadTier, oneWay = false): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  const baseColors: Record<RoadTier, string> = {
    arterial: hexCss(P.ground.asphaltPatchDark),
    secondary: hexCss(P.ground.asphalt),
    collector: hexCss(P.ground.asphaltPatchLight),
    local: hexCss(P.ground.curb),
  };

  ctx.fillStyle = baseColors[tier];
  ctx.fillRect(0, 0, 256, 256);

  // Subtle realistic asphalt micro-grain & tire wear tracks
  ctx.fillStyle = 'rgba(255,255,255,0.024)';
  for (let i = 0; i < 190; i++) {
    const gx = (i * 53) % 256;
    const gy = (i * 97) % 256;
    ctx.fillRect(gx, gy, 2, 5);
  }
  ctx.fillStyle = 'rgba(0,0,0,0.04)';
  ctx.fillRect(42, 0, 22, 256);
  ctx.fillRect(192, 0, 22, 256);

  // Crisp warm cream sidewalks / curbs along both edges (Phase 9 ground.paver / ground.paverJoint)
  const curbW = oneWay ? 0 : tier === 'local' ? 14 : 18;
  ctx.fillStyle = hexCss(P.ground.paver);
  ctx.fillRect(0, 0, curbW, 256);
  ctx.fillRect(256 - curbW, 0, curbW, 256);

  // Sidewalk paver joints
  ctx.fillStyle = 'rgba(138, 118, 88, 0.34)';
  for (let y = 0; y < 256; y += 32) {
    ctx.fillRect(0, y, curbW, 2);
    ctx.fillRect(256 - curbW, y, curbW, 2);
  }

  // Inner curb shadow line
  ctx.fillStyle = hexCss(P.ground.paverJoint);
  ctx.fillRect(curbW - 3, 0, 3, 256);
  if (!oneWay) ctx.fillRect(256 - curbW, 0, 3, 256);

  // Road shoulder white edge lines
  if (tier !== 'local') {
    ctx.fillStyle = 'rgba(248, 250, 253, 0.88)';
    ctx.fillRect(curbW + 5, 0, 4, 256);
    ctx.fillRect(256 - curbW - 9, 0, 4, 256);
  }

  // Center & lane markings
  if (oneWay) {
    // Two motor lanes and a continuous shoulder marking on the right for e-bikes.
    ctx.fillStyle = 'rgba(244,243,225,.91)';
    ctx.fillRect(181, 0, 3, 256);
    ctx.fillRect(88, 18, 3, 106);
  } else if (tier === 'arterial' || tier === 'secondary') {
    ctx.fillStyle = hexCss(P.ground.markingYellow);
    ctx.fillRect(123, 0, 3.5, 256);
    ctx.fillRect(129.5, 0, 3.5, 256);

    ctx.fillStyle = 'rgba(244, 242, 234, 0.88)';
    for (const dx of [72, 184]) {
      for (let y = 14; y < 256; y += 64) {
        ctx.fillRect(dx - 2, y, 4, 34);
      }
    }
  } else if (tier === 'collector') {
    ctx.fillStyle = hexCss(P.ground.markingYellow);
    for (let y = 16; y < 256; y += 64) {
      ctx.fillRect(126, y, 4, 34);
    }
  } else {
    ctx.fillStyle = 'rgba(242, 246, 250, 0.48)';
    for (let y = 24; y < 256; y += 80) {
      ctx.fillRect(126.5, y, 3, 32);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Refined 512x512 architectural facade texture:
 * Clean multi-story floor slab ribbons, crisp mullioned glazing, subtle reflections & warm night interiors.
 * Designed for world-scale UV tiling (each tile = 4 floors × 16m width) so windows never look oversized or blocky.
 */
function createBuildingTextures(): { map: THREE.CanvasTexture; emissiveMap: THREE.CanvasTexture } {
  const size = 512;
  const albedo = document.createElement('canvas');
  albedo.width = size;
  albedo.height = size;
  const ctx = albedo.getContext('2d')!;

  const em = document.createElement('canvas');
  em.width = size;
  em.height = size;
  const ectx = em.getContext('2d')!;

  // Clean plastered architectural wall background (modulated by vertex/instance color)
  const bg = ctx.createLinearGradient(0, 0, 0, size);
  bg.addColorStop(0, hexCss(P.wall.trim));
  bg.addColorStop(0.5, hexCss(P.wall.ivory));
  bg.addColorStop(1, hexCss(P.wall.tileGrout));
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);

  ectx.fillStyle = 'black';
  ectx.fillRect(0, 0, size, size);

  const rows = 4; // 4 stories per tile (~13.6m tall)
  const cols = 6; // 6 window bays per tile (~16m wide)
  const rowH = size / rows;
  const colW = size / cols;

  for (let r = 0; r < rows; r++) {
    const y = r * rowH;

    // Subtle protruding concrete floor slab + soft underside drop shadow
    ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.fillRect(0, y, size, 7);
    ctx.fillStyle = 'rgba(70, 88, 108, 0.18)';
    ctx.fillRect(0, y + 7, size, 6);
    ctx.fillStyle = 'rgba(105, 120, 138, 0.14)';
    ctx.fillRect(0, y + rowH - 8, size, 8);

    for (let c = 0; c < cols; c++) {
      const x = c * colW;
      const padX = 9;
      const wx = x + padX;
      const wy = y + 20;
      const ww = colW - padX * 2;
      const wh = rowH - 42;

      // Recessed window frame
      ctx.fillStyle = hexCss(P.metal.iron);
      ctx.fillRect(wx - 2, wy - 2, ww + 4, wh + 4);

      // Architectural glass gradient (sky reflection at top, deeper slate below)
      const gGrad = ctx.createLinearGradient(wx, wy, wx, wy + wh);
      gGrad.addColorStop(0, hexCss(P.glass.sky));
      gGrad.addColorStop(0.45, hexCss(P.glass.day));
      gGrad.addColorStop(1, hexCss(P.roof.slate));
      ctx.fillStyle = gGrad;
      ctx.fillRect(wx, wy, ww, wh);

      // Diagonal subtle sky glint on glass
      ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
      ctx.beginPath();
      ctx.moveTo(wx, wy);
      ctx.lineTo(wx + ww * 0.58, wy);
      ctx.lineTo(wx + ww * 0.2, wy + wh);
      ctx.lineTo(wx, wy + wh);
      ctx.closePath();
      ctx.fill();

      // Thin central aluminum mullion + horizontal transom bar
      ctx.fillStyle = 'rgba(225, 232, 240, 0.55)';
      ctx.fillRect(wx + ww * 0.5 - 1, wy, 2, wh);
      ctx.fillRect(wx, wy + wh * 0.34, ww, 2);

      // Light window sill
      ctx.fillStyle = hexCss(P.wall.trim);
      ctx.fillRect(wx - 3, wy + wh + 1, ww + 6, 4);

      // Warm varied interior night lighting
      const hash = ((r * 37 + c * 19) ^ (r * c * 11 + 5)) & 15;
      if (hash < 6) {
        const emGrad = ectx.createLinearGradient(wx, wy, wx, wy + wh);
        emGrad.addColorStop(0, hash < 3 ? hexCss(P.glass.interiorWarm) : hexCss(P.wall.cream));
        emGrad.addColorStop(1, hash < 3 ? hexCss(P.wood.warm) : hexCss(P.wall.sand));
        ectx.fillStyle = emGrad;
        ectx.fillRect(wx + 2, wy + 2, ww - 4, wh - 4);
        // Keep mullion silhouette crisp even at night
        ectx.fillStyle = hexCss(P.metal.iron);
        ectx.fillRect(wx + ww * 0.5 - 1, wy, 2, wh);
      } else if (hash === 7) {
        ectx.fillStyle = hexCss(P.glass.sky);
        ectx.fillRect(wx + 2, wy + 2, ww - 4, wh - 4);
      }
    }
  }

  const map = new THREE.CanvasTexture(albedo);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;

  const emissiveMap = new THREE.CanvasTexture(em);
  emissiveMap.wrapS = THREE.RepeatWrapping;
  emissiveMap.wrapT = THREE.RepeatWrapping;
  emissiveMap.colorSpace = THREE.SRGBColorSpace;

  return { map, emissiveMap };
}

function createGroundTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle soft organic ground stipple instead of harsh grid
  ctx.fillStyle = 'rgba(95, 115, 98, 0.045)';
  for (let i = 0; i < 600; i++) {
    const x = (i * 73) % 512;
    const y = (i * 139) % 512;
    const s = 4 + (i % 8);
    ctx.fillRect(x, y, s, s);
  }
  ctx.strokeStyle = 'rgba(110, 125, 115, 0.045)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i <= 512; i += 128) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 512);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(512, i);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Animated anime/stylized water shader with shimmering ripples, Fresnel sky reflection & sun sparkle */
function createAnimatedWaterMaterial(): {
  material: THREE.ShaderMaterial;
  uniforms: {
    uTime: { value: number };
    uDeepColor: { value: THREE.Color };
    uShallowColor: { value: THREE.Color };
    uSkyColor: { value: THREE.Color };
    uSunDir: { value: THREE.Vector3 };
    uSunColor: { value: THREE.Color };
    uFogColor: { value: THREE.Color };
    uFogNear: { value: number };
    uFogFar: { value: number };
  };
} {
  const uniforms = {
    uTime: { value: 0 },
    uDeepColor: { value: new THREE.Color(0x2689b8) },
    uShallowColor: { value: new THREE.Color(0x5cc4df) },
    uSkyColor: { value: new THREE.Color(0xd4ecfc) },
    uSunDir: { value: new THREE.Vector3(0.55, 0.72, 0.35).normalize() },
    uSunColor: { value: new THREE.Color(0xfff8e6) },
    uFogColor: { value: new THREE.Color(0xd7ecfb) },
    uFogNear: { value: 620 },
    uFogFar: { value: 2600 },
  };

  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uDeepColor;
      uniform vec3 uShallowColor;
      uniform vec3 uSkyColor;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform vec3 uFogColor;
      uniform float uFogNear;
      uniform float uFogFar;
      varying vec3 vWorldPos;

      float wave(vec2 p, float t) {
        float w = 0.0;
        w += sin(p.x * 0.22 + p.y * 0.15 + t * 1.35) * 0.45;
        w += sin(p.x * -0.17 + p.y * 0.28 + t * 1.1) * 0.35;
        w += sin(p.x * 0.52 - p.y * 0.41 + t * 2.1) * 0.20;
        return w;
      }

      void main() {
        vec2 p = vWorldPos.xz;
        float eps = 0.4;
        float h0 = wave(p, uTime);
        float hx = wave(p + vec2(eps, 0.0), uTime);
        float hz = wave(p + vec2(0.0, eps), uTime);

        vec3 N = normalize(vec3((h0 - hx) * 0.16, 1.0, (h0 - hz) * 0.16));
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 L = normalize(uSunDir);

        // Stylized turquoise-cerulean base modulated by gentle wave crests
        float crest = smoothstep(-0.6, 0.85, h0);
        vec3 waterCol = mix(uDeepColor, uShallowColor, crest * 0.72 + 0.12);

        // Enhanced grazing Fresnel sky & sunset/moonlight horizon mirror reflection (reference 02:42!)
        float fresnel = pow(1.0 - max(dot(N, V), 0.0), 2.75);
        vec3 reflCol = mix(uSkyColor, uSunColor, pow(max(dot(reflect(-V, N), L), 0.0), 3.0) * 0.42);
        waterCol = mix(waterCol, reflCol, clamp(fresnel * 0.84, 0.0, 0.88));

        // Shimmering elongated sun/moon glitter pillar stretching across ripples toward viewer
        vec3 H = normalize(L + V);
        float ndh = max(dot(N, H), 0.0);
        float glitterWave = 0.65 + 0.35 * sin(p.x * 0.9 - p.y * 0.7 + uTime * 3.1);
        float specPillar = pow(ndh, 14.0) * 0.28 * glitterWave;
        float specBroad = pow(ndh, 42.0) * 0.45;
        float specSharp = pow(ndh, 210.0) * 1.25;
        waterCol += uSunColor * (specPillar + specBroad + specSharp);

        // 0010: the narrow Fuqi channel reads dark green under the trees,
        // with short cross-ripples rather than the open lake's cyan swells.
        float fuqi = 1.0 - smoothstep(286.0, 492.0, length((p - vec2(-986., 370.))*vec2(2.2,1.)));
        if (fuqi > 0.0) {
          // Approximate a reflected ray against two sloping bank lines.
          // Short ripples break up the canopy silhouette. No second scene render.
          float nearMix = 1.0-smoothstep(26.,148.,length(cameraPosition-vWorldPos));
          float gust = sin(p.x*.67+p.y*1.41+uTime)*.75 + h0;
          // Break up the regular interference grid at walking height.
          // Short wave trains fade with distance before the surface aliases.
          float phase = sin(p.x*3.81 + p.y*1.28 - uTime*.84) + cos(p.y*4.91 - p.x*2.81 + uTime);
          float r1 = sin(p.y*21.6 + p.x*2.3 + 2.8*uTime + 2.1*gust + 1.3*phase);
          float r2 = cos(p.x*8.45 - p.y*12.6 - 1.8*uTime + gust - 1.7*phase);
          float ripple = (.56*r1+.44*r2)*nearMix;
          vec3 R = reflect(-V,normalize(N+vec3(.023*r2*nearMix,0.,.045*ripple)));
          float along = clamp(485.-p.y,0.,340.);
          float left = -1048. + .27*min(along,83.) + .097*max(along-83.,0.);
          float right = -959. + .34*min(along,51.) - .138*clamp(along-51.,0.,64.)
                      + .105*max(along-115.,0.);
          float transverse = R.x+.097*R.z;
          float bankDist = (transverse<0. ? p.x-left : right-p.x);
          float travel = max(bankDist+5.,2.) / max(abs(transverse),.013);
          float hit = p.y+R.z*min(travel,340.);
          float crown = 9.4+1.6*sin(hit*.37)+1.1*sin(hit*.92)+gust;
          float tree = (1.-smoothstep(crown-3.8,crown+4.2,R.y*travel))
                       * (1.-smoothstep(85.,215.,travel)) * (1.-smoothstep(500.,516.,hit));
          vec3 sky = uSkyColor*vec3(.54,.59,.61);
          vec3 green = uDeepColor*vec3(.32,.44,.24);
          vec3 reflection = mix(sky,green*vec3(.43,.72,.54),tree);
          float glancing = pow(1.-clamp(R.y,0.,1.),1.8);
          vec3 shade = mix(green,reflection,clamp(glancing*.83+.11,0.,1.));
          shade *= 1.+.34*ripple+.053*h0;
          waterCol = mix(waterCol,shade+uSunColor*(specBroad+specSharp)*.65,fuqi*.96);
        }

        // Distance atmospheric fog matching scene.fog
        float dist = length(cameraPosition - vWorldPos);
        float fogFactor = smoothstep(uFogNear, uFogFar, dist);
        waterCol = mix(waterCol, uFogColor, fogFactor);

        gl_FragColor = vec4(waterCol, 1.0);
      }
    `,
  });

  return { material, uniforms };
}

/** Crisp tiled roof texture modulated by vertex/instance color (terracotta red, slate grey, industrial blue) */
function createRoofTileTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#eceef0';
  ctx.fillRect(0, 0, 256, 256);

  // Subtle tile course ribs & shading rows
  for (let y = 0; y < 256; y += 16) {
    ctx.fillStyle = 'rgba(0,0,0,0.09)';
    ctx.fillRect(0, y, 256, 3);
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.fillRect(0, y + 3, 256, 2);
  }
  for (let x = 0; x < 256; x += 24) {
    ctx.fillStyle = 'rgba(0,0,0,0.05)';
    ctx.fillRect(x, 0, 2, 256);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/** Soft radial warm streetlight ground light-pool decal texture (zero expensive PointLights!) */
function createLightPoolTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
  grad.addColorStop(0, 'rgba(255, 224, 152, 0.92)');
  grad.addColorStop(0.38, 'rgba(255, 198, 108, 0.45)');
  grad.addColorStop(0.72, 'rgba(255, 175, 82, 0.14)');
  grad.addColorStop(1, 'rgba(255, 165, 70, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Crisp painted white road-surface forward directional lane arrow texture (ref IMG_20260905_102422.jpg!) */
function createLaneArrowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 128, 256);

  ctx.fillStyle = 'rgba(246, 249, 252, 0.9)';
  // Sleek elongated Chinese road arrow pointing toward -Z (top of canvas)
  ctx.beginPath();
  ctx.moveTo(64, 14);
  ctx.lineTo(106, 98);
  ctx.lineTo(80, 98);
  ctx.lineTo(80, 240);
  ctx.lineTo(48, 240);
  ctx.lineTo(48, 98);
  ctx.lineTo(22, 98);
  ctx.closePath();
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export interface WorldMaterials {
  ground: THREE.MeshStandardMaterial;
  water: THREE.ShaderMaterial;
  park: THREE.MeshStandardMaterial;
  oneWay: THREE.MeshStandardMaterial;
  roads: Record<RoadTier, THREE.MeshStandardMaterial>;
  intersections: Record<RoadTier, THREE.MeshStandardMaterial>;
  buildingSide: THREE.MeshStandardMaterial;
  buildingPolySide: THREE.MeshStandardMaterial;
  buildingRoof: THREE.MeshStandardMaterial;
  buildingPitchedRoof: THREE.MeshStandardMaterial;
  buildingPitchedRoofInst: THREE.MeshStandardMaterial;
  buildingParapet: THREE.MeshStandardMaterial;
  treeTrunk: THREE.MeshStandardMaterial;
  treeFoliage: THREE.MeshStandardMaterial;
  treeFoliageHi: THREE.MeshStandardMaterial;
  lampPole: THREE.MeshStandardMaterial;
  lampHead: THREE.MeshStandardMaterial;
  lampGlowPool: THREE.MeshBasicMaterial;
  roadMarking: THREE.MeshStandardMaterial;
  laneArrow: THREE.MeshBasicMaterial;
  trafficPole: THREE.MeshStandardMaterial;
  trafficHousing: THREE.MeshStandardMaterial;
  trafficRed: THREE.MeshStandardMaterial;
  trafficGreen: THREE.MeshStandardMaterial;
  updateTime: (elapsedSeconds: number) => void;
  updateLighting: (cfg: PresetConfig, preset: LightingPreset, sunDir: THREE.Vector3) => void;
}

export function createWorldMaterials(): WorldMaterials {
  const ground = new THREE.MeshStandardMaterial({
    color: P.wall.trim,
    vertexColors: true,
    map: createGroundTexture(),
    roughness: 0.96,
    metalness: 0.0,
  });

  const waterObj = createAnimatedWaterMaterial();

  const park = new THREE.MeshStandardMaterial({
    color: P.ground.grass,
    roughness: 0.92,
    metalness: 0.0,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  const roads: Record<RoadTier, THREE.MeshStandardMaterial> = {
    arterial: new THREE.MeshStandardMaterial({ map: createRoadTexture('arterial'), roughness: 0.84, metalness: 0.03 }),
    secondary: new THREE.MeshStandardMaterial({ map: createRoadTexture('secondary'), roughness: 0.86, metalness: 0.02 }),
    collector: new THREE.MeshStandardMaterial({ map: createRoadTexture('collector'), roughness: 0.88, metalness: 0.01 }),
    local: new THREE.MeshStandardMaterial({ map: createRoadTexture('local'), roughness: 0.9, metalness: 0.01 }),
  };

  const intersections: Record<RoadTier, THREE.MeshStandardMaterial> = {
    arterial: new THREE.MeshStandardMaterial({
      map: createIntersectionAsphaltTexture('arterial'),
      roughness: 0.84,
      metalness: 0.03,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
    secondary: new THREE.MeshStandardMaterial({
      map: createIntersectionAsphaltTexture('secondary'),
      roughness: 0.86,
      metalness: 0.02,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
    collector: new THREE.MeshStandardMaterial({
      map: createIntersectionAsphaltTexture('collector'),
      roughness: 0.88,
      metalness: 0.01,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
    local: new THREE.MeshStandardMaterial({
      map: createIntersectionAsphaltTexture('local'),
      roughness: 0.9,
      metalness: 0.01,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  };

  const bTex = createBuildingTextures();
  const buildingSide = new THREE.MeshStandardMaterial({
    color: P.wall.ivory,
    map: bTex.map,
    emissive: P.glass.interiorWarm,
    emissiveMap: bTex.emissiveMap,
    emissiveIntensity: 0.0,
    roughness: 0.74,
    metalness: 0.08,
  });

  // Real OSM extruded polygon walls use vertex colors so every building keeps its distinct architectural tint in 1 draw call
  const buildingPolySide = new THREE.MeshStandardMaterial({
    color: P.wall.ivory,
    vertexColors: true,
    map: bTex.map,
    emissive: P.glass.interiorWarm,
    emissiveMap: bTex.emissiveMap,
    emissiveIntensity: 0.0,
    roughness: 0.74,
    metalness: 0.08,
  });

  const buildingRoof = new THREE.MeshStandardMaterial({
    color: P.roof.flat,
    roughness: 0.86,
    metalness: 0.04,
  });

  const roofTileTex = createRoofTileTexture();
  const buildingPitchedRoof = new THREE.MeshStandardMaterial({
    color: P.wall.trim,
    vertexColors: true,
    map: roofTileTex,
    roughness: 0.72,
    metalness: 0.05,
  });
  const buildingPitchedRoofInst = new THREE.MeshStandardMaterial({
    color: P.wall.trim,
    map: roofTileTex,
    roughness: 0.72,
    metalness: 0.05,
  });

  const buildingParapet = new THREE.MeshStandardMaterial({
    color: P.wall.base,
    roughness: 0.82,
    metalness: 0.05,
  });

  const roadMarking = new THREE.MeshStandardMaterial({
    color: P.ground.marking,
    roughness: 0.78,
    metalness: 0.02,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });

  const trafficPole = new THREE.MeshStandardMaterial({
    color: P.wall.ivory,
    roughness: 0.42,
    metalness: 0.36,
  });

  const trafficHousing = new THREE.MeshStandardMaterial({
    color: P.metal.iron,
    roughness: 0.58,
    metalness: 0.2,
  });

  const trafficRed = new THREE.MeshStandardMaterial({
    color: P.accent.red,
    emissive: P.accent.red,
    emissiveIntensity: 0.95,
    roughness: 0.25,
  });

  const trafficGreen = new THREE.MeshStandardMaterial({
    color: P.accent.green,
    emissive: P.accent.green,
    emissiveIntensity: 0.9,
    roughness: 0.25,
  });

  const treeTrunk = new THREE.MeshStandardMaterial({
    color: P.trunk.bark,
    roughness: 0.94,
  });

  // Smooth stylized foliage (calibrated warm olive greens per Phase 9 P01 / docs/research/21)
  const treeFoliage = new THREE.MeshStandardMaterial({
    color: P.leaf.mid,
    roughness: 0.84,
    metalness: 0.0,
    flatShading: false,
  });

  const treeFoliageHi = new THREE.MeshStandardMaterial({
    color: P.leaf.top,
    roughness: 0.82,
    metalness: 0.0,
    flatShading: false,
  });

  // Authentic Zhucheng white modern arterial Y-lamp steel mast (ref IMG_20260905_102422.jpg!)
  const lampPole = new THREE.MeshStandardMaterial({
    color: P.wall.ivory,
    roughness: 0.38,
    metalness: 0.32,
  });

  const lampHead = new THREE.MeshStandardMaterial({
    color: P.wall.trim,
    emissive: P.glass.interiorWarm,
    emissiveIntensity: 0.0,
    roughness: 0.3,
  });

  const laneArrow = new THREE.MeshBasicMaterial({
    map: createLaneArrowTexture(),
    transparent: true,
    opacity: 0.88,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
  });

  const lampGlowPool = new THREE.MeshBasicMaterial({
    map: createLightPoolTexture(),
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  return {
    ground,
    water: waterObj.material,
    park,
    roads,
    oneWay: new THREE.MeshStandardMaterial({ map: createRoadTexture('secondary', true), roughness: .9 }),
    intersections,
    buildingSide,
    buildingPolySide,
    buildingRoof,
    buildingPitchedRoof,
    buildingPitchedRoofInst,
    buildingParapet,
    treeTrunk,
    treeFoliage,
    treeFoliageHi,
    lampPole,
    lampHead,
    lampGlowPool,
    roadMarking,
    laneArrow,
    trafficPole,
    trafficHousing,
    trafficRed,
    trafficGreen,
    updateTime(elapsedSeconds: number) {
      waterObj.uniforms.uTime.value = elapsedSeconds;
    },
    updateLighting(cfg: PresetConfig, preset: LightingPreset, sunDir: THREE.Vector3) {
      waterObj.uniforms.uDeepColor.value.setHex(cfg.waterDeep);
      waterObj.uniforms.uShallowColor.value.setHex(cfg.waterShallow);
      waterObj.uniforms.uSkyColor.value.setHex(cfg.skyHorizon);
      waterObj.uniforms.uSunDir.value.copy(sunDir);
      waterObj.uniforms.uSunColor.value.setHex(cfg.waterSpecColor);
      waterObj.uniforms.uFogColor.value.setHex(cfg.fogColor);
      waterObj.uniforms.uFogNear.value = cfg.fogNear;
      waterObj.uniforms.uFogFar.value = cfg.fogFar;

      buildingSide.emissiveIntensity = cfg.buildingEmissiveIntensity;
      buildingPolySide.emissiveIntensity = cfg.buildingEmissiveIntensity;
      // Preserve vertex color valley/hill/riverbed hues while tinting naturally for dusk & night
      ground.color.setHex(preset === 'night' ? 0x3a4d63 : preset === 'dusk' ? 0xefe0cc : 0xffffff);
      lampHead.emissiveIntensity = preset === 'night' ? 2.6 : preset === 'dusk' ? 0.9 : 0.0;
      lampGlowPool.opacity = preset === 'night' ? 0.62 : preset === 'dusk' ? 0.24 : 0.0;
      trafficRed.emissiveIntensity = preset === 'night' ? 2.6 : preset === 'dusk' ? 1.5 : 0.95;
      trafficGreen.emissiveIntensity = preset === 'night' ? 2.4 : preset === 'dusk' ? 1.4 : 0.9;
      updateGantrySignLighting(preset === 'night' ? 0.72 : preset === 'dusk' ? 0.34 : 0.14);
    },
  };
}
