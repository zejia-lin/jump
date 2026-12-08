import type { GameEngine } from './engine';

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  text?: string
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function safeCapture(target: HTMLElement, pointerId: number): void {
  try {
    target.setPointerCapture(pointerId);
  } catch {
    // Synthetic or already-ended pointers may not support capture
  }
}

function safeRelease(target: HTMLElement, pointerId: number): void {
  try {
    if (target.hasPointerCapture(pointerId)) {
      target.releasePointerCapture(pointerId);
    }
  } catch {
    // Ignore if already released
  }
}

export class TouchControls {
  private readonly engine: GameEngine;
  private readonly overlay: HTMLDivElement;

  // Left-hand directional pad (slide-to-switch)
  private readonly leftPad: HTMLDivElement;
  private readonly leftBtn: HTMLDivElement;
  private readonly rightBtn: HTMLDivElement;

  // Right-hand action cluster
  private readonly attackBtn: HTMLButtonElement;
  private readonly jumpBtn: HTMLButtonElement;
  private readonly skillBtn: HTMLButtonElement;
  private readonly skillCdOverlay: HTMLDivElement;
  private readonly skillCdText: HTMLSpanElement;
  private readonly swapBtn: HTMLButtonElement;
  private readonly swapBadge: HTMLSpanElement;
  private readonly pickupBtn: HTMLButtonElement;

  // Top-right subtle mobile pause button
  private readonly pauseBtn: HTMLButtonElement;

  // Device detection & visibility state
  private readonly coarseQuery: MediaQueryList | null;
  private isTouchDevice: boolean;
  private forceShow = false;
  private isVisible = false;

  // Independent multi-touch pointer tracking
  private leftPointerId: number | null = null;
  private leftActiveDir: -1 | 0 | 1 = 0;
  private firePointerId: number | null = null;
  private jumpPointerId: number | null = null;
  private skillPointerId: number | null = null;
  private swapPointerId: number | null = null;
  private pickupPointerId: number | null = null;

  private syncTimerId: number | null = null;

