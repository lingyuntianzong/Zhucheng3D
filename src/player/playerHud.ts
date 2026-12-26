import './player.css';
import { CapStyle, ControlMode, InteractPrompt, LocomotionState, PerspectiveMode, PlayerState } from './types';

export interface PlayerHudCallbacks {
  onToggleControlMode: () => void;
  onTogglePerspective: () => void;
  onSummonVehicle: () => void;
  onToggleFreeCam: () => void;
  onCycleCapStyle: () => void;
  onInteractClick: () => void;
  onExitInterior: () => void;
  onTogglePointerLock: () => void;
}

const LOCOMOTION_LABELS: Record<LocomotionState, { label: string; cls: string }> = {
  idle: { label: '🧍 站立', cls: '' },
  walk: { label: '🚶 步行', cls: '' },
  run: { label: '🏃 疾跑', cls: '' },
  jump: { label: '⬆️ 跳跃', cls: '' },
  fall: { label: '⬇️ 腾空', cls: '' },
  swim_idle: { label: '🏊 水面踩水', cls: 'swim' },
  swim_move: { label: '🏊 自由游泳', cls: 'swim' },
  dive: { label: '🤿 水下潜泳', cls: 'swim' },
  climb: { label: '🧗 徒手攀爬', cls: 'climb' },
  mantle: { label: '🤸 翻越墙顶', cls: 'climb' },
};

const CAP_LABELS: Record<CapStyle, string> = {
  worn: '🎓 戴帽',
  floating: '🎓 悬浮',
  off: '🎓 无帽',
};

/**
 * Self-mounting Player & Vehicle Exploration HUD overlay.
 * Injects cleanly into `#app` so `index.html` needs zero modifications (parallel-session safe!).
 */
export class PlayerHud {
  private readonly dockEl: HTMLDivElement;
  private readonly modeBtn: HTMLButtonElement;
  private readonly povBtn: HTMLButtonElement;
  private readonly summonBtn: HTMLButtonElement;
  private readonly capBtn: HTMLButtonElement;
  private readonly lockBtn: HTMLButtonElement;
  private readonly freeCamBtn: HTMLButtonElement;

  private readonly interactPillEl: HTMLDivElement;
  private readonly interactKeyEl: HTMLSpanElement;
  private readonly interactTitleEl: HTMLDivElement;
  private readonly interactSubEl: HTMLDivElement;

  private readonly vitalsCardEl: HTMLDivElement;
  private readonly stateBadgeEl: HTMLSpanElement;
  private readonly altLabelEl: HTMLSpanElement;
  private readonly staminaFillEl: HTMLDivElement;
  private readonly oxygenRowEl: HTMLDivElement;
  private readonly oxygenFillEl: HTMLDivElement;

  private readonly crosshairEl: HTMLDivElement;
  private readonly underwaterEl: HTMLDivElement;
  private readonly fadeEl: HTMLDivElement;
  private readonly interiorBannerEl: HTMLDivElement;
  private readonly interiorTitleEl: HTMLSpanElement;
  private readonly interiorExitBtn: HTMLButtonElement;

