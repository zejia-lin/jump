import { yawToForward, yawToRight } from '../sim/constants.ts';
import type { Event3D, Snapshot3D } from '../sim/types.ts';

interface ActiveDamageArc {
  id: number;
  fromX: number;
  fromZ: number;
  life: number;
  maxLife: number;
  el: HTMLDivElement;
}

/**
 * Directional 3D Threat Indicator:
 * - Screen-edge directional red damage arcs on player TANK_HIT (dynamically rotated relative to cameraYaw)
 * - Pulsing top warning banner + live HQ directional arrow on BASE_UNDER_ATTACK / ENEMY_NEAR_BASE
 */
export class ThreatIndicator {
  private readonly root: HTMLDivElement;
  private readonly arcLayer: HTMLDivElement;
  private readonly hitVignette: HTMLDivElement;
  private readonly baseBanner: HTMLDivElement;
  private readonly baseBannerText: HTMLSpanElement;
  private readonly baseArrow: HTMLSpanElement;

  private readonly activeArcs: ActiveDamageArc[] = [];
  private nextArcId = 1;
  private vignetteAlpha = 0;

  private baseAlertTimer = 0;
  private baseAlertSeverity: 'NEAR' | 'ATTACK' = 'NEAR';
  private baseRemainingLives = 2;
  private visible = false;

  constructor(container: HTMLElement) {
    this.root = document.createElement('div');
    this.root.className = 'hud-threat-layer';

    this.hitVignette = document.createElement('div');
    this.hitVignette.className = 'hud-hit-vignette';

    this.arcLayer = document.createElement('div');
    this.arcLayer.className = 'hud-damage-arc-layer';

    this.baseBanner = document.createElement('div');
    this.baseBanner.className = 'hud-base-alert';
    this.baseBanner.style.display = 'none';

    this.baseArrow = document.createElement('span');
    this.baseArrow.className = 'hud-base-arrow';
    this.baseArrow.innerHTML = `
      <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
        <path d="M9 1.5 L15.5 15 L9 11.8 L2.5 15 Z" fill="currentColor" />
      </svg>
    `;

    this.baseBannerText = document.createElement('span');
    this.baseBannerText.className = 'hud-base-alert-text';

    this.baseBanner.appendChild(this.baseArrow);
    this.baseBanner.appendChild(this.baseBannerText);

    this.root.appendChild(this.hitVignette);
    this.root.appendChild(this.arcLayer);
    this.root.appendChild(this.baseBanner);
    container.appendChild(this.root);
  }

  reset(): void {
    for (const arc of this.activeArcs) {
      arc.el.remove();
    }
    this.activeArcs.length = 0;
    this.vignetteAlpha = 0;
    this.baseAlertTimer = 0;
    this.hitVignette.style.opacity = '0';
    this.baseBanner.style.display = 'none';
  }