  constructor(engine: GameEngine) {
    this.engine = engine;
    this.coarseQuery =
      typeof window.matchMedia === 'function'
        ? window.matchMedia('(pointer: coarse)')
        : null;
    this.isTouchDevice = this.detectTouchDevice();

    const root = document.querySelector<HTMLElement>('#app') ?? document.body;

    // Root full-screen overlay (pointer-events: none; interactive zones re-enable)
    this.overlay = el('div', 'touch-controls is-hidden');
    this.overlay.setAttribute('aria-label', '移动端多点触控按键');
    this.overlay.addEventListener('contextmenu', this.preventDefault);

    // 1. Subtle Top-Right Pause Button (safely above radar)
    this.pauseBtn = el('button', 'touch-pause-btn');
    this.pauseBtn.type = 'button';
    this.pauseBtn.setAttribute('aria-label', '暂停游戏');
    const pauseIcon = el('span', 'touch-pause-icon', '⏸');
    const pauseLabel = el('span', 'touch-pause-label', '暂停');
    this.pauseBtn.append(pauseIcon, pauseLabel);
    this.pauseBtn.addEventListener('contextmenu', this.preventDefault);
    this.pauseBtn.addEventListener('pointerdown', this.handlePauseDown);

    // 2. Left Hand Zone: Shared slide-to-switch directional pad
    const leftZone = el('div', 'touch-left-zone');
    this.leftPad = el('div', 'touch-left-pad');
    this.leftPad.setAttribute('role', 'group');
    this.leftPad.setAttribute('aria-label', '星球轨道移动方向');

    this.leftBtn = el('div', 'touch-dir-btn touch-dir-left');
    this.leftBtn.dataset.dir = '-1';
    this.leftBtn.append(
      el('span', 'touch-dir-icon', '↺'),
      el('span', 'touch-dir-label', '逆时针')
    );

    const divider = el('div', 'touch-dir-divider');

    this.rightBtn = el('div', 'touch-dir-btn touch-dir-right');
    this.rightBtn.dataset.dir = '1';
    this.rightBtn.append(
      el('span', 'touch-dir-icon', '↻'),
      el('span', 'touch-dir-label', '顺时针')
    );

    this.leftPad.append(this.leftBtn, divider, this.rightBtn);
    this.leftPad.addEventListener('contextmenu', this.preventDefault);
    this.leftPad.addEventListener('pointerdown', this.handleLeftDown);
    this.leftPad.addEventListener('pointermove', this.handleLeftMove);
    this.leftPad.addEventListener('pointerup', this.handleLeftUp);
    this.leftPad.addEventListener('pointercancel', this.handleLeftUp);
    this.leftPad.addEventListener('lostpointercapture', this.handleLeftUp);
    leftZone.appendChild(this.leftPad);

    // 3. Right Hand Zone: Ergonomic multi-touch combat cluster
    const rightZone = el('div', 'touch-right-zone');
    const cluster = el('div', 'touch-right-cluster');

    // Contextual Pickup Pill (only visible when near a dropped weapon)
    this.pickupBtn = el('button', 'touch-btn touch-pickup-btn is-hidden');
    this.pickupBtn.type = 'button';
    this.pickupBtn.setAttribute('aria-label', '拾取武器');
    this.pickupBtn.append(
      el('span', 'touch-pickup-key', 'E'),
      el('span', 'touch-pickup-text', '拾取')
    );
    this.bindOneShotButton(
      this.pickupBtn,
      () => this.pickupPointerId,
      (id) => {
        this.pickupPointerId = id;
      },
      () => {
        this.engine.triggerTouchPickup();
      }
    );

    // Tactical Skill Button (60x60) with live CD sweep & countdown
    this.skillBtn = el('button', 'touch-btn touch-skill-btn is-ready');
    this.skillBtn.type = 'button';
    this.skillBtn.setAttribute('aria-label', '战术技能');
    this.skillBtn.append(
      el('span', 'touch-btn-icon', '✦'),
      el('span', 'touch-btn-label', '技能')
    );
    this.skillCdOverlay = el('div', 'touch-skill-cd-overlay');
    this.skillCdText = el('span', 'touch-skill-cd-text', '');
    this.skillBtn.append(this.skillCdOverlay, this.skillCdText);
    this.bindOneShotButton(
      this.skillBtn,
      () => this.skillPointerId,
      (id) => {
        this.skillPointerId = id;
      },
      () => {
        this.engine.triggerTouchSkill();
      }
    );

    // Weapon Swap Button (56x56) with active slot badge
    this.swapBtn = el('button', 'touch-btn touch-swap-btn');
    this.swapBtn.type = 'button';
    this.swapBtn.setAttribute('aria-label', '切换武器');
    this.swapBadge = el('span', 'touch-swap-badge', '1/1');
    this.swapBtn.append(
      el('span', 'touch-btn-icon', '⇄'),
      el('span', 'touch-btn-label', '切武'),
      this.swapBadge
    );
    this.bindOneShotButton(
      this.swapBtn,
      () => this.swapPointerId,
      (id) => {
        this.swapPointerId = id;
      },
      () => {
        this.engine.triggerTouchSwap();
      }
    );

    // Jump Button (72x72) — hold for variable height
    this.jumpBtn = el('button', 'touch-btn touch-jump-btn');
    this.jumpBtn.type = 'button';
    this.jumpBtn.setAttribute('aria-label', '跳跃');
    this.jumpBtn.append(
      el('span', 'touch-btn-icon', '▲'),
      el('span', 'touch-btn-label', '跳')
    );
    this.bindHoldButton(
      this.jumpBtn,
      () => this.jumpPointerId,
      (id) => {
        this.jumpPointerId = id;
      },
      (down) => {
        this.engine.setTouchJump(down);
      }
    );

    // Primary Attack Button (76x76) — hold for continuous fire
    this.attackBtn = el('button', 'touch-btn touch-attack-btn');
    this.attackBtn.type = 'button';
    this.attackBtn.setAttribute('aria-label', '攻击');
    this.attackBtn.append(
      el('span', 'touch-btn-icon', '⚔'),
      el('span', 'touch-btn-label', '攻击')
    );
    this.bindHoldButton(
      this.attackBtn,
      () => this.firePointerId,
      (id) => {
        this.firePointerId = id;
      },
      (down) => {
        this.engine.setTouchFire(down);
      }
    );

    cluster.append(
      this.pickupBtn,
      this.skillBtn,
      this.swapBtn,
      this.jumpBtn,
      this.attackBtn
    );
    rightZone.appendChild(cluster);

    this.overlay.append(this.pauseBtn, leftZone, rightZone);
    root.appendChild(this.overlay);

    // Global safety listeners to prevent stuck thumbs on app switch / blur
    window.addEventListener('blur', this.handleWindowBlur);
    document.addEventListener('visibilitychange', this.handleVisibilityChange);
    if (this.coarseQuery && typeof this.coarseQuery.addEventListener === 'function') {
      this.coarseQuery.addEventListener('change', this.handlePointerMediaChange);
    }

    // Lightweight 120ms HUD sync loop
    this.syncUi();
    this.syncTimerId = window.setInterval(this.syncUi, 120);
  }

