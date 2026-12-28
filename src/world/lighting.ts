import * as THREE from 'three';
import { LightingPreset } from '../types/world';

export interface PresetConfig {
  skyTop: number;
  skyHorizon: number;
  skyBottom: number;
  cloudColor: number;
  cloudShadow: number;
  cloudOpacity: number;
  starIntensity: number;
  sunColor: number;
  sunIntensity: number;
  sunPos: [number, number, number];
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  fogColor: number;
  fogNear: number;
  fogFar: number;
  exposure: number;
  waterDeep: number;
  waterShallow: number;
  waterSpecColor: number;
  buildingEmissiveIntensity: number;
  headlightIntensity: number;
  groundColor: number;
}

const PRESETS: Record<LightingPreset, PresetConfig> = {
  sunny: {
    skyTop: 0x7a9fd0,
    skyHorizon: 0xf4e7d8,
    skyBottom: 0xe8efe8,
    cloudColor: 0xffffff,
    cloudShadow: 0xc2cde0,
    cloudOpacity: 0.72,
    starIntensity: 0.0,
    sunColor: 0xffe4bc,
    sunIntensity: 1.95,
    sunPos: [210, 185, 165],
    hemiSky: 0xcfe0ff,
    hemiGround: 0xd9c3a0,
    hemiIntensity: 0.96,
    fogColor: 0xe6dfe6,
    fogNear: 620,
    fogFar: 2600,
    exposure: 1.06,
    waterDeep: 0x2689b8,
    waterShallow: 0x5cc4df,
    waterSpecColor: 0xfff8e6,
    buildingEmissiveIntensity: 0.0,
    headlightIntensity: 0.0,
    groundColor: 0xd9e3d2,
  },
  dusk: {
    // Cinematic golden-hour sunset matching 参考图/417_13.jpg (cerulean-violet zenith -> luminous peach-gold horizon -> shimmering aqua-gold lake)
    skyTop: 0x3b659e,
    skyHorizon: 0xf7cfa0,
    skyBottom: 0xeed0b2,
    cloudColor: 0xfff0d4,
    cloudShadow: 0x9aa4bd,
    cloudOpacity: 0.78,
    starIntensity: 0.05,
    sunColor: 0xffd291,
    sunIntensity: 1.92,
    sunPos: [-320, 72, 45],
    hemiSky: 0xffdfb8,
    hemiGround: 0x766c6d,
    hemiIntensity: 0.92,
    fogColor: 0xedd3b4,
    fogNear: 540,
    fogFar: 2450,
    exposure: 1.07,
    waterDeep: 0x2a7b96,
    waterShallow: 0x67b6c4,
    waterSpecColor: 0xffe4a8,
    buildingEmissiveIntensity: 0.42,
    headlightIntensity: 1.6,
    groundColor: 0xc8c5b4,
  },
  night: {
    skyTop: 0x071124,
    skyHorizon: 0x183054,
    skyBottom: 0x101f36,
    cloudColor: 0x2a426b,
    cloudShadow: 0x0e1b32,
    cloudOpacity: 0.38,
    starIntensity: 0.92,
    sunColor: 0xb0d0ff,
    sunIntensity: 0.88,
    sunPos: [-160, 240, -180],
    hemiSky: 0x456aa3,
    hemiGround: 0x26354d,
    hemiIntensity: 0.72,
    fogColor: 0x13243f,
    fogNear: 390,
    fogFar: 1950,
    exposure: 1.1,
    waterDeep: 0x0e2a47,
    waterShallow: 0x1e486e,
    waterSpecColor: 0xb8d4ff,
    buildingEmissiveIntensity: 1.22,
    headlightIntensity: 6.8,
    groundColor: 0x2e3d4f,
  },
};

// DJI 0004 / 0010 filenames indicate 15:43–15:56 local time on Aug 31.
// Approximate late-afternoon sun at 36°N, 119.4°E (+X east, +Z south).
// Only the explicit street route uses this daylight. Colours are visual estimates.
export const renminAfternoon: PresetConfig = {
  ...PRESETS.sunny,
  skyTop:0x6196d8, skyHorizon:0xe9f2fa, cloudShadow:0xc2d3e5,
  cloudOpacity:.94, sunPos:[-263,170,65], sunColor:0xfff2de,
  hemiSky:0xd7e6fc, hemiGround:0xd2c7b3, hemiIntensity:1.11,
  fogColor:0xcadce7, fogNear:295, fogFar:2050,
};

