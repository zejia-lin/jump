import type {
  EquipmentType,
  PlayerId,
  SecondaryWeaponType,
} from '../core/types.ts';

const STROKE = 'rgba(20, 30, 39, 0.72)';

export function playerTankSvg(playerId: PlayerId): string {
  const accent = playerId === 1 ? '#f59e0b' : '#10b981';
  const accentBright = playerId === 1 ? '#fde047' : '#6ee7b7';
  const hull = '#f8fafc';
  const hullShade = '#e2e8f0';
  const tread = '#334155';
  return `<svg viewBox="0 0 28 28" class="t2004-svg-icon t2004-svg-tank" aria-hidden="true">
    <rect x="2.5" y="6" width="5" height="17" rx="1.5" fill="${tread}" stroke="${STROKE}" stroke-width="1.4"/>
    <rect x="20.5" y="6" width="5" height="17" rx="1.5" fill="${tread}" stroke="${STROKE}" stroke-width="1.4"/>
    <path d="M6.5 7.5 L14 5.5 L21.5 7.5 L22 22.5 L6 22.5 Z" fill="${hull}" stroke="${STROKE}" stroke-width="1.4" stroke-linejoin="round"/>
    <rect x="6.8" y="9" width="2.4" height="12" fill="${accent}"/>
    <rect x="18.8" y="9" width="2.4" height="12" fill="${accent}"/>
    <rect x="12.2" y="1.2" width="3.6" height="11" rx="1" fill="${accentBright}" stroke="${STROKE}" stroke-width="1.3"/>
    <polygon points="14,8.5 19.2,12.8 17.6,19.2 10.4,19.2 8.8,12.8" fill="${hullShade}" stroke="${STROKE}" stroke-width="1.3" stroke-linejoin="round"/>
    <polygon points="14,10.2 17.4,13.2 16.3,17.8 11.7,17.8 10.6,13.2" fill="${accent}"/>
  </svg>`;
}

/** Authentic Tank 2004 side-view translucent mini tank silhouette for top-left/top-right lives row. */
export function miniLifeTankSvg(playerId: PlayerId): string {
  const body = playerId === 1 ? '#e2e8f0' : '#a7f3d0';
  const accent = playerId === 1 ? '#fbbf24' : '#34d399';
  return `<svg viewBox="0 0 24 16" class="t2004-svg-life-tank" aria-hidden="true">
    <rect x="13" y="3.2" width="9.5" height="2.4" rx="0.8" fill="${accent}" stroke="${STROKE}" stroke-width="1"/>
    <path d="M6.5 2.5 L14.5 2.5 L16 6.8 L5 6.8 Z" fill="${body}" stroke="${STROKE}" stroke-width="1.1" stroke-linejoin="round"/>
    <path d="M2.2 6.8 L20.8 6.8 L22 10.5 L1.4 10.5 Z" fill="${accent}" stroke="${STROKE}" stroke-width="1.1" stroke-linejoin="round"/>
    <rect x="2.2" y="10.2" width="19.2" height="4.2" rx="2.1" fill="#334155" stroke="${STROKE}" stroke-width="1.1"/>
    <circle cx="5.2" cy="12.3" r="1.1" fill="#cbd5e1"/>
    <circle cx="9.6" cy="12.3" r="1.1" fill="#cbd5e1"/>
    <circle cx="14.0" cy="12.3" r="1.1" fill="#cbd5e1"/>
    <circle cx="18.4" cy="12.3" r="1.1" fill="#cbd5e1"/>
  </svg>`;
}

/** Authentic Tank 2004 hollow translucent heart armor emblem (bottom-left/right row 1). */
export function armorHeartSvg(invuln = false): string {
  const strokeCol = invuln ? '#fde047' : '#e2e8f0';
  return `<svg viewBox="0 0 24 24" class="t2004-svg-heart ${invuln ? 'is-invuln' : ''}" aria-hidden="true">
    <path d="M12 20.5 C12 20.5 3.2 14.5 3.2 8.6 C3.2 5.4 5.6 3.4 8.3 3.4 C10.1 3.4 11.4 4.4 12 5.6 C12.6 4.4 13.9 3.4 15.7 3.4 C18.4 3.4 20.8 5.4 20.8 8.6 C20.8 14.5 12 20.5 12 20.5 Z" fill="rgba(255,255,255,0.12)" stroke="${STROKE}" stroke-width="3.2" stroke-linejoin="round"/>
    <path d="M12 20.5 C12 20.5 3.2 14.5 3.2 8.6 C3.2 5.4 5.6 3.4 8.3 3.4 C10.1 3.4 11.4 4.4 12 5.6 C12.6 4.4 13.9 3.4 15.7 3.4 C18.4 3.4 20.8 5.4 20.8 8.6 C20.8 14.5 12 20.5 12 20.5 Z" fill="none" stroke="${strokeCol}" stroke-width="1.9" stroke-linejoin="round"/>
  </svg>`;
}

