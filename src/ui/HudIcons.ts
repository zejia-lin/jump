import type {
  EquipmentType,
  PlayerId,
  SecondaryWeaponType,
} from '../core/types.ts';

const STROKE = '#141e27';

export function playerTankSvg(playerId: PlayerId): string {
  const accent = playerId === 1 ? '#f59e0b' : '#10b981';
  const accentBright = playerId === 1 ? '#fde047' : '#6ee7b7';
  const hull = '#f8fafc';
  const hullShade = '#e2e8f0';
  const tread = '#2d3748';
  return `<svg viewBox="0 0 28 28" class="t2004-svg-icon t2004-svg-tank" aria-hidden="true">
    <rect x="2.5" y="6" width="5" height="17" rx="1.5" fill="${tread}" stroke="${STROKE}" stroke-width="1.8"/>
    <rect x="20.5" y="6" width="5" height="17" rx="1.5" fill="${tread}" stroke="${STROKE}" stroke-width="1.8"/>
    <path d="M6.5 7.5 L14 5.5 L21.5 7.5 L22 22.5 L6 22.5 Z" fill="${hull}" stroke="${STROKE}" stroke-width="1.8" stroke-linejoin="round"/>
    <rect x="6.8" y="9" width="2.4" height="12" fill="${accent}"/>
    <rect x="18.8" y="9" width="2.4" height="12" fill="${accent}"/>
    <rect x="12.2" y="1.2" width="3.6" height="11" rx="1" fill="${accentBright}" stroke="${STROKE}" stroke-width="1.6"/>
    <polygon points="14,8.5 19.2,12.8 17.6,19.2 10.4,19.2 8.8,12.8" fill="${hullShade}" stroke="${STROKE}" stroke-width="1.7" stroke-linejoin="round"/>
    <polygon points="14,10.2 17.4,13.2 16.3,17.8 11.7,17.8 10.6,13.2" fill="${accent}"/>
    <circle cx="14" cy="14.2" r="2.1" fill="#ffffff" stroke="${STROKE}" stroke-width="1.2"/>
  </svg>`;
}

export function enemyTankSvg(): string {
  return `<svg viewBox="0 0 28 28" class="t2004-svg-icon t2004-svg-enemy" aria-hidden="true">
    <rect x="3" y="5" width="5" height="17" rx="1.5" fill="#475569" stroke="${STROKE}" stroke-width="1.8"/>
    <rect x="20" y="5" width="5" height="17" rx="1.5" fill="#475569" stroke="${STROKE}" stroke-width="1.8"/>
    <rect x="7" y="6" width="14" height="15" rx="2" fill="#ef4444" stroke="${STROKE}" stroke-width="1.8"/>
    <rect x="12.3" y="15" width="3.4" height="11" rx="1" fill="#fca5a5" stroke="${STROKE}" stroke-width="1.6"/>
    <rect x="9.5" y="9" width="9" height="8" rx="1.5" fill="#fca5a5" stroke="${STROKE}" stroke-width="1.7"/>
  </svg>`;
}

export function stageFlagSvg(): string {
  return `<svg viewBox="0 0 26 26" class="t2004-svg-icon t2004-svg-flag" aria-hidden="true">
    <path d="M6 3 L6 23" stroke="${STROKE}" stroke-width="3.6" stroke-linecap="round"/>
    <path d="M6 3 L6 23" stroke="#f8fafc" stroke-width="1.8" stroke-linecap="round"/>
    <path d="M7 4 L22 7.5 L18.5 11.5 L22 15.5 L7 15.5 Z" fill="#f59e0b" stroke="${STROKE}" stroke-width="1.8" stroke-linejoin="round"/>
    <path d="M9 6.8 L17.5 8.5 L15.2 11.2 L9 11.2 Z" fill="#fef08a"/>
  </svg>`;
}