export class LightingSystem {
  readonly sunLight: THREE.DirectionalLight;
  readonly hemiLight: THREE.HemisphereLight;
  readonly skyMesh: THREE.Mesh;
  private readonly skyUniforms: {
    uTopColor: { value: THREE.Color };
    uHorizonColor: { value: THREE.Color };
    uBottomColor: { value: THREE.Color };
    uCloudColor: { value: THREE.Color };
    uCloudShadow: { value: THREE.Color };
    uCloudOpacity: { value: number };
    uAfternoon: { value: boolean };
    uStarIntensity: { value: number };
    uSunDir: { value: THREE.Vector3 };
    uSunColor: { value: THREE.Color };
    uTime: { value: number };
  };
  private currentPreset: LightingPreset = 'sunny';
  private readonly scene: THREE.Scene;
  private readonly renderer: THREE.WebGLRenderer;

  constructor(scene: THREE.Scene, renderer: THREE.WebGLRenderer, private readonly daylight=PRESETS.sunny) {
    this.scene = scene;
    this.renderer = renderer;

    this.hemiLight = new THREE.HemisphereLight(0xc2e4ff, 0xd4cab8, 0.96);
    scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff6e5, 1.95);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.near = 20;
    this.sunLight.shadow.camera.far = 920;
    const d = 175;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    scene.add(this.sunLight);
    scene.add(this.sunLight.target);

    const p0 = this.daylight;
    this.skyUniforms = {
      uTopColor: { value: new THREE.Color(p0.skyTop) },
      uHorizonColor: { value: new THREE.Color(p0.skyHorizon) },
      uBottomColor: { value: new THREE.Color(p0.skyBottom) },
      uCloudColor: { value: new THREE.Color(p0.cloudColor) },
      uCloudShadow: { value: new THREE.Color(p0.cloudShadow) },
      uCloudOpacity: { value: p0.cloudOpacity },
      uAfternoon: { value: p0===renminAfternoon },
      uStarIntensity: { value: p0.starIntensity },
      uSunDir: { value: new THREE.Vector3(...p0.sunPos).normalize() },
      uSunColor: { value: new THREE.Color(p0.sunColor) },
      uTime: { value: 0 },
    };