/** Authentic Tank 2004 slim vertical golden armor bar (`||` style), supporting full / half / empty. */
export type ShieldPipState = 'full' | 'half' | 'empty';

export function armorBarSvg(state: ShieldPipState, invuln = false): string {
  if (state === 'empty') {
    return `<svg viewBox="0 0 10 20" class="t2004-svg-armor-bar is-empty" aria-hidden="true">
      <rect x="1.8" y="1.5" width="6.4" height="17" rx="2.2" fill="rgba(255,255,255,0.12)" stroke="rgba(20,30,39,0.45)" stroke-width="1.2"/>
    </svg>`;
  }
  const fillTop = invuln ? '#fef9c3' : '#fde047';
  const fillBot = invuln ? '#facc15' : '#ca8a04';
  if (state === 'half') {
    return `<svg viewBox="0 0 10 20" class="t2004-svg-armor-bar is-half" aria-hidden="true">
      <rect x="1.8" y="1.5" width="6.4" height="17" rx="2.2" fill="rgba(255,255,255,0.12)" stroke="${STROKE}" stroke-width="1.3"/>
      <rect x="2.2" y="10" width="5.6" height="8" rx="1.6" fill="${fillTop}"/>
      <rect x="2.2" y="14" width="5.6" height="4" rx="1.2" fill="${fillBot}"/>
    </svg>`;
  }
  return `<svg viewBox="0 0 10 20" class="t2004-svg-armor-bar is-full" aria-hidden="true">
    <rect x="1.8" y="1.5" width="6.4" height="17" rx="2.2" fill="${fillTop}" stroke="${STROKE}" stroke-width="1.3"/>
    <rect x="2.4" y="10" width="5.2" height="7.8" rx="1.4" fill="${fillBot}" opacity="0.68"/>
    <rect x="2.7" y="2.6" width="1.8" height="14.5" rx="0.8" fill="rgba(255,255,255,0.62)"/>
  </svg>`;
}

/** Authentic Tank 2004 `>>>` speed chevrons (bottom-left/right row 2). */
export function speedChevronsSvg(): string {
  return `<svg viewBox="0 0 26 18" class="t2004-svg-chevrons" aria-hidden="true">
    <path d="M2 2.5 L6.2 2.5 L10.2 9 L6.2 15.5 L2 15.5 L6 9 Z" fill="#e2e8f0" stroke="${STROKE}" stroke-width="1.1" stroke-linejoin="round"/>
    <path d="M9.5 2.5 L13.7 2.5 L17.7 9 L13.7 15.5 L9.5 15.5 L13.5 9 Z" fill="#f1f5f9" stroke="${STROKE}" stroke-width="1.1" stroke-linejoin="round"/>
    <path d="M17 2.5 L21.2 2.5 L25.2 9 L21.2 15.5 L17 15.5 L21 9 Z" fill="#ffffff" stroke="${STROKE}" stroke-width="1.1" stroke-linejoin="round"/>
  </svg>`;
}

/** Authentic Tank 2004 triple-shell firepower emblem (bottom-left/right row 2). */
export function firepowerShellsSvg(): string {
  return `<svg viewBox="0 0 24 20" class="t2004-svg-shells" aria-hidden="true">
    <path d="M4.5 18 L4.5 8 Q4.5 3.5 6.3 3.5 Q8.1 3.5 8.1 8 L8.1 18 Z" fill="#fde047" stroke="${STROKE}" stroke-width="1.2"/>
    <path d="M10.2 18 L10.2 7 Q10.2 2.2 12 2.2 Q13.8 2.2 13.8 7 L13.8 18 Z" fill="#facc15" stroke="${STROKE}" stroke-width="1.2"/>
    <path d="M15.9 18 L15.9 8 Q15.9 3.5 17.7 3.5 Q19.5 3.5 19.5 8 L19.5 18 Z" fill="#fde047" stroke="${STROKE}" stroke-width="1.2"/>
  </svg>`;
}