export function eagleSvg(state: 'secure' | 'fortified' | 'destroyed'): string {
  if (state === 'destroyed') {
    return `<svg viewBox="0 0 32 32" class="t2004-svg-icon t2004-svg-eagle is-destroyed" aria-hidden="true">
      <path d="M16 5 L19 10 L28 9 L24 16 L26 21 L19 20 L16 26 L13 20 L6 21 L8 16 L4 9 L13 10 Z" fill="#64748b" stroke="${STROKE}" stroke-width="1.8" stroke-linejoin="round"/>
      <path d="M7 7 L25 25 M25 7 L7 25" stroke="${STROKE}" stroke-width="4.8" stroke-linecap="round"/>
      <path d="M7 7 L25 25 M25 7 L7 25" stroke="#ef4444" stroke-width="2.6" stroke-linecap="round"/>
    </svg>`;
  }

  const shieldHalo =
    state === 'fortified'
      ? `<polygon points="16,2 28,7 26,21 16,30 6,21 4,7" fill="rgba(56,189,248,0.34)" stroke="#38bdf8" stroke-width="2.2" stroke-linejoin="round"/>`
      : '';

  return `<svg viewBox="0 0 32 32" class="t2004-svg-icon t2004-svg-eagle is-${state}" aria-hidden="true">
    ${shieldHalo}
    <path d="M16 5 L19 10 L28 9 L24 16 L26 21 L19 20 L16 26 L13 20 L6 21 L8 16 L4 9 L13 10 Z" fill="#fbbf24" stroke="${STROKE}" stroke-width="1.8" stroke-linejoin="round"/>
    <polygon points="16,9 19,14 16,21 13,14" fill="#fef3c7" stroke="${STROKE}" stroke-width="1.2" stroke-linejoin="round"/>
  </svg>`;
}

export type ShieldPipState = 'full' | 'half' | 'empty';

const SHIELD_FULL_PATH =
  'M12 2.5 L20 6 L19 14 C18.5 18 15.5 20.5 12 22 C8.5 20.5 5.5 18 5 14 L4 6 Z';
const SHIELD_LEFT_PATH = 'M12 2.5 L4 6 L5 14 C5.5 18 8.5 20.5 12 22 Z';

export function shieldPipSvg(state: ShieldPipState, invuln = false): string {
  const activeFill = invuln ? '#fde047' : '#38bdf8';
  const emptyFill = 'rgba(255, 255, 255, 0.14)';

  if (state === 'full') {
    return `<svg viewBox="0 0 24 24" class="t2004-svg-pip is-full is-filled${invuln ? ' is-invuln' : ''}" aria-hidden="true">
      <path d="${SHIELD_FULL_PATH}" fill="${activeFill}" stroke="${STROKE}" stroke-width="1.9" stroke-linejoin="round"/>
      <path d="M12 5 L17 7.2 L16.2 13.5 L12 17.5" fill="none" stroke="rgba(255,255,255,0.68)" stroke-width="1.6" stroke-linecap="round"/>
    </svg>`;
  }

  if (state === 'half') {
    return `<svg viewBox="0 0 24 24" class="t2004-svg-pip is-half${invuln ? ' is-invuln' : ''}" aria-hidden="true">
      <path d="${SHIELD_FULL_PATH}" fill="${emptyFill}"/>
      <path d="${SHIELD_LEFT_PATH}" fill="${activeFill}"/>
      <path d="M10.5 5.3 L6.8 7.1 L7.6 13.5 L10.7 17.3" fill="none" stroke="rgba(255,255,255,0.65)" stroke-width="1.4" stroke-linecap="round"/>
      <path d="M12 3.2 L12 21.2" stroke="${STROKE}" stroke-width="1.2"/>
      <path d="${SHIELD_FULL_PATH}" fill="none" stroke="${STROKE}" stroke-width="1.9" stroke-linejoin="round"/>
    </svg>`;
  }

  return `<svg viewBox="0 0 24 24" class="t2004-svg-pip is-empty" aria-hidden="true">
    <path d="${SHIELD_FULL_PATH}" fill="${emptyFill}" stroke="rgba(20, 30, 39, 0.55)" stroke-width="1.9" stroke-linejoin="round"/>
  </svg>`;
}

export function spiderWebSvg(): string {
  const webPaths = `
    <path d="M13 2.5 L13 23.5 M2.5 13 L23.5 13 M5.6 5.6 L20.4 20.4 M20.4 5.6 L5.6 20.4"/>
    <polygon points="13,7.4 17,9 18.6,13 17,17 13,18.6 9,17 7.4,13 9,9"/>
    <polygon points="13,3.6 19.6,6.4 22.4,13 19.6,19.6 13,22.4 6.4,19.6 3.6,13 6.4,6.4"/>
  `;
  return `<svg viewBox="0 0 26 26" class="t2004-svg-icon t2004-svg-buff t2004-svg-web" aria-hidden="true">
    <g fill="none" stroke="${STROKE}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">${webPaths}</g>
    <g fill="none" stroke="#f8fafc" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round">${webPaths}</g>
    <circle cx="13" cy="13" r="1.6" fill="#ffffff" stroke="${STROKE}" stroke-width="1"/>
  </svg>`;
}