  constructor(callbacks: PlayerHudCallbacks) {
    const app = document.getElementById('app') ?? document.body;

    // 1. Top-Center Mode & Action Dock
    this.dockEl = document.createElement('div');
    this.dockEl.className = 'player-dock';
    this.dockEl.innerHTML = `
      <button class="player-dock-btn active" id="pl-btn-mode" title="切换徒步/上车 (F)">🚶 徒步</button>
      <button class="player-dock-btn" id="pl-btn-pov" title="切换第三人称/第一人称 (C)">🎥 第三人称</button>
      <div class="player-dock-sep"></div>
      <button class="player-dock-btn summon" id="pl-btn-summon" title="召唤超跑至身旁 (B)">🚗 召唤</button>
      <button class="player-dock-btn" id="pl-btn-cap" title="切换学士帽样式 (H)">🎓 戴帽</button>
      <button class="player-dock-btn" id="pl-btn-lock" title="锁定鼠标自由环顾 (双击画面 / Esc 解锁)">🖱 锁视角</button>
      <button class="player-dock-btn" id="pl-btn-free" title="自由航拍镜头 (X)">🕊 航拍</button>
    `;
    app.appendChild(this.dockEl);

    this.modeBtn = this.dockEl.querySelector('#pl-btn-mode') as HTMLButtonElement;
    this.povBtn = this.dockEl.querySelector('#pl-btn-pov') as HTMLButtonElement;
    this.summonBtn = this.dockEl.querySelector('#pl-btn-summon') as HTMLButtonElement;
    this.capBtn = this.dockEl.querySelector('#pl-btn-cap') as HTMLButtonElement;
    this.lockBtn = this.dockEl.querySelector('#pl-btn-lock') as HTMLButtonElement;
    this.freeCamBtn = this.dockEl.querySelector('#pl-btn-free') as HTMLButtonElement;

    this.modeBtn.addEventListener('click', () => {
      callbacks.onToggleControlMode();
      this.modeBtn.blur();
    });
    this.povBtn.addEventListener('click', () => {
      callbacks.onTogglePerspective();
      this.povBtn.blur();
    });
    this.summonBtn.addEventListener('click', () => {
      callbacks.onSummonVehicle();
      this.summonBtn.blur();
    });
    this.capBtn.addEventListener('click', () => {
      callbacks.onCycleCapStyle();
      this.capBtn.blur();
    });
    this.lockBtn.addEventListener('click', () => {
      callbacks.onTogglePointerLock();
      this.lockBtn.blur();
    });
    this.freeCamBtn.addEventListener('click', () => {
      callbacks.onToggleFreeCam();
      this.freeCamBtn.blur();
    });

    // 2. Contextual Interaction Prompt Pill
    this.interactPillEl = document.createElement('div');
    this.interactPillEl.className = 'player-interact-pill hidden';
    this.interactPillEl.innerHTML = `
      <span class="player-interact-key" id="pl-int-key">F</span>
      <div class="player-interact-text">
        <div class="player-interact-title" id="pl-int-title">上车驾驶</div>
        <div class="player-interact-sub" id="pl-int-sub">法拉利 SF90 XX</div>
      </div>
    `;
    this.interactPillEl.addEventListener('click', () => callbacks.onInteractClick());
    app.appendChild(this.interactPillEl);

    this.interactKeyEl = this.interactPillEl.querySelector('#pl-int-key') as HTMLSpanElement;
    this.interactTitleEl = this.interactPillEl.querySelector('#pl-int-title') as HTMLDivElement;
    this.interactSubEl = this.interactPillEl.querySelector('#pl-int-sub') as HTMLDivElement;

    // 3. On-Foot Vitals & Controls Mini Card
    this.vitalsCardEl = document.createElement('div');
    this.vitalsCardEl.className = 'player-vitals-card';
    this.vitalsCardEl.innerHTML = `
      <div class="vitals-top">
        <span class="vitals-state-badge" id="pl-state-badge">🧍 站立</span>
        <span class="vitals-alt" id="pl-alt-label">海拔 0.0m</span>
      </div>
      <div class="vitals-bar-row">
        <span class="vitals-bar-label">体力</span>
        <div class="vitals-bar-track"><div class="vitals-bar-fill stamina" id="pl-stamina-fill" style="width:100%"></div></div>
      </div>
      <div class="vitals-bar-row" id="pl-oxygen-row" style="display:none">
        <span class="vitals-bar-label">氧气</span>
        <div class="vitals-bar-track"><div class="vitals-bar-fill oxygen" id="pl-oxygen-fill" style="width:100%"></div></div>
      </div>
      <div class="vitals-keys-mini">
        <kbd>WASD</kbd> 行走 · <kbd>Shift</kbd> 奔跑 · <kbd>Space</kbd> 跳跃/翻越<br/>
        <kbd>E</kbd> 攀爬墙体 · <kbd>Ctrl</kbd> 潜泳 · <kbd>F</kbd> 进出房/车<br/>
        <kbd>C</kbd> 1P/3P · <kbd>B</kbd> 召唤超跑 · <kbd>H</kbd> 学士帽
      </div>
    `;
    app.appendChild(this.vitalsCardEl);

    this.stateBadgeEl = this.vitalsCardEl.querySelector('#pl-state-badge') as HTMLSpanElement;
    this.altLabelEl = this.vitalsCardEl.querySelector('#pl-alt-label') as HTMLSpanElement;
    this.staminaFillEl = this.vitalsCardEl.querySelector('#pl-stamina-fill') as HTMLDivElement;
    this.oxygenRowEl = this.vitalsCardEl.querySelector('#pl-oxygen-row') as HTMLDivElement;
    this.oxygenFillEl = this.vitalsCardEl.querySelector('#pl-oxygen-fill') as HTMLDivElement;

    // 4. First-Person Crosshair, Underwater Vignette, Transition Overlay, Interior Banner
    this.crosshairEl = document.createElement('div');
    this.crosshairEl.className = 'fp-crosshair hidden';
    app.appendChild(this.crosshairEl);

    this.underwaterEl = document.createElement('div');
    this.underwaterEl.className = 'underwater-overlay';
    app.appendChild(this.underwaterEl);

    this.fadeEl = document.createElement('div');
    this.fadeEl.className = 'interior-fade-overlay';
    app.appendChild(this.fadeEl);

    this.interiorBannerEl = document.createElement('div');
    this.interiorBannerEl.className = 'interior-banner hidden';
    this.interiorBannerEl.innerHTML = `
      <span id="pl-int-banner-title">🏛 室内探索</span>
      <button class="player-dock-btn interior-exit" id="pl-btn-exit-interior">🚪 离开建筑 (F)</button>
    `;
    app.appendChild(this.interiorBannerEl);

    this.interiorTitleEl = this.interiorBannerEl.querySelector('#pl-int-banner-title') as HTMLSpanElement;
    this.interiorExitBtn = this.interiorBannerEl.querySelector('#pl-btn-exit-interior') as HTMLButtonElement;
    this.interiorExitBtn.addEventListener('click', () => {
      callbacks.onExitInterior();
      this.interiorExitBtn.blur();
    });
  }