/** Authentic Tank 2004 stepped green->yellow->red ascending ramp meter (Lv0..Lv3). */
export function levelRampSvg(level: number): string {
  const lvl = Math.max(0, Math.min(3, Math.floor(level)));
  const bars = [
    { x: 2, y: 12, w: 6.5, h: 6, fill: '#22c55e', active: lvl >= 1 },
    { x: 10, y: 7.5, w: 6.5, h: 10.5, fill: '#eab308', active: lvl >= 2 },
    { x: 18, y: 2.5, w: 6.5, h: 15.5, fill: '#ef4444', active: lvl >= 3 },
  ];
  const rects = bars
    .map((b) =>
      b.active
        ? `<rect x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" rx="1.2" fill="${b.fill}" stroke="${STROKE}" stroke-width="1.1"/>`
        : `<rect x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" rx="1.2" fill="rgba(255,255,255,0.16)" stroke="rgba(20,30,39,0.42)" stroke-width="1"/>`,
    )
    .join('');
  return `<svg viewBox="0 0 27 20" class="t2004-svg-ramp" aria-hidden="true">${rects}</svg>`;
}

export function enemyTankSvg(): string {
  return `<svg viewBox="0 0 28 28" class="t2004-svg-icon t2004-svg-enemy" aria-hidden="true">
    <rect x="3" y="5" width="5" height="17" rx="1.5" fill="#475569" stroke="${STROKE}" stroke-width="1.4"/>
    <rect x="20" y="5" width="5" height="17" rx="1.5" fill="#475569" stroke="${STROKE}" stroke-width="1.4"/>
    <rect x="7" y="6" width="14" height="15" rx="2" fill="#ef4444" stroke="${STROKE}" stroke-width="1.4"/>
    <rect x="12.3" y="15" width="3.4" height="11" rx="1" fill="#fca5a5" stroke="${STROKE}" stroke-width="1.3"/>
    <rect x="9.5" y="9" width="9" height="8" rx="1.5" fill="#fca5a5" stroke="${STROKE}" stroke-width="1.3"/>
  </svg>`;
}

export function stageFlagSvg(): string {
  return `<svg viewBox="0 0 26 26" class="t2004-svg-icon t2004-svg-flag" aria-hidden="true">
    <path d="M6 3 L6 23" stroke="${STROKE}" stroke-width="3.2" stroke-linecap="round"/>
    <path d="M6 3 L6 23" stroke="#f8fafc" stroke-width="1.6" stroke-linecap="round"/>
    <path d="M7 4 L22 7.5 L18.5 11.5 L22 15.5 L7 15.5 Z" fill="#f59e0b" stroke="${STROKE}" stroke-width="1.4" stroke-linejoin="round"/>
    <path d="M9 6.8 L17.5 8.5 L15.2 11.2 L9 11.2 Z" fill="#fef08a"/>
  </svg>`;
}

export function eagleSvg(state: 'secure' | 'fortified' | 'destroyed'): string {
  if (state === 'destroyed') {
    return `<svg viewBox="0 0 32 32" class="t2004-svg-icon t2004-svg-eagle is-destroyed" aria-hidden="true">
      <path d="M16 5 L19 10 L28 9 L24 16 L26 21 L19 20 L16 26 L13 20 L6 21 L8 16 L4 9 L13 10 Z" fill="#64748b" stroke="${STROKE}" stroke-width="1.4" stroke-linejoin="round"/>
      <path d="M7 7 L25 25 M25 7 L7 25" stroke="${STROKE}" stroke-width="4" stroke-linecap="round"/>
      <path d="M7 7 L25 25 M25 7 L7 25" stroke="#ef4444" stroke-width="2.2" stroke-linecap="round"/>
    </svg>`;
  }

  const shieldHalo =
    state === 'fortified'
      ? `<polygon points="16,2 28,7 26,21 16,30 6,21 4,7" fill="rgba(56,189,248,0.28)" stroke="#38bdf8" stroke-width="1.9" stroke-linejoin="round"/>`
      : '';

  return `<svg viewBox="0 0 32 32" class="t2004-svg-icon t2004-svg-eagle is-${state}" aria-hidden="true">
    ${shieldHalo}
    <path d="M16 5 L19 10 L28 9 L24 16 L26 21 L19 20 L16 26 L13 20 L6 21 L8 16 L4 9 L13 10 Z" fill="#fbbf24" stroke="${STROKE}" stroke-width="1.5" stroke-linejoin="round"/>
    <polygon points="16,9 19,14 16,21 13,14" fill="#fef3c7" stroke="${STROKE}" stroke-width="1.1" stroke-linejoin="round"/>
  </svg>`;
}