export function mineRadarSvg(): string {
  return `<svg viewBox="0 0 26 26" class="t2004-svg-icon t2004-svg-buff t2004-svg-radar" aria-hidden="true">
    <circle cx="13" cy="13" r="10.2" fill="rgba(13, 148, 136, 0.34)" stroke="${STROKE}" stroke-width="2.4"/>
    <circle cx="13" cy="13" r="10.2" fill="none" stroke="#2dd4bf" stroke-width="1.35"/>
    <path d="M13 3.4 L13 22.6 M3.4 13 L22.6 13" stroke="rgba(94, 234, 212, 0.45)" stroke-width="0.9"/>
    <circle cx="13" cy="13" r="6.6" fill="none" stroke="#5eead4" stroke-width="1.15" opacity="0.88"/>
    <circle cx="13" cy="13" r="3.2" fill="none" stroke="#5eead4" stroke-width="1.1" opacity="0.88"/>
    <path d="M13 13 L13 3.3 A9.7 9.7 0 0 1 21.4 8.2 Z" fill="rgba(52, 211, 153, 0.46)"/>
    <path d="M13 13 L21.1 8.4" stroke="#a7f3d0" stroke-width="1.8" stroke-linecap="round"/>
    <circle cx="17.6" cy="9.1" r="1.9" fill="#ffffff" stroke="#0f766e" stroke-width="1"/>
    <circle cx="13" cy="13" r="1.6" fill="#5eead4" stroke="${STROKE}" stroke-width="1"/>
  </svg>`;
}

export function cannonStarSvg(): string {
  return `<svg viewBox="0 0 24 24" class="t2004-svg-icon t2004-svg-sm" aria-hidden="true">
    <polygon points="12,2.2 15,8.3 21.8,9.2 16.8,14 18,20.8 12,17.5 6,20.8 7.2,14 2.2,9.2 9,8.3" fill="#fbbf24" stroke="${STROKE}" stroke-width="1.8" stroke-linejoin="round"/>
    <circle cx="12" cy="12" r="2.2" fill="#fffbeb"/>
  </svg>`;
}

export function speedBoltSvg(): string {
  return `<svg viewBox="0 0 24 24" class="t2004-svg-icon t2004-svg-sm" aria-hidden="true">
    <polygon points="14.2,2 4.5,13.5 11.2,13.5 9.6,22 19.5,10.5 12.8,10.5" fill="#34d399" stroke="${STROKE}" stroke-width="1.8" stroke-linejoin="round"/>
  </svg>`;
}

