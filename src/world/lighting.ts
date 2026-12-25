import * as THREE from 'three';
import { LightingPreset } from '../types/world';

interface PresetConfig {
  skyTop: number;
  skyHorizon: number;
  skyBottom: number;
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
  waterColor: number;
  buildingEmissiveIntensity: number;
  headlightIntensity: number;
  groundColor: number;
}

const PRESETS: Record<LightingPreset, PresetConfig> = {
  sunny: {
    skyTop: 0x4ca3e8,
    skyHorizon: 0xd9eefc,
    skyBottom: 0xe9f1ea,
    sunColor: 0xfff7e6,
    sunIntensity: 1.85,
    sunPos: [220, 320, 140],
    hemiSky: 0xbfe2ff,
    hemiGround: 0xd4c9b4,
    hemiIntensity: 0.95,
    fogColor: 0xd9eefc,
    fogNear: 550,
    fogFar: 2300,
    exposure: 1.05,
    waterColor: 0x3eb3d8,
    buildingEmissiveIntensity: 0.0,
    headlightIntensity: 0.0,
    groundColor: 0xdbe5d4,
  },
  dusk: {
    skyTop: 0x35447a,
    skyHorizon: 0xff9a6c,
    skyBottom: 0xf4c39f,
    sunColor: 0xffa45b,
    sunIntensity: 1.65,
    sunPos: [-320, 95, 160],
    hemiSky: 0xffbe98,
    hemiGround: 0x5d4c5c,
    hemiIntensity: 0.78,
    fogColor: 0xf0ad8a,
    fogNear: 420,
    fogFar: 2000,
    exposure: 1.02,
    waterColor: 0x3a7ca5,
    buildingEmissiveIntensity: 0.42,
    headlightIntensity: 1.8,
    groundColor: 0xb9b4a4,
  },
  night: {
    skyTop: 0x071024,
    skyHorizon: 0x16294a,
    skyBottom: 0x0d182d,
    sunColor: 0x9fc2ff,
    sunIntensity: 0.62,
    sunPos: [-160, 240, -180],
    hemiSky: 0x355387,
    hemiGround: 0x181f2b,
    hemiIntensity: 0.48,
    fogColor: 0x111f38,
    fogNear: 320,
    fogFar: 1750,
    exposure: 1.08,
    waterColor: 0x143554,
    buildingEmissiveIntensity: 1.15,
    headlightIntensity: 6.5,
    groundColor: 0x26313d,
  },
};

export class LightingSystem {
  readonly sunLight: THREE.DirectionalLight;
  readonly hemiLight: THREE.HemisphereLight;
  readonly skyMesh: THREE.Mesh;
  private readonly skyUniforms: {
    uTopColor: { value: THREE.Color };
    uHorizonColor: { value: THREE.Color };
    uBottomColor: { value: THREE.Color };
    uSunDir: { value: THREE.Vector3 };
    uSunColor: { value: THREE.Color };
  };
  private currentPreset: LightingPreset = 'sunny';
  private readonly scene: THREE.Scene;
  private readonly renderer: THREE.WebGLRenderer;

  constructor(scene: THREE.Scene, renderer: THREE.WebGLRenderer) {
    this.scene = scene;
    this.renderer = renderer;

    this.hemiLight = new THREE.HemisphereLight(0xbfe2ff, 0xd4c9b4, 0.95);
    scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff7e6, 1.85);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.near = 20;
    this.sunLight.shadow.camera.far = 900;
    const d = 165;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    scene.add(this.sunLight);
    scene.add(this.sunLight.target);

    this.skyUniforms = {
      uTopColor: { value: new THREE.Color(PRESETS.sunny.skyTop) },
      uHorizonColor: { value: new THREE.Color(PRESETS.sunny.skyHorizon) },
      uBottomColor: { value: new THREE.Color(PRESETS.sunny.skyBottom) },
      uSunDir: { value: new THREE.Vector3(...PRESETS.sunny.sunPos).normalize() },
      uSunColor: { value: new THREE.Color(PRESETS.sunny.sunColor) },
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
        uniform vec3 uSunDir;
        uniform vec3 uSunColor;
        varying vec3 vWorldDir;
        void main() {
          vec3 dir = normalize(vWorldDir);
          float h = dir.y;
          vec3 col = h >= 0.0
            ? mix(uHorizonColor, uTopColor, pow(clamp(h, 0.0, 1.0), 0.52))
            : mix(uHorizonColor, uBottomColor, clamp(-h * 4.0, 0.0, 1.0));
          float sunAmt = max(dot(dir, normalize(uSunDir)), 0.0);
          col += uSunColor * pow(sunAmt, 36.0) * 0.45;
          col += uSunColor * smoothstep(0.9975, 0.9994, sunAmt) * 0.85;
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });

    this.skyMesh = new THREE.Mesh(new THREE.SphereGeometry(4200, 32, 20), skyMat);
    scene.add(this.skyMesh);

    this.scene.fog = new THREE.Fog(PRESETS.sunny.fogColor, PRESETS.sunny.fogNear, PRESETS.sunny.fogFar);
    this.applyPreset('sunny');
  }

  getPreset(): LightingPreset {
    return this.currentPreset;
  }

  getConfig(): PresetConfig {
    return PRESETS[this.currentPreset];
  }

  applyPreset(preset: LightingPreset): PresetConfig {
    this.currentPreset = preset;
    const cfg = PRESETS[preset];

    this.skyUniforms.uTopColor.value.setHex(cfg.skyTop);
    this.skyUniforms.uHorizonColor.value.setHex(cfg.skyHorizon);
    this.skyUniforms.uBottomColor.value.setHex(cfg.skyBottom);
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

  /** Keep shadow frustum and sky dome centered on the player/camera anchor */
  followTarget(x: number, z: number): void {
    const cfg = PRESETS[this.currentPreset];
    this.skyMesh.position.set(x, 0, z);
    // Snap shadow camera to texel grid to prevent shimmering shadows
    const snap = 2.0;
    const sx = Math.round(x / snap) * snap;
    const sz = Math.round(z / snap) * snap;
    this.sunLight.position.set(sx + cfg.sunPos[0], cfg.sunPos[1], sz + cfg.sunPos[2]);
    this.sunLight.target.position.set(sx, 0, sz);
    this.sunLight.target.updateMatrixWorld();
  }
}