export function shieldPipSvg(state: ShieldPipState, invuln = false): string {
  return armorBarSvg(state, invuln);
}

export function spiderWebSvg(): string {
  return `<svg viewBox="0 0 26 26" class="t2004-svg-icon t2004-svg-buff" aria-hidden="true">
    <g stroke="${STROKE}" stroke-width="2.4" stroke-linecap="round" fill="none">
      <path d="M13 3 L13 23 M3 13 L23 13 M5.8 5.8 L20.2 20.2 M20.2 5.8 L5.8 20.2"/>
      <polygon points="13,5.5 18.3,7.7 20.5,13 18.3,18.3 13,20.5 7.7,18.3 5.5,13 7.7,7.7"/>
      <polygon points="13,9.2 15.7,10.3 16.8,13 15.7,15.7 13,16.8 10.3,15.7 9.2,13 10.3,10.3"/>
    </g>
    <g stroke="#f8fafc" stroke-width="1.25" stroke-linecap="round" fill="none">
      <path d="M13 3 L13 23 M3 13 L23 13 M5.8 5.8 L20.2 20.2 M20.2 5.8 L5.8 20.2"/>
      <polygon points="13,5.5 18.3,7.7 20.5,13 18.3,18.3 13,20.5 7.7,18.3 5.5,13 7.7,7.7"/>
      <polygon points="13,9.2 15.7,10.3 16.8,13 15.7,15.7 13,16.8 10.3,15.7 9.2,13 10.3,10.3"/>
    </g>
  </svg>`;
}

export function mineRadarSvg(): string {
  return `<svg viewBox="0 0 26 26" class="t2004-svg-icon t2004-svg-buff" aria-hidden="true">
    <circle cx="13" cy="13" r="9.8" fill="rgba(16, 185, 129, 0.22)" stroke="${STROKE}" stroke-width="1.5"/>
    <circle cx="13" cy="13" r="9.4" fill="none" stroke="#34d399" stroke-width="1.3"/>
    <circle cx="13" cy="13" r="5.2" fill="none" stroke="#6ee7b7" stroke-width="1.05" stroke-dasharray="2.4 2"/>
    <path d="M13 13 L13 4.2 A8.8 8.8 0 0 1 20.6 8.6 Z" fill="rgba(52, 211, 153, 0.5)"/>
    <line x1="13" y1="13" x2="20.4" y2="8.8" stroke="#ecfdf5" stroke-width="1.4" stroke-linecap="round"/>
    <circle cx="16.5" cy="9.2" r="1.8" fill="#ef4444"/>
  </svg>`;
}

export function cannonStarSvg(): string {
  return firepowerShellsSvg();
}

export function speedBoltSvg(): string {
  return speedChevronsSvg();
}