export function secondaryWeaponSvg(type: SecondaryWeaponType | null): string {
  if (!type) {
    return `<svg viewBox="0 0 26 26" class="t2004-svg-icon t2004-svg-slot is-empty" aria-hidden="true">
      <rect x="4" y="5" width="18" height="16" rx="3" fill="rgba(255,255,255,0.12)" stroke="${STROKE}" stroke-width="1.8" stroke-dasharray="3 2.5"/>
      <circle cx="13" cy="13" r="2.5" fill="none" stroke="${STROKE}" stroke-width="1.6"/>
    </svg>`;
  }

  switch (type) {
    case 'MACHINE_GUN':
      return `<svg viewBox="0 0 26 26" class="t2004-svg-icon t2004-svg-slot" aria-hidden="true">
        <path d="M5.2 22 L5.2 10.5 Q5.2 5 7.5 4.2 Q9.8 5 9.8 10.5 L9.8 22 Z" fill="#fbbf24" stroke="${STROKE}" stroke-width="1.6" stroke-linejoin="round"/>
        <path d="M10.7 22 L10.7 9.5 Q10.7 3.8 13 3 Q15.3 3.8 15.3 9.5 L15.3 22 Z" fill="#f59e0b" stroke="${STROKE}" stroke-width="1.6" stroke-linejoin="round"/>
        <path d="M16.2 22 L16.2 10.5 Q16.2 5 18.5 4.2 Q20.8 5 20.8 10.5 L20.8 22 Z" fill="#fbbf24" stroke="${STROKE}" stroke-width="1.6" stroke-linejoin="round"/>
        <rect x="3.5" y="13.5" width="19" height="3.6" rx="1" fill="#475569" stroke="${STROKE}" stroke-width="1.4"/>
        <circle cx="7.5" cy="8.5" r="0.9" fill="#fef3c7"/>
        <circle cx="13" cy="7.5" r="0.9" fill="#fef3c7"/>
        <circle cx="18.5" cy="8.5" r="0.9" fill="#fef3c7"/>
      </svg>`;
    case 'AP_SHELL':
      return `<svg viewBox="0 0 26 26" class="t2004-svg-icon t2004-svg-slot" aria-hidden="true">
        <polygon points="13,2 19.5,12.2 16.4,12.2 17.5,23 8.5,23 9.6,12.2 6.5,12.2" fill="#38bdf8" stroke="${STROKE}" stroke-width="1.7" stroke-linejoin="round"/>
        <polygon points="13,4.8 16.2,11.2 9.8,11.2" fill="#e0f2fe"/>
        <rect x="9.4" y="18.2" width="7.2" height="3.2" rx="0.6" fill="#0369a1" stroke="${STROKE}" stroke-width="1.1"/>
      </svg>`;
    case 'HE_SHELL':
      return `<svg viewBox="0 0 26 26" class="t2004-svg-icon t2004-svg-slot" aria-hidden="true">
        <polygon points="13,1.8 15.8,7.8 22.2,5.6 18.6,11.6 24.2,15.5 17.6,17.2 18.4,24 13,19.4 7.6,24 8.4,17.2 1.8,15.5 7.4,11.6 3.8,5.6 10.2,7.8" fill="#fb923c" stroke="${STROKE}" stroke-width="1.7" stroke-linejoin="round"/>
        <polygon points="13,6.8 15.2,11.2 19.6,12.2 16,15 16.8,19 13,16.8 9.2,19 10,15 6.4,12.2 10.8,11.2" fill="#fde047"/>
        <circle cx="13" cy="13.5" r="2.3" fill="#ffffff"/>
      </svg>`;
    case 'FLAME_SHELL':
      return `<svg viewBox="0 0 26 26" class="t2004-svg-icon t2004-svg-slot" aria-hidden="true">
        <path d="M13 2 C17.4 7 21.2 11.2 20.6 16.4 C20 21 16.8 23.6 13 23.6 C9.2 23.6 6 21 5.4 16.4 C4.8 12.2 7.8 9 9.5 7.2 C9.8 9.8 11 10.6 11.6 9.8 C10.6 7.2 11.5 4.4 13 2 Z" fill="#f97316" stroke="${STROKE}" stroke-width="1.7" stroke-linejoin="round"/>
        <path d="M13 10.6 C15.4 13.4 16.8 15.8 16.3 18.4 C15.8 20.4 14.5 21.5 13 21.5 C11.5 21.5 10.2 20.4 9.7 18.4 C9.2 15.8 10.6 13.4 13 10.6 Z" fill="#fde047"/>
        <path d="M13 14.8 C14.1 16.3 14.7 17.6 14.4 19 C14.1 19.9 13.6 20.4 13 20.4 C12.4 20.4 11.9 19.9 11.6 19 C11.3 17.6 11.9 16.3 13 14.8 Z" fill="#fffbeb"/>
      </svg>`;
    case 'MINE':
      return `<svg viewBox="0 0 26 26" class="t2004-svg-icon t2004-svg-slot" aria-hidden="true">
        <path d="M13 2.6 L13 23.4 M2.6 13 L23.4 13 M5.6 5.6 L20.4 20.4 M20.4 5.6 L5.6 20.4" stroke="${STROKE}" stroke-width="3.2" stroke-linecap="round"/>
        <path d="M13 2.6 L13 23.4 M2.6 13 L23.4 13 M5.6 5.6 L20.4 20.4 M20.4 5.6 L5.6 20.4" stroke="#cbd5e1" stroke-width="1.35" stroke-linecap="round"/>
        <circle cx="13" cy="13" r="7.4" fill="#475569" stroke="${STROKE}" stroke-width="1.8"/>
        <circle cx="13" cy="13" r="5.5" fill="none" stroke="#fbbf24" stroke-width="1.1" stroke-dasharray="2.5 2"/>
        <circle cx="13" cy="13" r="3.6" fill="#ef4444" stroke="${STROKE}" stroke-width="1.35"/>
        <circle cx="12.1" cy="12.1" r="1.2" fill="#ffffff"/>
      </svg>`;
  }
}

