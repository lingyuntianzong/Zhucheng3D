import { AnchorSpec, CameraMode, LightingPreset, WorldManifest } from '../types/world';

export interface HudCallbacks {
  onTeleport: (anchor: AnchorSpec) => void;
  onLightingChange: (preset: LightingPreset) => void;
  onToggleCamera: () => void;
  onCaptureSnapshot: () => void;
  onToggleMinimapZoom: () => boolean;
}

export class HudController {
  private readonly speedEl = document.getElementById('speed-value')!;
  private readonly gearEl = document.getElementById('gear-label')!;
  private readonly coordEl = document.getElementById('coord-label')!;
  private readonly locEl = document.getElementById('location-label')!;
  private readonly fpsEl = document.getElementById('fps-label')!;
  private readonly chunksEl = document.getElementById('chunks-label')!;
  private readonly camBtn = document.getElementById('btn-camera-mode') as HTMLButtonElement;
  private readonly toastEl = document.getElementById('toast')!;
  private readonly manifest: WorldManifest;
  private toastTimer = 0;

  constructor(manifest: WorldManifest, callbacks: HudCallbacks) {
    this.manifest = manifest;

    // Anchor teleport buttons
    const container = document.getElementById('anchor-buttons')!;
    container.innerHTML = '';
    for (const anchor of manifest.anchors) {
      const btn = document.createElement('button');
      btn.className = `anchor-btn${anchor.primary ? ' primary' : ''}`;
      btn.innerHTML = `
        <div class="anchor-title">
          <span>${anchor.name}</span>
          ${anchor.primary ? '<span class="anchor-tag">核心锚点</span>' : ''}
        </div>
        <div class="anchor-sub">${anchor.subtitle}</div>
      `;
      btn.addEventListener('click', () => {
        callbacks.onTeleport(anchor);
        btn.blur();
      });
      container.appendChild(btn);
    }

    // Lighting segmented buttons
    const lightGroup = document.getElementById('lighting-controls')!;
    const lightButtons = Array.from(lightGroup.querySelectorAll('button'));
    for (const btn of lightButtons) {
      btn.addEventListener('click', () => {
        const preset = btn.dataset.preset as LightingPreset;
        this.setActiveLightingButton(preset);
        callbacks.onLightingChange(preset);
        btn.blur();
      });
    }

    // Camera toggle & snapshot
    this.camBtn.addEventListener('click', () => {
      callbacks.onToggleCamera();
      this.camBtn.blur();
    });

    const snapBtn = document.getElementById('btn-snapshot') as HTMLButtonElement;
    snapBtn.addEventListener('click', () => {
      callbacks.onCaptureSnapshot();
      snapBtn.blur();
    });

    // Minimap zoom toggle
    const zoomBtn = document.getElementById('btn-minimap-zoom') as HTMLButtonElement;
    const toggleZoom = () => {
      const full = callbacks.onToggleMinimapZoom();
      zoomBtn.textContent = full ? '缩放: 全城' : '缩放: 近';
      zoomBtn.blur();
    };
    zoomBtn.addEventListener('click', toggleZoom);
    document.getElementById('minimap-canvas')!.addEventListener('click', toggleZoom);
  }

  setActiveLightingButton(preset: LightingPreset): void {
    const buttons = document.querySelectorAll('#lighting-controls button');
    buttons.forEach((b) => {
      const el = b as HTMLButtonElement;
      el.classList.toggle('active', el.dataset.preset === preset);
    });
  }

  setCameraModeLabel(mode: CameraMode): void {
    this.camBtn.textContent = mode === 'follow' ? '🎥 第三人称跟随' : '🕊 自由探索视角';
  }

  setChunkCount(loaded: number, total: number): void {
    this.chunksEl.textContent = `${loaded}/${total} 区块`;
  }

  updateTelemetry(
    speedKmh: number,
    gear: string,
    x: number,
    z: number,
    nearestAnchorName: string,
    distMeters: number,
    fps: number,
  ): void {
    this.speedEl.textContent = `${Math.round(speedKmh)}`;
    this.gearEl.textContent = gear;

    const metersPerDegLat = 111132.92;
    const metersPerDegLon = 111319.49 * Math.cos((this.manifest.origin.lat * Math.PI) / 180);
    const lat = this.manifest.origin.lat - z / metersPerDegLat;
    const lon = this.manifest.origin.lon + x / metersPerDegLon;
    this.coordEl.textContent = `${lat.toFixed(4)}°N, ${lon.toFixed(4)}°E`;

    const distStr = distMeters < 1000 ? `${Math.round(distMeters)}m` : `${(distMeters / 1000).toFixed(1)}km`;
    this.locEl.textContent = `靠近 ${nearestAnchorName} (${distStr})`;
    this.fpsEl.textContent = `${fps} FPS`;
  }

  showToast(message: string): void {
    this.toastEl.textContent = message;
    this.toastEl.classList.remove('hidden');
    window.clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => {
      this.toastEl.classList.add('hidden');
    }, 2600);
  }
}