  public setForceShow(force: boolean): void {
    this.forceShow = force;
    this.syncUi();
  }

  public isForceShow(): boolean {
    return this.forceShow;
  }

  public destroy(): void {
    if (this.syncTimerId !== null) {
      window.clearInterval(this.syncTimerId);
      this.syncTimerId = null;
    }
    window.removeEventListener('blur', this.handleWindowBlur);
    document.removeEventListener('visibilitychange', this.handleVisibilityChange);
    if (this.coarseQuery && typeof this.coarseQuery.removeEventListener === 'function') {
      this.coarseQuery.removeEventListener('change', this.handlePointerMediaChange);
    }
    this.releaseAllInputs();
    this.engine.setTouchControlsActive(false);
    document.body.classList.remove('has-touch-controls');
    this.overlay.remove();
  }

  private detectTouchDevice(): boolean {
    const coarse = this.coarseQuery ? this.coarseQuery.matches : false;
    const maxTouch =
      typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0;
    return coarse || maxTouch;
  }

  private readonly preventDefault = (e: Event): void => {
    e.preventDefault();
  };

  private readonly handlePointerMediaChange = (): void => {
    this.isTouchDevice = this.detectTouchDevice();
    this.syncUi();
  };

  private readonly handleWindowBlur = (): void => {
    this.releaseAllInputs();
  };

  private readonly handleVisibilityChange = (): void => {
    if (document.hidden) {
      this.releaseAllInputs();
    }
  };

  private readonly handlePauseDown = (e: PointerEvent): void => {
    e.preventDefault();
    e.stopPropagation();
    this.releaseAllInputs();
    this.engine.triggerTouchPause();
    this.syncUi();
  };

  // ==========================================================================
  // Left Pad: Slide-to-Switch Orbit Movement
  // ==========================================================================

  private computeLeftPadDir(clientX: number): -1 | 1 {
    const rect = this.leftPad.getBoundingClientRect();
    const midX = rect.left + rect.width * 0.5;
    return clientX < midX ? -1 : 1;
  }

  private setLeftDir(dir: -1 | 0 | 1): void {
    if (this.leftActiveDir === dir) return;
    this.leftActiveDir = dir;
    this.leftBtn.classList.toggle('is-active', dir === -1);
    this.rightBtn.classList.toggle('is-active', dir === 1);
    this.leftPad.classList.toggle('is-active', dir !== 0);
    this.engine.setTouchMoveDir(dir);
  }

  private readonly handleLeftDown = (e: PointerEvent): void => {
    e.preventDefault();
    e.stopPropagation();
    if (this.leftPointerId !== null && this.leftPointerId !== e.pointerId) {
      return;
    }
    this.leftPointerId = e.pointerId;
    safeCapture(this.leftPad, e.pointerId);
    this.setLeftDir(this.computeLeftPadDir(e.clientX));
  };

  private readonly handleLeftMove = (e: PointerEvent): void => {
    if (this.leftPointerId !== e.pointerId) return;
    e.preventDefault();
    e.stopPropagation();
    this.setLeftDir(this.computeLeftPadDir(e.clientX));
  };

  private readonly handleLeftUp = (e: PointerEvent): void => {
    if (this.leftPointerId !== e.pointerId) return;
    e.preventDefault();
    e.stopPropagation();
    safeRelease(this.leftPad, e.pointerId);
    this.leftPointerId = null;
    this.setLeftDir(0);
  };

  // ==========================================================================
  // Right Cluster: Independent Multi-Touch Button Helpers
  // ==========================================================================

  private bindHoldButton(
    btn: HTMLButtonElement,
    getId: () => number | null,
    setId: (id: number | null) => void,
    onState: (down: boolean) => void
  ): void {
    btn.addEventListener('contextmenu', this.preventDefault);

    btn.addEventListener('pointerdown', (e: PointerEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (getId() !== null && getId() !== e.pointerId) return;
      setId(e.pointerId);
      safeCapture(btn, e.pointerId);
      btn.classList.add('is-active');
      onState(true);
    });

    const release = (e: PointerEvent): void => {
      if (getId() !== e.pointerId) return;
      e.preventDefault();
      e.stopPropagation();
      safeRelease(btn, e.pointerId);
      setId(null);
      btn.classList.remove('is-active');
      onState(false);
    };

    btn.addEventListener('pointerup', release);
    btn.addEventListener('pointercancel', release);
    btn.addEventListener('lostpointercapture', release);
  }