export function equipmentSvg(type: EquipmentType | null): string {
  if (!type) {
    return `<svg viewBox="0 0 26 26" class="t2004-svg-icon t2004-svg-slot is-empty" aria-hidden="true">
      <polygon points="13,3 22,8 22,18 13,23 4,18 4,8" fill="rgba(255,255,255,0.12)" stroke="${STROKE}" stroke-width="1.8" stroke-dasharray="3 2.5" stroke-linejoin="round"/>
    </svg>`;
  }

  switch (type) {
    case 'AMPHIBIOUS':
      return `<svg viewBox="0 0 26 26" class="t2004-svg-icon t2004-svg-slot" aria-hidden="true">
        <circle cx="13" cy="13" r="10" fill="#0ea5e9" stroke="${STROKE}" stroke-width="1.8"/>
        <path d="M5.5 12 Q9 8.5 13 12 T20.5 12" fill="none" stroke="#ffffff" stroke-width="2.4" stroke-linecap="round"/>
        <path d="M5.5 17 Q9 13.5 13 17 T20.5 17" fill="none" stroke="#bae6fd" stroke-width="2.2" stroke-linecap="round"/>
      </svg>`;
    case 'SNOW_TREADS':
      return `<svg viewBox="0 0 26 26" class="t2004-svg-icon t2004-svg-slot" aria-hidden="true">
        <circle cx="13" cy="13" r="10" fill="#e0f2fe" stroke="${STROKE}" stroke-width="1.8"/>
        <path d="M13 5.5 L13 20.5 M6.5 9.2 L19.5 16.8 M19.5 9.2 L6.5 16.8" stroke="#0284c7" stroke-width="2.2" stroke-linecap="round"/>
        <circle cx="13" cy="13" r="2.2" fill="#0369a1"/>
      </svg>`;
    case 'FRONTAL_ARMOR':
      return `<svg viewBox="0 0 26 26" class="t2004-svg-icon t2004-svg-slot" aria-hidden="true">
        <path d="M4 11 L13 4 L22 11 L20 20 L13 15 L6 20 Z" fill="#cbd5e1" stroke="${STROKE}" stroke-width="1.8" stroke-linejoin="round"/>
        <path d="M8 11.5 L13 7.8 L18 11.5" fill="none" stroke="#ffffff" stroke-width="2" stroke-linecap="round"/>
      </svg>`;
    case 'CAMOUFLAGE':
      return `<svg viewBox="0 0 26 26" class="t2004-svg-icon t2004-svg-slot" aria-hidden="true">
        <path d="M5 21 C5 11 11 5 21 5 C21 15 15 21 5 21 Z" fill="#22c55e" stroke="${STROKE}" stroke-width="1.8" stroke-linejoin="round"/>
        <path d="M6.5 19.5 L18 8" stroke="#dcfce7" stroke-width="2" stroke-linecap="round"/>
      </svg>`;
  }
}

export function keyboardActionSvg(): string {
  return `<svg viewBox="0 0 30 24" class="t2004-svg-action" aria-hidden="true">
    <rect x="2" y="4" width="26" height="16" rx="3" fill="#f8fafc" stroke="${STROKE}" stroke-width="2"/>
    <rect x="5.5" y="7.5" width="3" height="2.6" rx="0.6" fill="${STROKE}"/>
    <rect x="10.2" y="7.5" width="3" height="2.6" rx="0.6" fill="${STROKE}"/>
    <rect x="14.8" y="7.5" width="3" height="2.6" rx="0.6" fill="${STROKE}"/>
    <rect x="19.5" y="7.5" width="5" height="2.6" rx="0.6" fill="${STROKE}"/>
    <rect x="5.5" y="12" width="4" height="2.6" rx="0.6" fill="${STROKE}"/>
    <rect x="11" y="12" width="8" height="2.6" rx="0.6" fill="#d97706"/>
    <rect x="20.5" y="12" width="4" height="2.6" rx="0.6" fill="${STROKE}"/>
  </svg>`;
}

export function pauseActionSvg(paused: boolean): string {
  if (paused) {
    return `<svg viewBox="0 0 26 26" class="t2004-svg-action" aria-hidden="true">
      <polygon points="7,4.5 22,13 7,21.5" fill="#34d399" stroke="${STROKE}" stroke-width="2" stroke-linejoin="round"/>
    </svg>`;
  }
  return `<svg viewBox="0 0 26 26" class="t2004-svg-action" aria-hidden="true">
    <rect x="6" y="4.5" width="5" height="17" rx="1.4" fill="#f8fafc" stroke="${STROKE}" stroke-width="2"/>
    <rect x="15" y="4.5" width="5" height="17" rx="1.4" fill="#f8fafc" stroke="${STROKE}" stroke-width="2"/>
  </svg>`;
}
