import type { Snapshot3D } from '../sim/types.ts';

export interface CrosshairUpdateInput {
  aimScreenX: number;
  aimScreenY: number;
  aimOnScreen: boolean;
  currentZoom: number;
  sniperZoom: boolean;
  primaryCooldown: number;
  primaryCooldownMax: number;
  recoil: number;
  visible: boolean;
}

/**
 * Clean high-contrast tactical dual-crosshair + 1st-person/sniper periscope overlay:
 * - White Target Reticle fixed at screen center (mouse aim target)
 * - Green Actual Barrel Aim Ring tracking real turret muzzle projection + reload arc
 * - Crisp periscope mil-dot rangefinder & light optical vignette when zoomed in
 */
export class CrosshairView {
  private readonly root: HTMLDivElement;
  private readonly targetReticle: HTMLDivElement;
  private readonly barrelRingWrap: HTMLDivElement;
  private readonly reloadCircle: SVGCircleElement;
  private readonly barrelDot: SVGCircleElement;
  private readonly periscopeFrame: HTMLDivElement;
  private readonly zoomBadge: HTMLDivElement;

  private readonly ringCircumference = 2 * Math.PI * 15;
  private smoothX = 0;
  private smoothY = 0;
  private hasInitialPos = false;
  private lastVisible = false;

  constructor(container: HTMLElement) {
    this.root = document.createElement('div');
    this.root.className = 'hud-crosshair-layer';

    // 1. Periscope / Sniper Optical Frame (shown when currentZoom > 0.78 or sniperZoom)
    this.periscopeFrame = document.createElement('div');
    this.periscopeFrame.className = 'hud-periscope-frame';
    this.periscopeFrame.innerHTML = `
      <div class="periscope-vignette"></div>
      <svg class="periscope-svg" viewBox="0 0 1000 600" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <!-- Corner optical brackets -->
        <path d="M 110 85 L 110 55 L 155 55" />
        <path d="M 890 85 L 890 55 L 845 55" />
        <path d="M 110 515 L 110 545 L 155 545" />
        <path d="M 890 515 L 890 545 L 845 545" />
        <!-- Horizontal tactical mil-dot stadia line -->
        <line x1="250" y1="300" x2="452" y2="300" />
        <line x1="548" y1="300" x2="750" y2="300" />
        <!-- Mil ticks left -->
        <line x1="300" y1="292" x2="300" y2="308" />
        <line x1="350" y1="295" x2="350" y2="305" />
        <line x1="400" y1="291" x2="400" y2="309" />
        <line x1="430" y1="296" x2="430" y2="304" />
        <!-- Mil ticks right -->
        <line x1="570" y1="296" x2="570" y2="304" />
        <line x1="600" y1="291" x2="600" y2="309" />
        <line x1="650" y1="295" x2="650" y2="305" />
        <line x1="700" y1="292" x2="700" y2="308" />
        <!-- Elevation drop ladder below center -->
        <line x1="500" y1="342" x2="500" y2="470" />
        <line x1="482" y1="365" x2="518" y2="365" />
        <line x1="488" y1="395" x2="512" y2="395" />
        <line x1="484" y1="425" x2="516" y2="425" />
        <line x1="490" y1="455" x2="510" y2="455" />
        <!-- Upper guide line -->
        <line x1="500" y1="150" x2="500" y2="255" />
      </svg>
    `;
    this.zoomBadge = document.createElement('div');
    this.zoomBadge.className = 'periscope-zoom-badge';
    this.zoomBadge.textContent = 'OPTICS 1.0x';
    this.periscopeFrame.appendChild(this.zoomBadge);

    // 2. White Target Reticle (always at screen center)
    this.targetReticle = document.createElement('div');
    this.targetReticle.className = 'hud-target-reticle';
    this.targetReticle.innerHTML = `
      <svg width="44" height="44" viewBox="0 0 44 44" aria-hidden="true">
        <g stroke="#ffffff" stroke-width="1.6" stroke-linecap="round" fill="none">
          <line x1="22" y1="4" x2="22" y2="13" />
          <line x1="22" y1="31" x2="22" y2="40" />
          <line x1="4" y1="22" x2="13" y2="22" />
          <line x1="31" y1="22" x2="40" y2="22" />
        </g>
        <circle cx="22" cy="22" r="1.8" fill="#ffffff" />
      </svg>
    `;

    // 3. Green Actual Barrel Aim Ring (tracks projected turret barrel aim + reload arc)
    this.barrelRingWrap = document.createElement('div');
    this.barrelRingWrap.className = 'hud-barrel-ring';
    this.barrelRingWrap.innerHTML = `
      <svg width="40" height="40" viewBox="0 0 40 40" aria-hidden="true">
        <circle class="barrel-track" cx="20" cy="20" r="15" />
        <circle class="barrel-reload-arc" cx="20" cy="20" r="15" />
        <circle class="barrel-center-dot" cx="20" cy="20" r="2.2" />
      </svg>
    `;

    const reloadEl = this.barrelRingWrap.querySelector<SVGCircleElement>(
      '.barrel-reload-arc',
    );
    const dotEl = this.barrelRingWrap.querySelector<SVGCircleElement>(
      '.barrel-center-dot',
    );
    if (!reloadEl || !dotEl) {
      throw new Error('Failed to initialize CrosshairView SVG elements');
    }
    this.reloadCircle = reloadEl;
    this.barrelDot = dotEl;

    this.reloadCircle.style.strokeDasharray = `${this.ringCircumference.toFixed(2)}`;
    this.reloadCircle.style.strokeDashoffset = '0';

    this.root.appendChild(this.periscopeFrame);
    this.root.appendChild(this.targetReticle);
    this.root.appendChild(this.barrelRingWrap);
    container.appendChild(this.root);
  }