export function secondaryWeaponSvg(type: SecondaryWeaponType | null): string {
  if (!type) {
    return `<svg viewBox="0 0 26 26" class="t2004-svg-icon t2004-svg-slot is-empty" aria-hidden="true">
      <circle cx="13" cy="13" r="6" fill="none" stroke="rgba(255,255,255,0.28)" stroke-width="1.4" stroke-dasharray="2.5 2"/>
    </svg>`;
  }

  // Authentic Tank 2004 RED monochrome silhouettes matching PickupIcons.ts
  const R_MID = '#dc2626';
  const R_HI = '#fca5a5';
  const R_RIM = '#3b070a';

  switch (type) {
    case 'MACHINE_GUN':
      // 3 staggered diagonal horizontal red tracer bullets
      return `<svg viewBox="0 0 26 26" class="t2004-svg-icon t2004-svg-slot" aria-hidden="true">
        <path d="M4 5.5 L12.5 5.5 Q15.5 5.5 16.5 7.2 Q15.5 8.9 12.5 8.9 L4 8.9 Z" fill="${R_MID}" stroke="${R_RIM}" stroke-width="1.2"/>
        <path d="M7 11.3 L15.5 11.3 Q18.5 11.3 19.5 13 Q18.5 14.7 15.5 14.7 L7 14.7 Z" fill="${R_MID}" stroke="${R_RIM}" stroke-width="1.2"/>
        <path d="M10 17.1 L18.5 17.1 Q21.5 17.1 22.5 18.8 Q21.5 20.5 18.5 20.5 L10 20.5 Z" fill="${R_MID}" stroke="${R_RIM}" stroke-width="1.2"/>
        <line x1="5.5" y1="6.7" x2="12.5" y2="6.7" stroke="${R_HI}" stroke-width="1" stroke-linecap="round"/>
        <line x1="8.5" y1="12.5" x2="15.5" y2="12.5" stroke="${R_HI}" stroke-width="1" stroke-linecap="round"/>
        <line x1="11.5" y1="18.3" x2="18.5" y2="18.3" stroke="${R_HI}" stroke-width="1" stroke-linecap="round"/>
      </svg>`;
    case 'AP_SHELL':
      // Horizontal red armor-piercing torpedo dart with tail fins
      return `<svg viewBox="0 0 26 26" class="t2004-svg-icon t2004-svg-slot" aria-hidden="true">
        <path d="M23.2 13 C20 8.5, 13.5 8, 9 10.6 L4 7 L5.8 13 L4 19 L9 15.4 C13.5 18, 20 17.5, 23.2 13 Z" fill="${R_MID}" stroke="${R_RIM}" stroke-width="1.35" stroke-linejoin="round"/>
        <path d="M10.5 11.6 C14 10.4, 18.2 10.7, 20.8 12.6" fill="none" stroke="${R_HI}" stroke-width="1.3" stroke-linecap="round"/>
      </svg>`;
    case 'HE_SHELL':
      // Sharp red 8-point starburst explosion
      return `<svg viewBox="0 0 26 26" class="t2004-svg-icon t2004-svg-slot" aria-hidden="true">
        <polygon points="13,2 15.6,8.6 22.2,5.6 17.8,11.4 24.2,13.5 17.6,15.6 21.4,21.4 15.2,17.8 13,24.2 10.8,17.8 4.6,21.4 8.4,15.6 1.8,13.5 8.2,11.4 3.8,5.6 10.4,8.6" fill="${R_MID}" stroke="${R_RIM}" stroke-width="1.2" stroke-linejoin="round"/>
        <circle cx="13" cy="13" r="3.4" fill="${R_HI}"/>
      </svg>`;
    case 'FLAME_SHELL':
      // Wide 3-prong red flame crown
      return `<svg viewBox="0 0 26 26" class="t2004-svg-icon t2004-svg-slot" aria-hidden="true">
        <path d="M4.5 19.5 C3 14.5, 5 9.5, 6.2 7.2 C7.8 10.4, 9.2 11.6, 10.5 10.8 C11.4 7.5, 12.8 4.2, 13.6 3.2 C14.6 6.2, 15.4 9.5, 16.4 10.8 C17.8 10.2, 19.2 8.2, 20.2 6.8 C21.8 10.5, 22.8 15, 21.2 19.5 C19.5 22.2, 6.5 22.2, 4.5 19.5 Z" fill="${R_MID}" stroke="${R_RIM}" stroke-width="1.3" stroke-linejoin="round"/>
        <path d="M8.5 18.8 C9.5 15.5, 11.2 13.5, 13.2 11.5 C14.8 13.8, 16.5 15.8, 17.5 18.8 Z" fill="${R_HI}" opacity="0.85"/>
      </svg>`;
    case 'MINE':
      // Compact red pressure disc mine
      return `<svg viewBox="0 0 26 26" class="t2004-svg-icon t2004-svg-slot" aria-hidden="true">
        <circle cx="13" cy="13" r="9.4" fill="${R_MID}" stroke="${R_RIM}" stroke-width="1.4"/>
        <circle cx="13" cy="13" r="6.2" fill="none" stroke="${R_HI}" stroke-width="1.1" stroke-dasharray="3.2 2.2"/>
        <circle cx="13" cy="13" r="3.5" fill="${R_HI}" stroke="${R_RIM}" stroke-width="1.1"/>
      </svg>`;
  }
}