  setCapStyle(style: CapStyle): void {
    this.capBtn.textContent = CAP_LABELS[style];
  }

  setPointerLocked(locked: boolean): void {
    this.lockBtn.classList.toggle('active', locked);
    this.lockBtn.textContent = locked ? '🔒 已锁(Esc)' : '🖱 锁视角';
  }

  setFreeCamActive(isFreeOrTour: boolean): void {
    this.freeCamBtn.classList.toggle('active', isFreeOrTour);
  }

  flashTransition(durationMs = 240): void {
    this.fadeEl.classList.add('active');
    window.setTimeout(() => {
      this.fadeEl.classList.remove('active');
    }, durationMs);
  }

  update(state: PlayerState, isFreeOrTour: boolean): void {
    const onFoot = state.controlMode === 'foot';
    this.modeBtn.textContent = onFoot ? '🚶 徒步(F上车)' : '🏎 驾车(F下车)';
    this.modeBtn.classList.toggle('active', !isFreeOrTour);

    if (onFoot) {
      this.povBtn.textContent = state.perspective === 'first' ? '👤 第一人称' : '🎥 第三人称';
    } else {
      this.povBtn.textContent = state.perspective === 'first' ? '🚘 驾驶舱1P' : '🎥 车外3P';
    }
    this.povBtn.classList.toggle('active', state.perspective === 'first' && !isFreeOrTour);

    this.summonBtn.style.display = onFoot && !state.activeInteriorId ? 'inline-flex' : 'none';
    this.capBtn.style.display = onFoot ? 'inline-flex' : 'none';
    this.lockBtn.style.display = onFoot && !isFreeOrTour ? 'inline-flex' : 'none';
    this.setFreeCamActive(isFreeOrTour);

    // Vitals card shown while on foot (and not in fly/tour mode)
    this.vitalsCardEl.classList.toggle('hidden', !onFoot || isFreeOrTour);
    if (onFoot) {
      const info = LOCOMOTION_LABELS[state.locomotion];
      this.stateBadgeEl.textContent = info.label;
      this.stateBadgeEl.className = `vitals-state-badge${info.cls ? ` ${info.cls}` : ''}`;
      this.altLabelEl.textContent = state.activeInteriorId
        ? `室内 H:${state.y.toFixed(1)}m`
        : `高度 ${state.y >= 0 ? '+' : ''}${state.y.toFixed(1)}m`;

      this.staminaFillEl.style.width = `${Math.max(0, Math.min(100, state.stamina)).toFixed(0)}%`;
      const showOxygen = state.inWater || state.oxygen < 99;
      this.oxygenRowEl.style.display = showOxygen ? 'flex' : 'none';
      this.oxygenFillEl.style.width = `${Math.max(0, Math.min(100, state.oxygen)).toFixed(0)}%`;
    }

    // First-person subtle dot
    this.crosshairEl.classList.toggle('hidden', !onFoot || state.perspective !== 'first' || isFreeOrTour);

    // Underwater atmospheric overlay
    this.underwaterEl.classList.toggle('active', onFoot && state.headUnderwater && !isFreeOrTour);

    // Interior banner
    const inInterior = Boolean(state.activeInteriorId);
    this.interiorBannerEl.classList.toggle('hidden', !inInterior);
    if (inInterior && state.activeInteriorName) {
      this.interiorTitleEl.textContent = `🏛 当前室内：${state.activeInteriorName}`;
    }

    // Contextual interaction prompt
    this.updatePrompt(isFreeOrTour ? null : state.nearbyPrompt);
  }

  private updatePrompt(prompt: InteractPrompt | null): void {
    if (!prompt) {
      this.interactPillEl.classList.add('hidden');
      return;
    }
    this.interactPillEl.classList.remove('hidden');
    this.interactKeyEl.textContent = prompt.key;
    this.interactTitleEl.textContent = prompt.label;
    this.interactSubEl.textContent = prompt.sublabel ?? '';
    this.interactSubEl.style.display = prompt.sublabel ? 'block' : 'none';
  }
}
