import { AnchorSpec, CameraMode, LightingPreset, TrafficDensity, WorldManifest } from '../types/world';
import { TourStatus } from '../camera/cameraController';
import { SUPERCAR_SPECS, SupercarId } from '../vehicle/voxelSupercars';

export interface HudCallbacks {
  onTeleport: (anchor: AnchorSpec) => void;
  onLightingChange: (preset: LightingPreset) => void;
  onSupercarChange: (carId: SupercarId) => void;
  onToggleCamera: () => void;
  onToggleTour: () => void;
  onNextTourStop: () => void;
  onCycleRefView: () => void;
  onCycleTraffic: () => TrafficDensity;
  onCaptureSnapshot: () => void;
  onToggleMinimapZoom: () => boolean;
}

const TRAFFIC_LABELS: Record<TrafficDensity, string> = {
  low: '🚦 车流: 畅通',
  normal: '🚦 车流: 适中',
  dense: '🚦 车流: 繁忙',
};

export class HudController {
  private readonly speedEl = document.getElementById('speed-value')!;
  private readonly speedBarEl = document.getElementById('speed-bar-fill')!;
  private readonly carNameEl = document.getElementById('car-name-label')!;
  private readonly waterAlertEl = document.getElementById('water-alert')!;
  private readonly gearEl = document.getElementById('gear-label')!;
  private readonly coordEl = document.getElementById('coord-label')!;
  private readonly roadEl = document.getElementById('road-label')!;
  private readonly locEl = document.getElementById('location-label')!;
  private readonly fpsEl = document.getElementById('fps-label')!;
  private readonly chunksEl = document.getElementById('chunks-label')!;
  private readonly camBtn = document.getElementById('btn-camera-mode') as HTMLButtonElement;
  private readonly tourBtn = document.getElementById('btn-tour') as HTMLButtonElement;
  private readonly trafficBtn = document.getElementById('btn-traffic') as HTMLButtonElement;
  private readonly tourBannerEl = document.getElementById('tour-banner')!;
  private readonly tourBadgeEl = document.getElementById('tour-stop-badge')!;
  private readonly tourTitleEl = document.getElementById('tour-title')!;
  private readonly tourSubEl = document.getElementById('tour-sub')!;
  private readonly toastEl = document.getElementById('toast')!;
  private readonly anchorBtns = new Map<string, HTMLButtonElement>();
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
      this.anchorBtns.set(anchor.id, btn);
    }

    // Supercar segmented switcher
    const carGroup = document.getElementById('car-controls');
    if (carGroup) {
      const carButtons = Array.from(carGroup.querySelectorAll('button'));
      for (const btn of carButtons) {
        btn.addEventListener('click', () => {
          const carId = btn.dataset.car as SupercarId;
          this.setActiveCar(carId);
          callbacks.onSupercarChange(carId);
          btn.blur();
        });
      }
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

    // Camera toggle, Tour, Ref View, Traffic Density & Snapshot
    this.camBtn.addEventListener('click', () => {
      callbacks.onToggleCamera();
      this.camBtn.blur();
    });

    this.tourBtn.addEventListener('click', () => {
      callbacks.onToggleTour();
      this.tourBtn.blur();
    });

    const refBtn = document.getElementById('btn-ref-view') as HTMLButtonElement;
    refBtn.addEventListener('click', () => {
      callbacks.onCycleRefView();
      refBtn.blur();
    });

    this.trafficBtn.addEventListener('click', () => {
      const next = callbacks.onCycleTraffic();
      this.trafficBtn.textContent = TRAFFIC_LABELS[next];
      this.trafficBtn.blur();
    });

    const snapBtn = document.getElementById('btn-snapshot') as HTMLButtonElement;
    snapBtn.addEventListener('click', () => {
      callbacks.onCaptureSnapshot();
      snapBtn.blur();
    });

    document.getElementById('btn-tour-next')!.addEventListener('click', (e) => {
      callbacks.onNextTourStop();
      (e.currentTarget as HTMLButtonElement).blur();
    });
    document.getElementById('btn-tour-exit')!.addEventListener('click', (e) => {
      callbacks.onToggleTour();
      (e.currentTarget as HTMLButtonElement).blur();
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

  setActiveAnchor(anchorId: string): void {
    for (const [id, btn] of this.anchorBtns.entries()) {
      btn.classList.toggle('selected', id === anchorId);
    }
  }

  setActiveCar(carId: SupercarId): void {
    const buttons = document.querySelectorAll('#car-controls button');
    buttons.forEach((b) => {
      const el = b as HTMLButtonElement;
      el.classList.toggle('active', el.dataset.car === carId);
    });
    const spec = SUPERCAR_SPECS[carId];
    this.carNameEl.textContent = `${spec.badge} · ${spec.name}`;
    this.carNameEl.classList.toggle('koenigsegg', carId === 'koenigsegg');
  }

  setWaterSubmerged(inWater: boolean): void {
    this.waterAlertEl.classList.toggle('hidden', !inWater);
  }

  setActiveLightingButton(preset: LightingPreset): void {
    const buttons = document.querySelectorAll('#lighting-controls button');
    buttons.forEach((b) => {
      const el = b as HTMLButtonElement;
      el.classList.toggle('active', el.dataset.preset === preset);
    });
  }

  setCameraModeLabel(mode: CameraMode): void {
    this.camBtn.textContent =
      mode === 'follow'
        ? '🎥 第三人称跟随'
        : mode === 'cockpit'
          ? '🚘 驾驶舱第一人称'
          : mode === 'tour'
            ? '🎬 巡游导览中'
            : '🕊 自由探索视角';
    this.tourBtn.classList.toggle('active', mode === 'tour');
    this.tourBtn.textContent = mode === 'tour' ? '⏹ 停止巡游' : '🎬 巡游';
  }

  setTourStatus(status: TourStatus | null): void {
    if (!status || !status.active) {
      this.tourBannerEl.classList.add('hidden');
      this.tourBtn.classList.remove('active');
      this.tourBtn.textContent = '🎬 巡游';
      return;
    }
    this.tourBannerEl.classList.remove('hidden');
    this.tourBtn.classList.add('active');
    this.tourBtn.textContent = '⏹ 停止巡游';
    this.tourBadgeEl.textContent = `${status.stopIndex + 1} / ${status.totalStops}`;
    this.tourTitleEl.textContent =
      status.phase === 'glide' ? `前往 · ${status.anchor.name}` : status.anchor.name;
    this.tourSubEl.textContent = status.anchor.subtitle;
    this.setActiveAnchor(status.anchor.id);
  }

  setChunkCount(loaded: number, total: number): void {
    this.chunksEl.textContent = `${loaded}/${total} 区块`;
  }

  updateTelemetry(
    speedKmh: number,
    gear: string,
    x: number,
    z: number,
    roadName: string,
    district: string,
    nearestAnchorName: string,
    distMeters: number,
    fps: number,
    inWater = false,
  ): void {
    const rounded = Math.round(speedKmh);
    this.speedEl.textContent = `${rounded}`;
    this.speedEl.classList.toggle('fast', rounded >= 300 && rounded < 700);
    this.speedEl.classList.toggle('hyper', rounded >= 700);
    this.speedBarEl.style.width = `${Math.min(100, (speedKmh / 1000) * 100).toFixed(1)}%`;
    this.gearEl.textContent = gear;
    this.setWaterSubmerged(inWater);

    const metersPerDegLat = 111132.92;
    const metersPerDegLon = 111319.49 * Math.cos((this.manifest.origin.lat * Math.PI) / 180);
    const lat = this.manifest.origin.lat - z / metersPerDegLat;
    const lon = this.manifest.origin.lon + x / metersPerDegLon;
    this.coordEl.textContent = `${lat.toFixed(4)}°N, ${lon.toFixed(4)}°E`;

    this.roadEl.textContent = `${roadName} · ${district}`;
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
    }, 2800);
  }
}