export function equipmentSvg(type: EquipmentType | null): string {
  if (!type) {
    return '';
  }

  // Authentic Tank 2004 GOLDEN-YELLOW monochrome silhouettes matching PickupIcons.ts
  const Y_MID = '#eab308';
  const Y_HI = '#fef08a';
  const Y_RIM = '#3b2104';

  switch (type) {
    case 'AMPHIBIOUS':
      // 3 stacked golden sine waves
      return `<svg viewBox="0 0 26 26" class="t2004-svg-icon t2004-svg-slot" aria-hidden="true">
        <g fill="none" stroke="${Y_RIM}" stroke-width="3.6" stroke-linecap="round">
          <path d="M3 7.5 Q6.5 4.2, 10 7.5 T17 7.5 T23 7.5"/>
          <path d="M3 13.2 Q6.5 9.9, 10 13.2 T17 13.2 T23 13.2"/>
          <path d="M3 18.9 Q6.5 15.6, 10 18.9 T17 18.9 T23 18.9"/>
        </g>
        <g fill="none" stroke="${Y_HI}" stroke-width="2" stroke-linecap="round">
          <path d="M3 7.5 Q6.5 4.2, 10 7.5 T17 7.5 T23 7.5"/>
          <path d="M3 13.2 Q6.5 9.9, 10 13.2 T17 13.2 T23 13.2"/>
          <path d="M3 18.9 Q6.5 15.6, 10 18.9 T17 18.9 T23 18.9"/>
        </g>
      </svg>`;
    case 'SNOW_TREADS':
      // 6-pointed golden snowflake crystal
      return `<svg viewBox="0 0 26 26" class="t2004-svg-icon t2004-svg-slot" aria-hidden="true">
        <g stroke="${Y_RIM}" stroke-width="3.2" stroke-linecap="round">
          <path d="M13 3 L13 23 M4.3 8 L21.7 18 M21.7 8 L4.3 18"/>
        </g>
        <g stroke="${Y_HI}" stroke-width="1.9" stroke-linecap="round">
          <path d="M13 3 L13 23 M4.3 8 L21.7 18 M21.7 8 L4.3 18"/>
          <path d="M10.5 6 L13 8.5 L15.5 6 M10.5 20 L13 17.5 L15.5 20"/>
        </g>
      </svg>`;
    case 'FRONTAL_ARMOR':
      // Golden crescent moon scimitar blade (月亮形弯刀)
      return `<svg viewBox="0 0 26 26" class="t2004-svg-icon t2004-svg-slot" aria-hidden="true">
        <path d="M7.2 3 C21.2 3.2, 23.8 19.8, 7.6 23 C16.2 18.4, 15.6 7.4, 7.2 3 Z" fill="${Y_MID}" stroke="${Y_RIM}" stroke-width="1.4" stroke-linejoin="round"/>
        <path d="M10.5 5.4 C19.2 6.8, 21 18.2, 11 20.6 C16.4 17.2, 16.1 8.8, 10.5 5.4 Z" fill="${Y_HI}"/>
      </svg>`;
    case 'CAMOUFLAGE':
      // Golden layered pine tree silhouette (树)
      return `<svg viewBox="0 0 26 26" class="t2004-svg-icon t2004-svg-slot" aria-hidden="true">
        <rect x="11.2" y="18.6" width="3.6" height="4.8" fill="${Y_MID}" stroke="${Y_RIM}" stroke-width="1.2"/>
        <polygon points="13,10.2 21.8,19.4 4.2,19.4" fill="${Y_MID}" stroke="${Y_RIM}" stroke-width="1.25" stroke-linejoin="round"/>
        <polygon points="13,6.2 19.8,14.5 6.2,14.5" fill="#facc15" stroke="${Y_RIM}" stroke-width="1.25" stroke-linejoin="round"/>
        <polygon points="13,2.5 17.8,9.6 8.2,9.6" fill="${Y_HI}" stroke="${Y_RIM}" stroke-width="1.2" stroke-linejoin="round"/>
      </svg>`;
    case 'RAINBOW_FRAME':
      // Sculpted prismatic double-frame + central turbo star (彩框)
      return `<svg viewBox="0 0 26 26" class="t2004-svg-icon t2004-svg-slot" aria-hidden="true">
        <defs>
          <linearGradient id="t2004-rainbow-eq" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#fb7185"/>
            <stop offset="25%" stop-color="#facc15"/>
            <stop offset="50%" stop-color="#34d399"/>
            <stop offset="75%" stop-color="#38bdf8"/>
            <stop offset="100%" stop-color="#c084fc"/>
          </linearGradient>
        </defs>
        <rect x="4" y="4" width="18" height="18" rx="3" fill="none" stroke="${Y_RIM}" stroke-width="4.4"/>
        <rect x="4" y="4" width="18" height="18" rx="3" fill="none" stroke="url(#t2004-rainbow-eq)" stroke-width="2.6"/>
        <rect x="7.5" y="7.5" width="11" height="11" rx="1.6" fill="none" stroke="${Y_HI}" stroke-width="1" opacity="0.85"/>
        <polygon points="13,8.4 14.4,11.6 17.6,13 14.4,14.4 13,17.6 11.6,14.4 8.4,13 11.6,11.6" fill="${Y_HI}" stroke="${Y_RIM}" stroke-width="0.9" stroke-linejoin="round"/>
      </svg>`;
  }
}