    const skyMat = new THREE.ShaderMaterial({
      uniforms: this.skyUniforms,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      vertexShader: `
        varying vec3 vWorldDir;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldDir = normalize(position);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 uTopColor;
        uniform vec3 uHorizonColor;
        uniform vec3 uBottomColor;
        uniform vec3 uCloudColor;
        uniform vec3 uCloudShadow;
        uniform float uCloudOpacity;
        uniform bool uAfternoon;
        uniform float uStarIntensity;
        uniform vec3 uSunDir;
        uniform vec3 uSunColor;
        uniform float uTime;
        varying vec3 vWorldDir;

        float hash21(vec2 p) {
          p = fract(p * vec2(123.34, 456.21));
          p += dot(p, p + 45.32);
          return fract(p.x * p.y);
        }

        float noise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          float a = hash21(i);
          float b = hash21(i + vec2(1.0, 0.0));
          float c = hash21(i + vec2(0.0, 1.0));
          float d = hash21(i + vec2(1.0, 1.0));
          return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
        }

        float fbm(vec2 p) {
          float v = 0.0;
          float a = 0.5;
          mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
          for (int i = 0; i < 4; i++) {
            v += a * noise(p);
            p = rot * p * 2.05;
            a *= 0.5;
          }
          return v;
        }

        void main() {
          vec3 dir = normalize(vWorldDir);
          float h = dir.y;
          vec3 col = h >= 0.0
            ? mix(uHorizonColor, uTopColor, pow(clamp(h, 0.0, 1.0), 0.52))
            : mix(uHorizonColor, uBottomColor, clamp(-h * 4.0, 0.0, 1.0));

          // Soft Mie atmospheric scattering around the sun / sunset glow
          vec3 sDir = normalize(uSunDir);
          float sunAmt = max(dot(dir, sDir), 0.0);
          col += uSunColor * pow(sunAmt, 8.0) * 0.22;
          col += uSunColor * pow(sunAmt, 42.0) * 0.45;
          col += uSunColor * smoothstep(0.9978, 0.9995, sunAmt) * 0.95;

          // Drifting painted anime-style clouds above the horizon
          if (h > 0.03) {
            vec2 uv = dir.xz / (h + 0.18) * 1.45 + vec2(uTime * 0.008, uTime * 0.003);
            float n = fbm(uv);
            float n2 = fbm(uv * 2.2 - vec2(uTime * 0.005, 0.0));
            float cloudMask = smoothstep(0.47, 0.78, n * 0.75 + n2 * 0.25);
            float horizonFade = smoothstep(0.03, 0.22, h) * (1.0-smoothstep(0.35, 0.95, h));
            if(uAfternoon) {
              // Broken lower bank of cumulus above the river in 0010.
              float edge=fbm(uv*5.6+vec2(uTime*.013,0.));
              cloudMask=smoothstep(.425,.635,.62*n+.24*n2+.14*edge);
              horizonFade=smoothstep(.025,.105,h)*(1.-smoothstep(.27,.74,h));
            }
            float alpha = cloudMask * horizonFade * uCloudOpacity;
            float sunLit = clamp(0.45 + pow(sunAmt, 3.0) * 0.65 + (n2 - 0.5) * 0.35, 0.0, 1.0);
            vec3 cCol = mix(uCloudShadow, uCloudColor, sunLit);
            col = mix(col, cCol, alpha);
          }

          // Subtle twinkling stars at night
          if (uStarIntensity > 0.01 && h > 0.1) {
            vec2 starCell = floor(dir.xz / (h + 0.15) * 140.0);
            float st = hash21(starCell);
            if (st > 0.994) {
              float twinkle = 0.65 + 0.35 * sin(uTime * 2.4 + st * 90.0);
              col += vec3(0.85, 0.92, 1.0) * uStarIntensity * twinkle * smoothstep(0.1, 0.4, h);
            }
          }

          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });

    this.skyMesh = new THREE.Mesh(new THREE.SphereGeometry(4300, 36, 24), skyMat);
    scene.add(this.skyMesh);

    this.scene.fog = new THREE.Fog(p0.fogColor, p0.fogNear, p0.fogFar);
    this.applyPreset('sunny');
  }

  getPreset(): LightingPreset {
    return this.currentPreset;
  }

  getConfig(): PresetConfig {
    return this.currentPreset==='sunny' ? this.daylight : PRESETS[this.currentPreset];
  }

  getSunDirection(): THREE.Vector3 {
    return this.skyUniforms.uSunDir.value;
  }

  applyPreset(preset: LightingPreset): PresetConfig {
    this.currentPreset = preset;
    const cfg = this.getConfig();
    this.skyUniforms.uAfternoon.value=cfg===renminAfternoon;

    this.skyUniforms.uTopColor.value.setHex(cfg.skyTop);
    this.skyUniforms.uHorizonColor.value.setHex(cfg.skyHorizon);
    this.skyUniforms.uBottomColor.value.setHex(cfg.skyBottom);
    this.skyUniforms.uCloudColor.value.setHex(cfg.cloudColor);
    this.skyUniforms.uCloudShadow.value.setHex(cfg.cloudShadow);
    this.skyUniforms.uCloudOpacity.value = cfg.cloudOpacity;
    this.skyUniforms.uStarIntensity.value = cfg.starIntensity;
    this.skyUniforms.uSunDir.value.set(...cfg.sunPos).normalize();
    this.skyUniforms.uSunColor.value.setHex(cfg.sunColor);

    this.sunLight.color.setHex(cfg.sunColor);
    this.sunLight.intensity = cfg.sunIntensity;

    this.hemiLight.color.setHex(cfg.hemiSky);
    this.hemiLight.groundColor.setHex(cfg.hemiGround);
    this.hemiLight.intensity = cfg.hemiIntensity;

    if (this.scene.fog instanceof THREE.Fog) {
      this.scene.fog.color.setHex(cfg.fogColor);
      this.scene.fog.near = cfg.fogNear;
      this.scene.fog.far = cfg.fogFar;
    }

    this.renderer.toneMappingExposure = cfg.exposure;

    document.body.classList.remove('theme-sunny', 'theme-dusk', 'theme-night');
    document.body.classList.add(`theme-${preset}`);

    return cfg;
  }

  updateTime(elapsedSeconds: number): void {
    this.skyUniforms.uTime.value = elapsedSeconds;
  }

  /** Keep shadow frustum and sky dome centered on the player/camera anchor */
  followTarget(x: number, z: number): void {
    const cfg = this.getConfig();
    this.skyMesh.position.set(x, 0, z);
    const snap = 2.0;
    const sx = Math.round(x / snap) * snap;
    const sz = Math.round(z / snap) * snap;
    this.sunLight.position.set(sx + cfg.sunPos[0], cfg.sunPos[1], sz + cfg.sunPos[2]);
    this.sunLight.target.position.set(sx, 0, sz);
    this.sunLight.target.updateMatrixWorld();
  }
}