  private bindOneShotButton(
    btn: HTMLButtonElement,
    getId: () => number | null,
    setId: (id: number | null) => void,
    onTrigger: () => void
  ): void {
    btn.addEventListener('contextmenu', this.preventDefault);

    btn.addEventListener('pointerdown', (e: PointerEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (getId() !== null && getId() !== e.pointerId) return;
      setId(e.pointerId);
      safeCapture(btn, e.pointerId);
      btn.classList.add('is-active');
      onTrigger();
    });

    const release = (e: PointerEvent): void => {
      if (getId() !== e.pointerId) return;
      e.preventDefault();
      e.stopPropagation();
      safeRelease(btn, e.pointerId);
      setId(null);
      btn.classList.remove('is-active');
    };

    btn.addEventListener('pointerup', release);
    btn.addEventListener('pointercancel', release);
    btn.addEventListener('lostpointercapture', release);
  }

  private releaseAllInputs(): void {
    if (this.leftPointerId !== null) {
      safeRelease(this.leftPad, this.leftPointerId);
      this.leftPointerId = null;
    }
    this.setLeftDir(0);

    if (this.firePointerId !== null) {
      safeRelease(this.attackBtn, this.firePointerId);
      this.firePointerId = null;
    }
    this.attackBtn.classList.remove('is-active');
    this.engine.setTouchFire(false);

    if (this.jumpPointerId !== null) {
      safeRelease(this.jumpBtn, this.jumpPointerId);
      this.jumpPointerId = null;
    }
    this.jumpBtn.classList.remove('is-active');
    this.engine.setTouchJump(false);

    if (this.skillPointerId !== null) {
      safeRelease(this.skillBtn, this.skillPointerId);
      this.skillPointerId = null;
    }
    this.skillBtn.classList.remove('is-active');

    if (this.swapPointerId !== null) {
      safeRelease(this.swapBtn, this.swapPointerId);
      this.swapPointerId = null;
    }
    this.swapBtn.classList.remove('is-active');

    if (this.pickupPointerId !== null) {
      safeRelease(this.pickupBtn, this.pickupPointerId);
      this.pickupPointerId = null;
    }
    this.pickupBtn.classList.remove('is-active');
  }

  // ==========================================================================
  // Lightweight 120ms HUD Synchronization
  // ==========================================================================

  private readonly syncUi = (): void => {
    const state = this.engine.getTouchHudState();
    const shouldShow = (this.isTouchDevice || this.forceShow) && state.inPlaying;

    if (shouldShow !== this.isVisible) {
      this.isVisible = shouldShow;
      this.overlay.classList.toggle('is-hidden', !shouldShow);
      this.overlay.classList.toggle('is-visible', shouldShow);
      document.body.classList.toggle('has-touch-controls', shouldShow);
      if (!shouldShow) {
        this.releaseAllInputs();
      }
      this.engine.setTouchControlsActive(shouldShow);
    }

    if (!shouldShow) return;

    // 1. Tactical Skill Cooldown & Character Accent Glow
    this.skillBtn.style.setProperty('--skill-accent', state.accentColor);
    const onCooldown = state.tacticalCd > 0.05;
    this.skillBtn.classList.toggle('is-cooldown', onCooldown);
    this.skillBtn.classList.toggle('is-ready', !onCooldown);
    if (onCooldown) {
      const maxCd = Math.max(0.1, state.tacticalMaxCd);
      const ratio = Math.max(0, Math.min(1, state.tacticalCd / maxCd));
      this.skillCdOverlay.style.height = `${Math.round(ratio * 100)}%`;
      this.skillCdText.textContent = `${state.tacticalCd.toFixed(1)}s`;
    } else {
      this.skillCdOverlay.style.height = '0%';
      this.skillCdText.textContent = '';
    }

    // 2. Active Weapon Slot Badge
    const totalSlots = state.hasTwoWeapons ? 2 : 1;
    const slotNum = Math.min(totalSlots, Math.max(1, state.activeWeaponIdx + 1));
    const slotText = `${slotNum}/${totalSlots}`;
    if (this.swapBadge.textContent !== slotText) {
      this.swapBadge.textContent = slotText;
    }
    this.swapBtn.classList.toggle('is-single', !state.hasTwoWeapons);

    // 3. Contextual Nearby Weapon Pickup Pill
    this.pickupBtn.classList.toggle('is-hidden', !state.hasNearbyWeapon);
    if (!state.hasNearbyWeapon && this.pickupPointerId !== null) {
      safeRelease(this.pickupBtn, this.pickupPointerId);
      this.pickupPointerId = null;
      this.pickupBtn.classList.remove('is-active');
    }
  };
}