export function keyboardActionSvg(): string {
  return `<svg viewBox="0 0 30 24" class="t2004-svg-action" aria-hidden="true">
    <rect x="2" y="4" width="26" height="16" rx="3" fill="rgba(248,250,252,0.85)" stroke="${STROKE}" stroke-width="1.6"/>
    <rect x="5.5" y="7.5" width="3" height="2.6" rx="0.6" fill="#1e293b"/>
    <rect x="10.2" y="7.5" width="3" height="2.6" rx="0.6" fill="#1e293b"/>
    <rect x="14.8" y="7.5" width="3" height="2.6" rx="0.6" fill="#1e293b"/>
    <rect x="19.5" y="7.5" width="5" height="2.6" rx="0.6" fill="#1e293b"/>
    <rect x="5.5" y="12" width="4" height="2.6" rx="0.6" fill="#1e293b"/>
    <rect x="11" y="12" width="8" height="2.6" rx="0.6" fill="#d97706"/>
    <rect x="20.5" y="12" width="4" height="2.6" rx="0.6" fill="#1e293b"/>
  </svg>`;
}

export function pauseActionSvg(paused: boolean): string {
  if (paused) {
    return `<svg viewBox="0 0 24 24" class="t2004-svg-action" aria-hidden="true">
      <polygon points="6.5,4 20.5,12 6.5,20" fill="#10b981" stroke="${STROKE}" stroke-width="1.6" stroke-linejoin="round"/>
    </svg>`;
  }
  return `<svg viewBox="0 0 24 24" class="t2004-svg-action" aria-hidden="true">
    <rect x="5.5" y="4.2" width="4.8" height="15.6" rx="1.4" fill="#f8fafc" stroke="${STROKE}" stroke-width="1.6"/>
    <rect x="13.7" y="4.2" width="4.8" height="15.6" rx="1.4" fill="#f8fafc" stroke="${STROKE}" stroke-width="1.6"/>
  </svg>`;
}

export function soundActionSvg(muted: boolean): string {
  if (muted) {
    return `<svg viewBox="0 0 24 24" class="t2004-svg-action" aria-hidden="true">
      <path d="M3.5 9.2 L7.8 9.2 L12.8 4.8 L12.8 19.2 L7.8 14.8 L3.5 14.8 Z" fill="#94a3b8" stroke="${STROKE}" stroke-width="1.4" stroke-linejoin="round"/>
      <path d="M16 9 L21 15 M21 9 L16 15" stroke="#ef4444" stroke-width="2.2" stroke-linecap="round"/>
    </svg>`;
  }
  return `<svg viewBox="0 0 24 24" class="t2004-svg-action" aria-hidden="true">
    <path d="M3.5 9.2 L7.8 9.2 L12.8 4.8 L12.8 19.2 L7.8 14.8 L3.5 14.8 Z" fill="#f8fafc" stroke="${STROKE}" stroke-width="1.4" stroke-linejoin="round"/>
    <path d="M15.8 8.8 C17.6 10.4, 17.6 13.6, 15.8 15.2" fill="none" stroke="#fde047" stroke-width="1.9" stroke-linecap="round"/>
    <path d="M18.4 6.2 C21.4 9.2, 21.4 14.8, 18.4 17.8" fill="none" stroke="#fde047" stroke-width="1.8" stroke-linecap="round"/>
  </svg>`;
}