  update(input: CrosshairUpdateInput, dt: number): void {
    if (input.visible !== this.lastVisible) {
      this.lastVisible = input.visible;
      this.root.style.display = input.visible ? 'block' : 'none';
      if (!input.visible) {
        this.hasInitialPos = false;
      }
    }
    if (!input.visible) return;

    // Slight crisp reticle bloom on firing recoil
    const recoilScale = 1 + Math.min(0.28, input.recoil * 0.25);
    this.targetReticle.style.transform = `translate(-50%, -50%) scale(${recoilScale.toFixed(3)})`;

    // Smoothly track projected barrel aim point
    if (!input.aimOnScreen) {
      this.barrelRingWrap.style.opacity = '0';
    } else {
      if (!this.hasInitialPos) {
        this.smoothX = input.aimScreenX;
        this.smoothY = input.aimScreenY;
        this.hasInitialPos = true;
      } else {
        const lerpFactor = 1 - Math.exp(-Math.max(0.001, dt) * 28);
        this.smoothX += (input.aimScreenX - this.smoothX) * lerpFactor;
        this.smoothY += (input.aimScreenY - this.smoothY) * lerpFactor;
      }

      this.barrelRingWrap.style.opacity = '1';
      this.barrelRingWrap.style.transform = `translate3d(${this.smoothX.toFixed(1)}px, ${this.smoothY.toFixed(1)}px, 0) translate(-50%, -50%)`;

      // Primary cannon reload arc progress [0..1]
      const progress =
        input.primaryCooldownMax > 0.001
          ? 1 - Math.max(0, Math.min(1, input.primaryCooldown / input.primaryCooldownMax))
          : 1;
      const offset = this.ringCircumference * (1 - progress);
      this.reloadCircle.style.strokeDashoffset = offset.toFixed(2);

      const ready = progress >= 0.99;
      this.reloadCircle.style.stroke = ready ? '#3ef07a' : '#f7c948';
      this.barrelDot.style.fill = ready ? '#3ef07a' : '#f7c948';
    }

    // Periscope / sniper optical overlay visibility
    const periscopeBlend = input.sniperZoom
      ? 1
      : input.currentZoom > 0.78
        ? Math.min(1, (input.currentZoom - 0.78) / 0.22)
        : 0;

    if (periscopeBlend > 0.01) {
      this.periscopeFrame.style.opacity = periscopeBlend.toFixed(3);
      this.periscopeFrame.style.display = 'block';
      this.zoomBadge.textContent = input.sniperZoom
        ? 'SNIPER 2.5×'
        : 'PERISCOPE 1.0×';
    } else {
      this.periscopeFrame.style.opacity = '0';
      this.periscopeFrame.style.display = 'none';
    }
  }

  updateFromSnapshot(
    snapshot: Snapshot3D,
    aimScreenX: number,
    aimScreenY: number,
    aimOnScreen: boolean,
    currentZoom: number,
    sniperZoom: boolean,
    dt: number,
  ): void {
    this.update(
      {
        aimScreenX,
        aimScreenY,
        aimOnScreen,
        currentZoom,
        sniperZoom,
        primaryCooldown: snapshot.player.primaryCooldown,
        primaryCooldownMax: snapshot.player.primaryCooldownMax,
        recoil: snapshot.player.recoil,
        visible: snapshot.status === 'PLAYING' && snapshot.player.alive,
      },
      dt,
    );
  }

  dispose(): void {
    this.root.remove();
  }
}