  update(
    snapshot: Snapshot3D,
    events: readonly Event3D[],
    cameraYaw: number,
    dt: number,
  ): void {
    const shouldShow = snapshot.status === 'PLAYING';
    if (shouldShow !== this.visible) {
      this.visible = shouldShow;
      this.root.style.display = shouldShow ? 'block' : 'none';
      if (!shouldShow) {
        this.reset();
      }
    }
    if (!shouldShow) return;

    // 1. Ingest threat events
    for (const ev of events) {
      if (ev.type === 'TANK_HIT' && ev.team === 'PLAYER') {
        this.spawnDamageArc(ev.fromX, ev.fromZ);
        this.vignetteAlpha = Math.min(1, this.vignetteAlpha + 0.72);
      } else if (ev.type === 'BASE_UNDER_ATTACK') {
        this.baseAlertSeverity = 'ATTACK';
        this.baseAlertTimer = 3.2;
        this.baseRemainingLives = ev.remainingLives;
      } else if (ev.type === 'ENEMY_NEAR_BASE') {
        if (this.baseAlertSeverity !== 'ATTACK' || this.baseAlertTimer <= 0.2) {
          this.baseAlertSeverity = 'NEAR';
        }
        this.baseAlertTimer = Math.max(this.baseAlertTimer, 2.2);
      }
    }

    const fwd = yawToForward(cameraYaw);
    const right = yawToRight(cameraYaw);
    const px = snapshot.player.x;
    const pz = snapshot.player.z;

    // 2. Update & orient active red damage arcs relative to current cameraYaw
    for (let i = this.activeArcs.length - 1; i >= 0; i--) {
      const arc = this.activeArcs[i];
      arc.life -= dt;
      if (arc.life <= 0) {
        arc.el.remove();
        this.activeArcs.splice(i, 1);
        continue;
      }

      const dx = arc.fromX - px;
      const dz = arc.fromZ - pz;
      const fDot = dx * fwd.x + dz * fwd.z;
      const rDot = dx * right.x + dz * right.z;
      const deg = (Math.atan2(rDot, fDot) * 180) / Math.PI;
      const alpha = Math.pow(arc.life / arc.maxLife, 0.75);

      arc.el.style.transform = `translate(-50%, -50%) rotate(${deg.toFixed(1)}deg)`;
      arc.el.style.opacity = alpha.toFixed(3);
    }

    // 3. Brief red edge flash on player damage
    if (this.vignetteAlpha > 0.005) {
      this.vignetteAlpha = Math.max(0, this.vignetteAlpha - dt * 2.2);
      this.hitVignette.style.opacity = (this.vignetteAlpha * 0.55).toFixed(3);
    } else if (this.hitVignette.style.opacity !== '0') {
      this.hitVignette.style.opacity = '0';
    }

    // 4. Base warning banner + live directional arrow pointing toward Base HQ
    if (this.baseAlertTimer > 0 && snapshot.base.alive) {
      this.baseAlertTimer = Math.max(0, this.baseAlertTimer - dt);
      this.baseBanner.style.display = 'flex';
      const isAttack = this.baseAlertSeverity === 'ATTACK';
      this.baseBanner.classList.toggle('is-critical', isAttack);
      this.baseBannerText.textContent = isAttack
        ? `警报：金鹰基地遇袭！(耐久 ${this.baseRemainingLives}/${snapshot.base.maxLives})`
        : '警戒：敌军逼近金鹰基地！';

      const bdx = snapshot.base.x - px;
      const bdz = snapshot.base.z - pz;
      const bfDot = bdx * fwd.x + bdz * fwd.z;
      const brDot = bdx * right.x + bdz * right.z;
      const baseDeg = (Math.atan2(brDot, bfDot) * 180) / Math.PI;
      this.baseArrow.style.transform = `rotate(${baseDeg.toFixed(1)}deg)`;
    } else {
      this.baseBanner.style.display = 'none';
    }
  }

  private spawnDamageArc(fromX: number, fromZ: number): void {
    // Cap simultaneous arcs so UI stays crisp
    if (this.activeArcs.length >= 6) {
      const oldest = this.activeArcs.shift();
      oldest?.el.remove();
    }

    const el = document.createElement('div');
    el.className = 'hud-damage-arc';
    el.innerHTML = `
      <svg width="290" height="290" viewBox="0 0 290 290" aria-hidden="true">
        <defs>
          <linearGradient id="dmg-arc-${this.nextArcId}" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stop-color="#ff2e2e" stop-opacity="0.95" />
            <stop offset="100%" stop-color="#ff2e2e" stop-opacity="0" />
          </linearGradient>
        </defs>
        <path
          d="M 88 26 A 132 132 0 0 1 202 26 L 190 48 A 108 108 0 0 0 100 48 Z"
          fill="url(#dmg-arc-${this.nextArcId})"
        />
      </svg>
    `;
    this.arcLayer.appendChild(el);
    this.activeArcs.push({
      id: this.nextArcId++,
      fromX,
      fromZ,
      life: 1.15,
      maxLife: 1.15,
      el,
    });
  }

  dispose(): void {
    this.reset();
    this.root.remove();
  }
}
