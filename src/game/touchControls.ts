import { RARITY_META } from './data/weapons';
import type { GameEngine } from './engine';
import type { WeaponId, WeaponRarity } from './types';

export type TouchInteractKind = 'feed' | 'shop' | 'sacrifice' | 'pickup' | 'portal';

export interface TouchHudState {
  screen?: string;
  visible?: boolean;
  inPlaying?: boolean;
  tacticalCooldown?: number;
  tacticalMaxCooldown?: number;
  tacticalCd?: number;
  tacticalMaxCd?: number;
  dashCooldown?: number;
  dashMaxCooldown?: number;
  hasNearbyWeapon: boolean;
  hasNearbyInteractable?: boolean;
  interactLabel?: string;
  interactKind?: TouchInteractKind;
  weapon0Id?: WeaponId | null;
  weapon0Rarity?: WeaponRarity | null;
  weapon1Id?: WeaponId | null;
  weapon1Rarity?: WeaponRarity | null;
  otherWeaponId?: WeaponId | null;
  otherWeaponRarity?: WeaponRarity | null;
  activeWeaponId?: WeaponId | null;
  activeWeaponIdx?: number;
  hasSecondWeapon?: boolean;
  hasTwoWeapons?: boolean;
  accentColor?: string;
}

export type TouchWidgetId =
  | 'ccw'
  | 'cw'
  | 'weaponA'
  | 'weaponB'
  | 'skill'
  | 'jump'
  | 'dash'
  | 'pickup';

export interface TouchWidgetLayout {
  xPct: number;
  yPct: number;
  scale: number;
}

export type TouchLayoutMap = Record<TouchWidgetId, TouchWidgetLayout>;

interface PersistedTouchLayout {
  widgets: TouchLayoutMap;
  swapWeaponSlots: boolean;
}

interface WidgetMeta {
  displayName: string;
  baseWidth: number;
  baseHeight: number;
  hitWidth: number;
  hitHeight: number;
}

const LAYOUT_STORAGE_KEY = 'fed_rogue_touch_layout_v5';
const MIN_X_PCT = 5;
const MAX_X_PCT = 95;
const MIN_Y_PCT = 12;
const MAX_Y_PCT = 92;
const MIN_SCALE = 0.75;
const MAX_SCALE = 1.35;
const SNAP_THRESHOLD_PX = 12;

const WIDGET_IDS: readonly TouchWidgetId[] = [
  'ccw',
  'cw',
  'weaponA',
  'weaponB',
  'skill',
  'jump',
  'dash',
  'pickup',
];

// Visual face sizes (46-50px compact) vs generous invisible outer hit targets (+18-20px)
const WIDGET_META: Record<TouchWidgetId, WidgetMeta> = {
  ccw: { displayName: '逆时针', baseWidth: 50, baseHeight: 46, hitWidth: 68, hitHeight: 64 },
  cw: { displayName: '顺时针', baseWidth: 50, baseHeight: 46, hitWidth: 68, hitHeight: 64 },
  weaponA: { displayName: '武器1', baseWidth: 46, baseHeight: 46, hitWidth: 66, hitHeight: 66 },
  weaponB: { displayName: '武器2', baseWidth: 46, baseHeight: 46, hitWidth: 66, hitHeight: 66 },
  skill: { displayName: '技能', baseWidth: 46, baseHeight: 46, hitWidth: 66, hitHeight: 66 },
  jump: { displayName: '跳跃', baseWidth: 50, baseHeight: 50, hitWidth: 70, hitHeight: 70 },
  dash: { displayName: '冲刺', baseWidth: 48, baseHeight: 48, hitWidth: 68, hitHeight: 68 },
  pickup: { displayName: '交互', baseWidth: 46, baseHeight: 46, hitWidth: 66, hitHeight: 66 },
};

// Hand-tuned mobile default layout:
// Raised large left movement pair (CCW/CW) + large central-right Jump anchor with Dash tucked lower-right
// and Weapon1 -> Weapon2 -> Skill curving around the lower-left -> upper-left -> top of Jump.
function createDefaultLayout(): TouchLayoutMap {
  return {
    ccw: { xPct: 9.8, yPct: 70.0, scale: 1.25 },
    cw: { xPct: 20.5, yPct: 70.0, scale: 1.25 },
    jump: { xPct: 85.2, yPct: 70.5, scale: 1.25 },
    dash: { xPct: 91.2, yPct: 85.5, scale: 0.96 },
    weaponA: { xPct: 75.5, yPct: 77.5, scale: 0.96 },
    weaponB: { xPct: 79.0, yPct: 55.5, scale: 0.96 },
    skill: { xPct: 85.2, yPct: 41.5, scale: 1.0 },
    pickup: { xPct: 66.8, yPct: 79.0, scale: 1.0 },
  };
}

// ============================================================================
// Cartoon Bold-Ink SVG Icon Library (Zero Text, Hand-Drawn Cosmic Aesthetic)
// ============================================================================

const SVG_BASE_ATTRS =
  'viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"';

function wrapSvg(body: string, cls = 'touch-svg-icon'): string {
  return `<svg class="${cls}" ${SVG_BASE_ATTRS}>${body}</svg>`;
}

const ACTION_ICON_CCW = wrapSvg(`
  <path d="M29.5 23.5A11 11 0 1 1 22 9.3" stroke="#140c24" stroke-width="8.5" stroke-linecap="round"/>
  <path d="M29.5 23.5A11 11 0 1 1 22 9.3" stroke="#5cf2ff" stroke-width="4.4" stroke-linecap="round"/>
  <path d="M28.8 22.8A11 11 0 0 1 12.2 26.8" stroke="#d8fcff" stroke-width="1.6" stroke-linecap="round" opacity="0.85"/>
  <path d="M16.5 4.8L8.4 10.4L17.4 15.6Z" fill="#e9feff" stroke="#140c24" stroke-width="2.6" stroke-linejoin="round"/>
`);

const ACTION_ICON_CW = wrapSvg(`
  <path d="M10.5 23.5A11 11 0 1 0 18 9.3" stroke="#140c24" stroke-width="8.5" stroke-linecap="round"/>
  <path d="M10.5 23.5A11 11 0 1 0 18 9.3" stroke="#5cf2ff" stroke-width="4.4" stroke-linecap="round"/>
  <path d="M11.2 22.8A11 11 0 0 0 27.8 26.8" stroke="#d8fcff" stroke-width="1.6" stroke-linecap="round" opacity="0.85"/>
  <path d="M23.5 4.8L31.6 10.4L22.6 15.6Z" fill="#e9feff" stroke="#140c24" stroke-width="2.6" stroke-linejoin="round"/>
`);

const ACTION_ICON_JUMP = wrapSvg(`
  <path d="M20 6L32.5 20.5H25.2V31.5H14.8V20.5H7.5Z" fill="#fff8d6" stroke="#140c24" stroke-width="2.8" stroke-linejoin="round"/>
  <path d="M20 11.5L26.5 19H22.2V28.2H17.8V19H13.5Z" fill="#55efc4"/>
  <path d="M11.5 34.8Q20 31.2 28.5 34.8" stroke="#140c24" stroke-width="4.8" stroke-linecap="round"/>
  <path d="M11.5 34.8Q20 31.2 28.5 34.8" stroke="#ffeaa7" stroke-width="2.2" stroke-linecap="round"/>
`);

const ACTION_ICON_DASH = wrapSvg(`
  <path d="M5.5 14H15.5M4.5 20H13.5M7 26H15.5" stroke="#140c24" stroke-width="5.2" stroke-linecap="round"/>
  <path d="M5.5 14H15.5" stroke="#ffd166" stroke-width="2.2" stroke-linecap="round"/>
  <path d="M4.5 20H13.5" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round"/>
  <path d="M7 26H15.5" stroke="#7ef9ff" stroke-width="2.2" stroke-linecap="round"/>
  <path d="M16.5 9.5L26.2 20L16.5 30.5L21.4 20Z" fill="#ffd166" stroke="#140c24" stroke-width="2.5" stroke-linejoin="round"/>
  <path d="M23.2 8L35 20L23.2 32L27.4 20Z" fill="#fff8d6" stroke="#140c24" stroke-width="2.7" stroke-linejoin="round"/>
  <path d="M26.4 13.4L32.2 20L26.4 26.6L28.8 20Z" fill="#5cf2ff"/>
`);

const ACTION_ICON_SKILL = wrapSvg(`
  <path d="M20 4.5L24.2 15.8L35.5 20L24.2 24.2L20 35.5L15.8 24.2L4.5 20L15.8 15.8Z" fill="#f7f4ff" stroke="#140c24" stroke-width="2.8" stroke-linejoin="round"/>
  <path d="M20 10.5L22.3 17.7L29.5 20L22.3 22.3L20 29.5L17.7 22.3L10.5 20L17.7 17.7Z" fill="#5cf2ff"/>
  <circle cx="9.5" cy="9.5" r="2.6" fill="#ffd166" stroke="#140c24" stroke-width="1.9"/>
  <circle cx="31" cy="30.5" r="2.2" fill="#ff9ff3" stroke="#140c24" stroke-width="1.8"/>
`);

// Minimal hollow empty weapon-slot icon (faint dashed ring + hollow diamond emblem)
const EMPTY_WEAPON_SLOT_SVG = wrapSvg(`
  <circle cx="20" cy="20" r="14.5" stroke="#c8d2ff" stroke-opacity="0.38" stroke-width="1.9" stroke-dasharray="3.4 3.4"/>
  <path d="M20 12.2L26.2 20L20 27.8L13.8 20Z" stroke="#c8d2ff" stroke-opacity="0.44" stroke-width="2" stroke-linejoin="round"/>
  <circle cx="20" cy="20" r="2.1" fill="#c8d2ff" fill-opacity="0.38"/>
`);

// Contextual Interact SVG Icons
const INTERACT_SVG_MAP: Record<TouchInteractKind, string> = {
  feed: wrapSvg(`
    <path d="M7.5 22C7.5 13 13 8.5 20 8.5C27 8.5 32.5 13 32.5 22C32.5 29.5 27.5 33 20 33C12.5 33 7.5 29.5 7.5 22Z" fill="#ff9f43" stroke="#140c24" stroke-width="2.6"/>
    <path d="M11 20.5C14 17.8 26 17.8 29 20.5C29 26.8 25.2 29.8 20 29.8C14.8 29.8 11 26.8 11 20.5Z" fill="#5b1433" stroke="#140c24" stroke-width="2.3" stroke-linejoin="round"/>
    <path d="M14.5 19.6L16.5 23L18.5 19.4M21.5 19.4L23.5 23L25.5 19.6" fill="#ffffff" stroke="#140c24" stroke-width="1.8" stroke-linejoin="round"/>
    <path d="M20 4.5L21.5 8.5L25.5 10L21.5 11.5L20 15.5L18.5 11.5L14.5 10L18.5 8.5Z" fill="#fff3b0" stroke="#140c24" stroke-width="1.9" stroke-linejoin="round"/>
  `),
  shop: wrapSvg(`
    <path d="M8 16.5L10.8 9.5H29.2L32 16.5Z" fill="#ff6b81" stroke="#140c24" stroke-width="2.5" stroke-linejoin="round"/>
    <path d="M14.5 9.5L13.5 16.5H19.5L20 9.5Z" fill="#fff6d6"/>
    <path d="M25.5 9.5L26.5 16.5H31.2L29 9.5Z" fill="#fff6d6"/>
    <path d="M8 16.5H32V19C32 20.7 30.6 22 29 22C27.4 22 26 20.7 26 19C26 20.7 24.6 22 23 22C21.4 22 20 20.7 20 19C20 20.7 18.6 22 17 22C15.4 22 14 20.7 14 19C14 20.7 12.6 22 11 22C9.4 22 8 20.7 8 19Z" fill="#ffd166" stroke="#140c24" stroke-width="2.3" stroke-linejoin="round"/>
    <rect x="11" y="21.5" width="18" height="11" rx="2.5" fill="#2c3a6e" stroke="#140c24" stroke-width="2.4"/>
    <circle cx="20" cy="27" r="4" fill="#ffd166" stroke="#140c24" stroke-width="2"/>
  `),
  sacrifice: wrapSvg(`
    <path d="M20 5.5C24.5 10.5 27.8 14.2 27.8 18.8C27.8 23.2 24.4 26.2 20 26.2C15.6 26.2 12.2 23.2 12.2 18.8C12.2 14.5 15.5 10.8 20 5.5Z" fill="#e056fd" stroke="#140c24" stroke-width="2.5" stroke-linejoin="round"/>
    <path d="M20 12.2C22.4 15.2 23.6 17.2 23.6 19.6C23.6 21.8 22 23.4 20 23.4C18 23.4 16.4 21.8 16.4 19.6C16.4 17.2 17.8 15.2 20 12.2Z" fill="#ffd166"/>
    <path d="M11 27.5H29L26.5 33.5H13.5Z" fill="#4b235c" stroke="#140c24" stroke-width="2.5" stroke-linejoin="round"/>
    <line x1="15.5" y1="30.5" x2="24.5" y2="30.5" stroke="#ff9ff3" stroke-width="2.2" stroke-linecap="round"/>
  `),
  pickup: wrapSvg(`
    <path d="M20 5.5L22.4 11.6L28.5 14L22.4 16.4L20 22.5L17.6 16.4L11.5 14L17.6 11.6Z" fill="#fff3b0" stroke="#140c24" stroke-width="2.4" stroke-linejoin="round"/>
    <path d="M12.5 25.5C12.5 23 14.5 21.5 16.5 21.5H23.5C25.5 21.5 27.5 23 27.5 25.5V28C27.5 31.2 24.4 33.5 20 33.5C15.6 33.5 12.5 31.2 12.5 28Z" fill="#ffd166" stroke="#140c24" stroke-width="2.5" stroke-linejoin="round"/>
    <path d="M16 25.5V21M20 25.2V19.8M24 25.5V21" stroke="#140c24" stroke-width="2.2" stroke-linecap="round"/>
  `),
  portal: wrapSvg(`
    <circle cx="20" cy="20" r="14.2" fill="#211042" stroke="#140c24" stroke-width="2.8"/>
    <circle cx="20" cy="20" r="11.6" stroke="#9b5de5" stroke-width="2.4" stroke-dasharray="15 5.5" stroke-linecap="round"/>
    <path d="M8.8 18.2C10 10.6 18.2 7.8 24.8 11.2C28.8 13.3 29.8 18.4 25.6 21.2" stroke="#140c24" stroke-width="5.2" stroke-linecap="round"/>
    <path d="M8.8 18.2C10 10.6 18.2 7.8 24.8 11.2C28.8 13.3 29.8 18.4 25.6 21.2" stroke="#5cf2ff" stroke-width="2.7" stroke-linecap="round"/>
    <path d="M31.2 21.8C30 29.4 21.8 32.2 15.2 28.8C11.2 26.7 10.2 21.6 14.4 18.8" stroke="#140c24" stroke-width="5.2" stroke-linecap="round"/>
    <path d="M31.2 21.8C30 29.4 21.8 32.2 15.2 28.8C11.2 26.7 10.2 21.6 14.4 18.8" stroke="#e056fd" stroke-width="2.7" stroke-linecap="round"/>
    <path d="M20 12.2L22.1 17.9L27.8 20L22.1 22.1L20 27.8L17.9 22.1L12.2 20L17.9 17.9Z" fill="#fff8d6" stroke="#140c24" stroke-width="2" stroke-linejoin="round"/>
    <circle cx="20" cy="20" r="2.1" fill="#ffffff"/>
    <circle cx="9.6" cy="11.4" r="2.1" fill="#5cf2ff" stroke="#140c24" stroke-width="1.5"/>
    <circle cx="30.6" cy="28.8" r="2.1" fill="#ffd166" stroke="#140c24" stroke-width="1.5"/>
  `),
};

// Exhaustive 24-Weapon Cartoon Bold-Ink SVG Icon Map
const WEAPON_SVG_MAP: Record<WeaponId, string> = {
  // ===== A. Melee / Parry (5) =====
  phase_blade: wrapSvg(`
    <path d="M14 26L30.5 7.5L32.5 9.5L17.5 29.5Z" fill="#5cf2ff" stroke="#140c24" stroke-width="2.4" stroke-linejoin="round"/>
    <path d="M17.5 23.5L29 10.5" stroke="#e9feff" stroke-width="2" stroke-linecap="round"/>
    <path d="M10.5 21.5L19.5 30.5" stroke="#140c24" stroke-width="5.2" stroke-linecap="round"/>
    <path d="M10.5 21.5L19.5 30.5" stroke="#ffd166" stroke-width="2.4" stroke-linecap="round"/>
    <path d="M8.5 31.5L14 26" stroke="#140c24" stroke-width="5.4" stroke-linecap="round"/>
    <path d="M8.5 31.5L14 26" stroke="#a29bfe" stroke-width="2.4" stroke-linecap="round"/>
  `),
  quake_hammer: wrapSvg(`
    <path d="M9.5 31.5L22.5 18.5" stroke="#140c24" stroke-width="6.2" stroke-linecap="round"/>
    <path d="M9.5 31.5L22.5 18.5" stroke="#ff9f43" stroke-width="2.8" stroke-linecap="round"/>
    <path d="M16.5 11.5L23.5 6.5L33.5 16.5L28.5 23.5L16.5 11.5Z" fill="#74b9ff" stroke="#140c24" stroke-width="2.5" stroke-linejoin="round"/>
    <path d="M21 11L29 19" stroke="#e8f6ff" stroke-width="2.4" stroke-linecap="round"/>
  `),
  cyclone_ring: wrapSvg(`
    <circle cx="20" cy="20" r="10.5" stroke="#140c24" stroke-width="7.2"/>
    <circle cx="20" cy="20" r="10.5" stroke="#00f5d4" stroke-width="3.6"/>
    <path d="M20 5L24.5 9.5L18.5 10.5Z" fill="#e9feff" stroke="#140c24" stroke-width="2" stroke-linejoin="round"/>
    <path d="M35 20L30.5 24.5L29.5 18.5Z" fill="#e9feff" stroke="#140c24" stroke-width="2" stroke-linejoin="round"/>
    <path d="M20 35L15.5 30.5L21.5 29.5Z" fill="#e9feff" stroke="#140c24" stroke-width="2" stroke-linejoin="round"/>
    <path d="M5 20L9.5 15.5L10.5 21.5Z" fill="#e9feff" stroke="#140c24" stroke-width="2" stroke-linejoin="round"/>
  `),
  recoil_shield_blade: wrapSvg(`
    <path d="M22 14L33.5 8.5L29 22Z" fill="#5cf2ff" stroke="#140c24" stroke-width="2.4" stroke-linejoin="round"/>
    <path d="M9.5 11.5L19 8.5L26 12.5V22C26 27.5 22 31 17.8 33C13.5 31 9.5 27.5 9.5 22Z" fill="#74b9ff" stroke="#140c24" stroke-width="2.5" stroke-linejoin="round"/>
    <path d="M17.8 13V28" stroke="#e9feff" stroke-width="2.2" stroke-linecap="round"/>
  `),
  star_katana: wrapSvg(`
    <path d="M12.5 28.5Q24 21 32.5 7.5Q27 23.5 15.5 31Z" fill="#48f5ff" stroke="#140c24" stroke-width="2.4" stroke-linejoin="round"/>
    <path d="M16 26.5Q24.5 20.5 30.5 11" stroke="#ffffff" stroke-width="1.6" stroke-linecap="round"/>
    <path d="M7.5 32.5L13.5 27.5" stroke="#140c24" stroke-width="5.2" stroke-linecap="round"/>
    <path d="M7.5 32.5L13.5 27.5" stroke="#ff6b81" stroke-width="2.2" stroke-linecap="round"/>
    <circle cx="14.2" cy="27.2" r="3" fill="#ffd166" stroke="#140c24" stroke-width="2"/>
  `),

  // ===== B. Rapid / Bow (5) =====
  pulse_blaster: wrapSvg(`
    <path d="M8.5 18L24.5 12L28 19.5L18.5 23L16 30.5L10.5 29L12.5 22.5Z" fill="#5cf2ff" stroke="#140c24" stroke-width="2.5" stroke-linejoin="round"/>
    <path d="M25.5 15.5L31.5 13.2" stroke="#140c24" stroke-width="5.2" stroke-linecap="round"/>
    <path d="M25.5 15.5L31.5 13.2" stroke="#ffd166" stroke-width="2.2" stroke-linecap="round"/>
    <circle cx="33.5" cy="12.4" r="2.6" fill="#fff6d6" stroke="#140c24" stroke-width="1.8"/>
  `),
  twin_pulse_rifle: wrapSvg(`
    <path d="M7 24.5L26 11.5L29 15L14 26L13 31.5L8.5 30Z" fill="#00f5d4" stroke="#140c24" stroke-width="2.4" stroke-linejoin="round"/>
    <path d="M21 15L32 7.5M24 19L34.5 11.5" stroke="#140c24" stroke-width="4.8" stroke-linecap="round"/>
    <path d="M21 15L32 7.5M24 19L34.5 11.5" stroke="#e8fffb" stroke-width="2" stroke-linecap="round"/>
  `),
  recoil_crossbow: wrapSvg(`
    <path d="M13 10.5C21 10.5 29.5 19 29.5 27" stroke="#140c24" stroke-width="6" stroke-linecap="round"/>
    <path d="M13 10.5C21 10.5 29.5 19 29.5 27" stroke="#a8f9ff" stroke-width="2.8" stroke-linecap="round"/>
    <line x1="13.5" y1="11.5" x2="28.5" y2="26.5" stroke="#ffd166" stroke-width="1.8"/>
    <path d="M8.5 31.5L29.5 10.5" stroke="#140c24" stroke-width="5.5" stroke-linecap="round"/>
    <path d="M8.5 31.5L29.5 10.5" stroke="#5cf2ff" stroke-width="2.4" stroke-linecap="round"/>
    <path d="M26 8.5L32.5 7.5L31.5 14Z" fill="#fff6d6" stroke="#140c24" stroke-width="2" stroke-linejoin="round"/>
  `),
  stardust_gatling: wrapSvg(`
    <path d="M16 14L31 8.5M18 18.5L33 13M20 23L34.5 17.5" stroke="#140c24" stroke-width="4.4" stroke-linecap="round"/>
    <path d="M16 14L31 8.5M18 18.5L33 13M20 23L34.5 17.5" stroke="#81ecec" stroke-width="1.9" stroke-linecap="round"/>
    <rect x="7.5" y="16" width="14" height="10" rx="3" transform="rotate(-20 14.5 21)" fill="#4a5899" stroke="#140c24" stroke-width="2.5"/>
    <circle cx="17.5" cy="27.5" r="5" fill="#ffd166" stroke="#140c24" stroke-width="2.4"/>
  `),
  gravity_starbow: wrapSvg(`
    <path d="M14 8C27 10 30 22 25 32" stroke="#140c24" stroke-width="6.2" stroke-linecap="round"/>
    <path d="M14 8C27 10 30 22 25 32" stroke="#74b9ff" stroke-width="3" stroke-linecap="round"/>
    <path d="M14.5 9L24.5 31" stroke="#dfe6ff" stroke-width="1.8" stroke-linecap="round"/>
    <path d="M8.5 25L31.5 13.5" stroke="#140c24" stroke-width="4.8" stroke-linecap="round"/>
    <path d="M8.5 25L31.5 13.5" stroke="#fff6d6" stroke-width="2.2" stroke-linecap="round"/>
    <path d="M31.5 9.5L33 13.2L36.5 14L32.8 15.8L32 19.5L30.2 15.8L26.5 15L30.2 13.2Z" fill="#ffd166" stroke="#140c24" stroke-width="1.6" stroke-linejoin="round"/>
  `),

  // ===== C. Scatter / Blast (4) =====
  starburst_scatter: wrapSvg(`
    <path d="M7.5 25.5L23 16.5L27.5 23L13.5 30.5L9 31.5Z" fill="#ff9f43" stroke="#140c24" stroke-width="2.5" stroke-linejoin="round"/>
    <path d="M19 18L28 12.5L31.5 18L22.5 23.5Z" fill="#a8f9ff" stroke="#140c24" stroke-width="2.4" stroke-linejoin="round"/>
    <circle cx="33.5" cy="9.5" r="2.2" fill="#ffd166" stroke="#140c24" stroke-width="1.6"/>
    <circle cx="35.5" cy="14.5" r="2.2" fill="#fff6d6" stroke="#140c24" stroke-width="1.6"/>
    <circle cx="33.5" cy="19.8" r="2.2" fill="#5cf2ff" stroke="#140c24" stroke-width="1.6"/>
  `),
  firework_cannon: wrapSvg(`
    <path d="M8.5 26L22.5 14.5L28 21L14 32Z" fill="#ff6b81" stroke="#140c24" stroke-width="2.5" stroke-linejoin="round"/>
    <path d="M14 21.5L19.5 28M18.5 18L24 24.5" stroke="#ffd166" stroke-width="2.4" stroke-linecap="round"/>
    <path d="M29.5 7L31.2 11.4L35.8 11.5L32.1 14.4L33.4 18.8L29.5 16.2L25.6 18.8L26.9 14.4L23.2 11.5L27.8 11.4Z" fill="#ffd166" stroke="#140c24" stroke-width="2" stroke-linejoin="round"/>
  `),
  core_flamethrower: wrapSvg(`
    <rect x="7" y="21" width="14" height="8" rx="3" transform="rotate(-18 14 25)" fill="#ff9f43" stroke="#140c24" stroke-width="2.4"/>
    <path d="M18 19.5L25.5 16.8" stroke="#140c24" stroke-width="5.6" stroke-linecap="round"/>
    <path d="M18 19.5L25.5 16.8" stroke="#74b9ff" stroke-width="2.4" stroke-linecap="round"/>
    <path d="M25.5 16.5C28 11.5 33 10 34.5 13C36 16.5 32.5 21.5 28 21.5C26 21.5 25 19.5 25.5 16.5Z" fill="#ff6b4a" stroke="#140c24" stroke-width="2.3" stroke-linejoin="round"/>
    <path d="M27.8 17C29.2 14.5 31.8 14 32.2 15.6C32.6 17.4 30.8 19.2 28.8 19Z" fill="#ffeaa7"/>
  `),
  pulse_rocket: wrapSvg(`
    <path d="M8.5 26L23 14.5L28 20.5L13.5 32Z" fill="#5f6caf" stroke="#140c24" stroke-width="2.5" stroke-linejoin="round"/>
    <path d="M22.5 14L33.5 9L28.5 20Z" fill="#ff6b6b" stroke="#140c24" stroke-width="2.5" stroke-linejoin="round"/>
    <path d="M7 29.5L11.5 33L7.5 34Z" fill="#ffd166" stroke="#140c24" stroke-width="2" stroke-linejoin="round"/>
    <line x1="15" y1="20.5" x2="20" y2="26.5" stroke="#74b9ff" stroke-width="2.4"/>
  `),

  // ===== D. Laser / Arc / Rail (4) =====
  arc_zapper: wrapSvg(`
    <path d="M8 25.5L17.5 19L21.5 25L12 31.5Z" fill="#4a5899" stroke="#140c24" stroke-width="2.5" stroke-linejoin="round"/>
    <path d="M19 20L24.5 12L25.5 17.5L33 10.5L27 21.5L25.8 16.2L20.5 22.8Z" fill="#ffd166" stroke="#140c24" stroke-width="2.2" stroke-linejoin="round"/>
  `),
  prism_cannon: wrapSvg(`
    <path d="M8 27L16.5 20.5" stroke="#140c24" stroke-width="5.2" stroke-linecap="round"/>
    <path d="M8 27L16.5 20.5" stroke="#5cf2ff" stroke-width="2.2" stroke-linecap="round"/>
    <path d="M20 9.5L29 25.5H11Z" fill="#a8f9ff" stroke="#140c24" stroke-width="2.5" stroke-linejoin="round"/>
    <path d="M24.5 17L34.5 12.5M26 20L35.5 20" stroke="#140c24" stroke-width="4.2" stroke-linecap="round"/>
    <path d="M24.5 17L34.5 12.5" stroke="#ff9ff3" stroke-width="1.9" stroke-linecap="round"/>
    <path d="M26 20L35.5 20" stroke="#ffd166" stroke-width="1.9" stroke-linecap="round"/>
  `),
  plasma_beam: wrapSvg(`
    <path d="M17.5 22.5L34 8.5" stroke="#140c24" stroke-width="7.4" stroke-linecap="round"/>
    <path d="M17.5 22.5L34 8.5" stroke="#81ecec" stroke-width="3.8" stroke-linecap="round"/>
    <path d="M17.5 22.5L34 8.5" stroke="#ffffff" stroke-width="1.4" stroke-linecap="round"/>
    <circle cx="14.5" cy="25.5" r="7" fill="#5cf2ff" stroke="#140c24" stroke-width="2.5"/>
    <circle cx="14.5" cy="25.5" r="3" fill="#fff6d6"/>
  `),
  orbital_railgun: wrapSvg(`
    <path d="M9 28L31.5 9.5M12.5 32L35 13.5" stroke="#140c24" stroke-width="4.8" stroke-linecap="round"/>
    <path d="M9 28L31.5 9.5M12.5 32L35 13.5" stroke="#5cf2ff" stroke-width="2" stroke-linecap="round"/>
    <path d="M14.5 23.5L18 27.5M21 18L24.5 22M27.5 12.5L31 16.5" stroke="#ffd166" stroke-width="2.6" stroke-linecap="round"/>
  `),

  // ===== E. Gravity / Orbit Special (6) =====
  orbit_glaive: wrapSvg(`
    <path d="M20 6C24.5 11.5 24 17 20 20C15.5 16.5 16 11 20 6Z" fill="#48f5ff" stroke="#140c24" stroke-width="2.3" stroke-linejoin="round"/>
    <path d="M32.5 27.5C26 28.5 21.5 25 20 20C25 18 29.5 21.5 32.5 27.5Z" fill="#48f5ff" stroke="#140c24" stroke-width="2.3" stroke-linejoin="round"/>
    <path d="M7.5 27.5C10.5 21.5 15 18 20 20C18.5 25 14 28.5 7.5 27.5Z" fill="#48f5ff" stroke="#140c24" stroke-width="2.3" stroke-linejoin="round"/>
    <circle cx="20" cy="20" r="3.6" fill="#ffd166" stroke="#140c24" stroke-width="2"/>
  `),
  orbit_rivet: wrapSvg(`
    <path d="M9.5 29.5L26 13" stroke="#140c24" stroke-width="7.4" stroke-linecap="round"/>
    <path d="M9.5 29.5L26 13" stroke="#74b9ff" stroke-width="3.6" stroke-linecap="round"/>
    <path d="M23.5 10.5L33 7.5L30 17Z" fill="#ffd166" stroke="#140c24" stroke-width="2.4" stroke-linejoin="round"/>
    <path d="M8.5 23.5L16.5 31.5" stroke="#140c24" stroke-width="6" stroke-linecap="round"/>
    <path d="M8.5 23.5L16.5 31.5" stroke="#dfe6e9" stroke-width="2.6" stroke-linecap="round"/>
  `),
  stardust_staff: wrapSvg(`
    <path d="M9.5 32.5L23.5 18.5" stroke="#140c24" stroke-width="5.8" stroke-linecap="round"/>
    <path d="M9.5 32.5L23.5 18.5" stroke="#a29bfe" stroke-width="2.6" stroke-linecap="round"/>
    <ellipse cx="26" cy="14" rx="10" ry="3.8" transform="rotate(-25 26 14)" stroke="#140c24" stroke-width="4.2"/>
    <ellipse cx="26" cy="14" rx="10" ry="3.8" transform="rotate(-25 26 14)" stroke="#5cf2ff" stroke-width="2"/>
    <circle cx="26" cy="14" r="5" fill="#ffd166" stroke="#140c24" stroke-width="2.3"/>
  `),
  satellite_gun: wrapSvg(`
    <rect x="6" y="16" width="8.5" height="8" rx="1.8" fill="#5cf2ff" stroke="#140c24" stroke-width="2.3"/>
    <rect x="25.5" y="16" width="8.5" height="8" rx="1.8" fill="#5cf2ff" stroke="#140c24" stroke-width="2.3"/>
    <circle cx="20" cy="20" r="6" fill="#ffd166" stroke="#140c24" stroke-width="2.4"/>
    <path d="M20 14V8.5" stroke="#140c24" stroke-width="3.6" stroke-linecap="round"/>
    <circle cx="20" cy="7.5" r="2.3" fill="#ff6b81" stroke="#140c24" stroke-width="1.8"/>
  `),
  magnet_chain: wrapSvg(`
    <path d="M12 11V21.5A8 8 0 0 0 28 21.5V11" stroke="#140c24" stroke-width="8.5" stroke-linecap="round"/>
    <path d="M12 11V21.5A8 8 0 0 0 28 21.5V11" stroke="#ff6b81" stroke-width="4.4" stroke-linecap="round"/>
    <path d="M12 11V15.5M28 11V15.5" stroke="#00f5d4" stroke-width="4.4" stroke-linecap="round"/>
    <path d="M16 9L20 12.5L24 9" stroke="#ffd166" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
  `),
  micro_blackhole: wrapSvg(`
    <ellipse cx="20" cy="20" rx="15" ry="6.2" transform="rotate(-24 20 20)" stroke="#140c24" stroke-width="5.6"/>
    <ellipse cx="20" cy="20" rx="15" ry="6.2" transform="rotate(-24 20 20)" stroke="#c77dff" stroke-width="2.8"/>
    <circle cx="20" cy="20" r="7.5" fill="#180d30" stroke="#5cf2ff" stroke-width="2.4"/>
    <circle cx="17.5" cy="17.5" r="1.8" fill="#fff6d6"/>
    <circle cx="31" cy="11" r="2" fill="#ffd166" stroke="#140c24" stroke-width="1.4"/>
  `),
};

export function getWeaponSvgIcon(weaponId: WeaponId): string {
  return WEAPON_SVG_MAP[weaponId] ?? EMPTY_WEAPON_SLOT_SVG;
}

function getInteractSvgIcon(kind: TouchInteractKind): string {
  return INTERACT_SVG_MAP[kind] ?? INTERACT_SVG_MAP.pickup;
}

function resolveInteractKind(state: TouchHudState): TouchInteractKind {
  if (state.interactKind) {
    return state.interactKind;
  }
  const label = state.interactLabel?.trim();
  if (label === '喂食') return 'feed';
  if (label === '商店') return 'shop';
  if (label === '献祭') return 'sacrifice';
  if (label === '传送' || label === '传送门') return 'portal';
  return 'pickup';
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function round2(v: number): number {
  return Math.round(v * 100) / 100;
}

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

  // Individual movable widget wrappers
  private readonly widgetWraps: Record<TouchWidgetId, HTMLDivElement>;

  // Directional buttons (outer hit targets with inner visual faces)
  private readonly ccwBtn: HTMLButtonElement;
  private readonly cwBtn: HTMLButtonElement;

  // Right-hand combat & interaction controls (Dead Cells Jump/Dash column + Weapon1/Weapon2/Skill arc + pickup)
  private readonly weaponABtn: HTMLButtonElement;
  private readonly weaponAIconWrap: HTMLSpanElement;
  private readonly weaponBBtn: HTMLButtonElement;
  private readonly weaponBIconWrap: HTMLSpanElement;
  private readonly jumpBtn: HTMLButtonElement;
  private readonly dashBtn: HTMLButtonElement;
  private readonly dashCdOverlay: HTMLDivElement;
  private readonly dashCdText: HTMLSpanElement;
  private readonly skillBtn: HTMLButtonElement;
  private readonly skillCdOverlay: HTMLDivElement;
  private readonly skillCdText: HTMLSpanElement;
  private readonly pickupBtn: HTMLButtonElement;
  private readonly pickupIconWrap: HTMLSpanElement;

  // Cached dynamic icon keys & weapon slot state to avoid redundant DOM writes
  private lastWeaponARenderKey = '';
  private lastWeaponBRenderKey = '';
  private lastInteractKind: TouchInteractKind | null = null;
  private weapon0Id: WeaponId | null = null;
  private weapon0Rarity: WeaponRarity | null = null;
  private weapon1Id: WeaponId | null = null;
  private weapon1Rarity: WeaponRarity | null = null;
  private activeWeaponIdx: 0 | 1 = 0;
  private hasSyncedWeapons = false;
  private wasDashOnCooldown = false;
  private dashReadyPopTimerId: number | null = null;

  // Layout editor elements
  private readonly editorBackdrop: HTMLDivElement;
  private readonly editorToolbar: HTMLDivElement;
  private readonly alignGuideH: HTMLDivElement;
  private readonly alignGuideV: HTMLDivElement;
  private readonly scaleLabel: HTMLSpanElement;
  private readonly scaleSlider: HTMLInputElement;
  private readonly editorToast: HTMLDivElement;

  // Persisted layout & weapon-position swap state
  private layout: TouchLayoutMap;
  private swapWeaponSlots = false;

  // Device detection & visibility state
  private readonly coarseQuery: MediaQueryList | null;
  private isTouchDevice: boolean;
  private forceShow = false;
  private isVisible = false;
  private lastNotifiedTouchMode: boolean | null = null;

  // Editor state
  private editorOpen = false;
  private editorOnClose: (() => void) | null = null;
  private selectedWidgetId: TouchWidgetId = 'weaponA';
  private dragWidgetId: TouchWidgetId | null = null;
  private dragPointerId: number | null = null;
  private dragOffsetX = 0;
  private dragOffsetY = 0;
  private guideFlashTimerId: number | null = null;
  private toastTimerId: number | null = null;

  // Independent multi-touch pointer tracking
  private leftPointerId: number | null = null;
  private leftCaptureEl: HTMLElement | null = null;
  private leftActiveDir: -1 | 0 | 1 = 0;
  private weaponAPointerId: number | null = null;
  private weaponAActiveWidget: 'weaponA' | 'weaponB' | null = null;
  private weaponAFiringSlot: 0 | 1 | null = null;
  private weaponBPointerId: number | null = null;
  private weaponBActiveWidget: 'weaponA' | 'weaponB' | null = null;
  private weaponBFiringSlot: 0 | 1 | null = null;
  private engineWeaponFire0 = false;
  private engineWeaponFire1 = false;
  private jumpPointerId: number | null = null;
  private jumpSlidToDash = false;
  private dashPointerId: number | null = null;
  private skillPointerId: number | null = null;
  private pickupPointerId: number | null = null;

  private syncTimerId: number | null = null;

  constructor(engine: GameEngine) {
    this.engine = engine;
    this.coarseQuery =
      typeof window.matchMedia === 'function'
        ? window.matchMedia('(pointer: coarse)')
        : null;
    this.isTouchDevice = this.detectTouchDevice();
    const persisted = this.loadPersistedLayout();
    this.layout = persisted.widgets;
    this.swapWeaponSlots = persisted.swapWeaponSlots;

    const root = document.querySelector<HTMLElement>('#app') ?? document.body;

    // Root full-screen overlay (pointer-events: none; interactive widgets re-enable)
    this.overlay = el('div', 'touch-controls touch-controls-root is-hidden');
    this.overlay.setAttribute('aria-label', '移动端多点触控按键');
    this.overlay.addEventListener('contextmenu', this.preventDefault);

    // 1. Blueprint Editor Backdrop (visible only when editing layout)
    this.editorBackdrop = el('div', 'touch-layout-editor-backdrop is-hidden');
    this.editorBackdrop.append(
      el('div', 'touch-editor-grid'),
      el('div', 'touch-editor-axis-h'),
      el('div', 'touch-editor-axis-v'),
      el('div', 'touch-editor-safe-frame'),
      el('div', 'touch-editor-hint', '拖动调整位置 · 靠近自动对齐 · 选中可调大小')
    );
    this.editorBackdrop.addEventListener('pointerdown', (e: PointerEvent) => {
      e.preventDefault();
      e.stopPropagation();
    });

    // 2. Magnetic Alignment Guide Lines
    this.alignGuideH = el('div', 'touch-align-guide-h is-hidden');
    this.alignGuideV = el('div', 'touch-align-guide-v is-hidden');

    // 3. Create all 8 independent icon-only cartoon touch widgets
    //    Each <button class="touch-btn"> is the larger invisible hit target;
    //    inner <span class="touch-btn-face"> renders the compact visible button.

    // 3a. CCW (hit: 68x64, visual face: 50x46)
    this.ccwBtn = el('button', 'touch-btn touch-dir-btn touch-dir-left');
    this.ccwBtn.type = 'button';
    this.ccwBtn.dataset.dir = '-1';
    this.ccwBtn.setAttribute('aria-label', '逆时针移动');
    const ccwFace = el('span', 'touch-btn-face touch-dir-face');
    const ccwIcon = el('span', 'touch-btn-svg touch-dir-svg');
    ccwIcon.innerHTML = ACTION_ICON_CCW;
    ccwFace.append(ccwIcon);
    this.ccwBtn.append(ccwFace);
    this.bindLeftDirButton(this.ccwBtn, -1);

    // 3b. CW (hit: 68x64, visual face: 50x46)
    this.cwBtn = el('button', 'touch-btn touch-dir-btn touch-dir-right');
    this.cwBtn.type = 'button';
    this.cwBtn.dataset.dir = '1';
    this.cwBtn.setAttribute('aria-label', '顺时针移动');
    const cwFace = el('span', 'touch-btn-face touch-dir-face');
    const cwIcon = el('span', 'touch-btn-svg touch-dir-svg');
    cwIcon.innerHTML = ACTION_ICON_CW;
    cwFace.append(cwIcon);
    this.cwBtn.append(cwFace);
    this.bindLeftDirButton(this.cwBtn, 1);

    // 3c. Bottom of Arc: Weapon 1 - weaponA (hit: 66x66, visual face: 46x46)
    this.weaponABtn = el('button', 'touch-btn touch-weapon-btn touch-weapon-a is-empty-slot');
    this.weaponABtn.type = 'button';
    this.weaponABtn.setAttribute('aria-label', '武器1');
    const weaponAFace = el('span', 'touch-btn-face touch-weapon-face');
    this.weaponAIconWrap = el('span', 'touch-btn-svg touch-weapon-svg');
    this.weaponAIconWrap.innerHTML = EMPTY_WEAPON_SLOT_SVG;
    this.lastWeaponARenderKey = '__empty__';
    weaponAFace.append(this.weaponAIconWrap);
    this.weaponABtn.append(weaponAFace);
    this.bindWeaponHoldButton(
      'weaponA',
      this.weaponABtn,
      () => this.weaponAPointerId,
      (id) => {
        this.weaponAPointerId = id;
      },
      () => this.weaponAActiveWidget,
      (w) => {
        this.weaponAActiveWidget = w;
      },
      () => this.weaponAFiringSlot,
      (slot) => {
        this.weaponAFiringSlot = slot;
      },
      () => this.weaponBPointerId,
      () => this.weaponBActiveWidget
    );

    // 3d. Middle of Arc: Weapon 2 - weaponB (hit: 66x66, visual face: 46x46)
    this.weaponBBtn = el('button', 'touch-btn touch-weapon-btn touch-weapon-b is-empty-slot');
    this.weaponBBtn.type = 'button';
    this.weaponBBtn.setAttribute('aria-label', '武器2');
    const weaponBFace = el('span', 'touch-btn-face touch-weapon-face');
    this.weaponBIconWrap = el('span', 'touch-btn-svg touch-weapon-svg');
    this.weaponBIconWrap.innerHTML = EMPTY_WEAPON_SLOT_SVG;
    this.lastWeaponBRenderKey = '__empty__';
    weaponBFace.append(this.weaponBIconWrap);
    this.weaponBBtn.append(weaponBFace);
    this.bindWeaponHoldButton(
      'weaponB',
      this.weaponBBtn,
      () => this.weaponBPointerId,
      (id) => {
        this.weaponBPointerId = id;
      },
      () => this.weaponBActiveWidget,
      (w) => {
        this.weaponBActiveWidget = w;
      },
      () => this.weaponBFiringSlot,
      (slot) => {
        this.weaponBFiringSlot = slot;
      },
      () => this.weaponAPointerId,
      () => this.weaponAActiveWidget
    );

    // 3e. Jump - Central-Right Thumb Anchor (hit: 70x70, visual face: 50x50)
    this.jumpBtn = el('button', 'touch-btn touch-btn-jump touch-jump-btn');
    this.jumpBtn.type = 'button';
    this.jumpBtn.setAttribute('aria-label', '跳跃');
    const jumpFace = el('span', 'touch-btn-face touch-jump-face');
    const jumpIcon = el('span', 'touch-btn-svg touch-jump-svg');
    jumpIcon.innerHTML = ACTION_ICON_JUMP;
    jumpFace.append(jumpIcon);
    this.jumpBtn.append(jumpFace);
    this.bindJumpButton();

    // 3f. Dash - Tucked Lower-Right Below Jump (hit: 68x68, visual face: 48x48; radial cooldown + ready pop)
    this.dashBtn = el('button', 'touch-btn touch-btn-dash touch-dash-btn is-ready');
    this.dashBtn.type = 'button';
    this.dashBtn.setAttribute('aria-label', '冲刺');
    const dashFace = el('span', 'touch-btn-face touch-dash-face');
    const dashIcon = el('span', 'touch-btn-svg touch-dash-svg');
    dashIcon.innerHTML = ACTION_ICON_DASH;
    this.dashCdOverlay = el('div', 'touch-dash-cd-overlay');
    this.dashCdText = el('span', 'touch-dash-cd-text', '');
    dashFace.append(dashIcon, this.dashCdOverlay, this.dashCdText);
    this.dashBtn.append(dashFace);
    this.bindOneShotButton(
      this.dashBtn,
      () => this.dashPointerId,
      (id) => {
        this.dashPointerId = id;
      },
      () => {
        this.engine.triggerTouchDash();
      }
    );

    // 3g. Tactical Skill - Top of Arc (hit: 66x66, visual face: 46x46; numeric countdown ONLY while cooling down)
    this.skillBtn = el('button', 'touch-btn touch-btn-skill touch-skill-btn is-ready');
    this.skillBtn.type = 'button';
    this.skillBtn.setAttribute('aria-label', '技能');
    const skillFace = el('span', 'touch-btn-face touch-skill-face');
    const skillIcon = el('span', 'touch-btn-svg touch-skill-svg');
    skillIcon.innerHTML = ACTION_ICON_SKILL;
    this.skillCdOverlay = el('div', 'touch-skill-cd-overlay');
    this.skillCdText = el('span', 'touch-skill-cd-text', '');
    skillFace.append(skillIcon, this.skillCdOverlay, this.skillCdText);
    this.skillBtn.append(skillFace);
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

    // 3h. Contextual Interact Icon Button (hit: 66x66, visual face: 46x46)
    this.pickupBtn = el('button', 'touch-btn touch-pickup-btn is-poi-pickup is-hidden');
    this.pickupBtn.type = 'button';
    this.pickupBtn.setAttribute('aria-label', '交互');
    const pickupFace = el('span', 'touch-btn-face touch-pickup-face');
    this.pickupIconWrap = el('span', 'touch-btn-svg touch-pickup-svg');
    this.pickupIconWrap.innerHTML = getInteractSvgIcon('pickup');
    this.lastInteractKind = 'pickup';
    pickupFace.append(this.pickupIconWrap);
    this.pickupBtn.append(pickupFace);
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

    // Wrap every widget in an independently positioned container
    this.widgetWraps = {
      ccw: this.createWidgetWrap('ccw', this.ccwBtn),
      cw: this.createWidgetWrap('cw', this.cwBtn),
      weaponA: this.createWidgetWrap('weaponA', this.weaponABtn),
      weaponB: this.createWidgetWrap('weaponB', this.weaponBBtn),
      skill: this.createWidgetWrap('skill', this.skillBtn),
      jump: this.createWidgetWrap('jump', this.jumpBtn),
      dash: this.createWidgetWrap('dash', this.dashBtn),
      pickup: this.createWidgetWrap('pickup', this.pickupBtn),
    };

    // 4. Floating Top Editor Toolbar (compact single-row fit for small mobile landscape screens)
    this.editorToolbar = el('div', 'touch-editor-toolbar is-hidden');
    this.editorToolbar.addEventListener('pointerdown', (e: PointerEvent) => {
      e.stopPropagation();
    });

    const toolbarRow = el('div', 'touch-editor-toolbar-row');

    const alignLeftBtn = el('button', 'touch-editor-btn', '左区对齐');
    alignLeftBtn.type = 'button';
    alignLeftBtn.addEventListener('click', () => {
      this.alignLeftHorizontal();
    });

    const alignRightBtn = el('button', 'touch-editor-btn', '弧形对齐');
    alignRightBtn.type = 'button';
    alignRightBtn.addEventListener('click', () => {
      this.alignRightCluster();
    });

    const swapWeaponsBtn = el('button', 'touch-editor-btn touch-editor-btn-accent', '互换武器');
    swapWeaponsBtn.type = 'button';
    swapWeaponsBtn.addEventListener('click', () => {
      this.toggleWeaponSlotsSwapped();
      this.showEditorToast('已互换武器1与武器2槽位');
    });

    const scaleGroup = el('div', 'touch-editor-scale-group');
    this.scaleLabel = el('span', 'touch-editor-scale-label', '武器1 100%');
    this.scaleSlider = el('input', 'touch-editor-scale-slider');
    this.scaleSlider.type = 'range';
    this.scaleSlider.min = String(Math.round(MIN_SCALE * 100));
    this.scaleSlider.max = String(Math.round(MAX_SCALE * 100));
    this.scaleSlider.step = '1';
    this.scaleSlider.value = '100';
    this.scaleSlider.setAttribute('aria-label', '按键缩放比例');
    this.scaleSlider.addEventListener('input', this.handleScaleInput);
    this.scaleSlider.addEventListener('change', this.handleScaleCommit);
    scaleGroup.append(this.scaleLabel, this.scaleSlider);

    const resetBtn = el('button', 'touch-editor-btn touch-editor-btn-warn', '恢复默认');
    resetBtn.type = 'button';
    resetBtn.addEventListener('click', () => {
      this.resetLayoutToDefault();
    });

    const saveBtn = el('button', 'touch-editor-btn touch-editor-btn-primary', '保存返回');
    saveBtn.type = 'button';
    saveBtn.addEventListener('click', () => {
      this.closeLayoutEditor();
    });

    toolbarRow.append(
      alignLeftBtn,
      alignRightBtn,
      swapWeaponsBtn,
      scaleGroup,
      resetBtn,
      saveBtn
    );
    this.editorToolbar.appendChild(toolbarRow);

    // 5. Editor Toast Pill
    this.editorToast = el('div', 'touch-editor-toast is-hidden');

    // Assemble overlay
    this.overlay.append(
      this.editorBackdrop,
      this.alignGuideH,
      this.alignGuideV,
      this.widgetWraps.ccw,
      this.widgetWraps.cw,
      this.widgetWraps.pickup,
      this.widgetWraps.weaponA,
      this.widgetWraps.weaponB,
      this.widgetWraps.skill,
      this.widgetWraps.dash,
      this.widgetWraps.jump,
      this.editorToolbar,
      this.editorToast
    );
    root.appendChild(this.overlay);

    // Apply loaded layout coordinates & responsive scale
    this.applyAllWidgetLayouts();
    this.selectEditorWidget(this.selectedWidgetId);

    // Global safety & responsive listeners
    window.addEventListener('blur', this.handleWindowBlur);
    window.addEventListener('resize', this.handleWindowResize);
    window.addEventListener('orientationchange', this.handleWindowResize);
    window.addEventListener('keydown', this.handleKeyDown);
    document.addEventListener('visibilitychange', this.handleVisibilityChange);
    if (this.coarseQuery && typeof this.coarseQuery.addEventListener === 'function') {
      this.coarseQuery.addEventListener('change', this.handlePointerMediaChange);
    }

    // Notify engine of initial touch mode & start lightweight 120ms HUD sync loop
    this.notifyEngineTouchMode();
    this.syncUi();
    this.syncTimerId = window.setInterval(this.syncUi, 120);
  }

  // ==========================================================================
  // Public API
  // ==========================================================================

  public isTouchModeActive(): boolean {
    return this.forceShow || this.isTouchDevice;
  }

  public setForceShow(force: boolean): void {
    this.forceShow = force;
    this.notifyEngineTouchMode();
    this.syncUi();
  }

  public isForceShow(): boolean {
    return this.forceShow;
  }

  public isWeaponSlotsSwapped(): boolean {
    return this.swapWeaponSlots;
  }

  public toggleWeaponSlotsSwapped(): boolean {
    this.swapWeaponSlots = !this.swapWeaponSlots;
    this.saveLayout();
    this.refreshWeaponButtonsVisuals();
    this.syncScaleSliderUi();
    return this.swapWeaponSlots;
  }

  public isLayoutEditorOpen(): boolean {
    return this.editorOpen;
  }

  public openLayoutEditor(onClose?: () => void): void {
    this.editorOnClose = onClose ?? null;
    if (this.editorOpen) {
      return;
    }

    this.editorOpen = true;
    this.releaseAllInputs();

    // Sync latest HUD weapon state so editor preview shows current equipped weapons
    const latestHud = this.engine.getTouchHudState();
    this.syncWeaponStateFromHud(latestHud);

    // Ensure overlay and all 8 widgets are visible during editing (even on desktop / paused)
    this.overlay.classList.remove('is-hidden');
    this.overlay.classList.add('is-visible', 'is-editing');
    this.editorBackdrop.classList.remove('is-hidden');
    this.editorToolbar.classList.remove('is-hidden');

    // Force-preview contextual interact button so user can position & resize it
    this.setInteractVisual('pickup');
    this.pickupBtn.classList.remove('is-hidden');
    this.pickupBtn.classList.add('is-editor-preview');
    this.widgetWraps.pickup.classList.remove('is-widget-hidden');

    this.applyAllWidgetLayouts();
    this.selectEditorWidget(this.selectedWidgetId);
    this.hideAlignGuides();
  }

  public closeLayoutEditor(): void {
    if (!this.editorOpen) {
      return;
    }

    this.finishDrag();
    this.saveLayout();
    this.editorOpen = false;

    this.overlay.classList.remove('is-editing');
    this.editorBackdrop.classList.add('is-hidden');
    this.editorToolbar.classList.add('is-hidden');
    this.pickupBtn.classList.remove('is-editor-preview');
    this.hideAlignGuides();
    this.clearSnapPartnerHighlights();

    if (this.toastTimerId !== null) {
      window.clearTimeout(this.toastTimerId);
      this.toastTimerId = null;
    }
    this.editorToast.classList.add('is-hidden');
    this.editorToast.classList.remove('is-visible');

    // Restore normal gameplay visibility & dynamic interact state
    this.isVisible = !this.isVisible;
    this.syncUi();

    const cb = this.editorOnClose;
    this.editorOnClose = null;
    if (cb) {
      cb();
    }
  }

  public resetLayoutToDefault(): void {
    this.layout = createDefaultLayout();
    this.swapWeaponSlots = false;
    this.applyAllWidgetLayouts();
    this.refreshWeaponButtonsVisuals();
    this.saveLayout();
    this.syncScaleSliderUi();
    this.hideAlignGuides();
    if (this.editorOpen) {
      this.showEditorToast('已恢复默认键位');
    }
  }

  public destroy(): void {
    if (this.syncTimerId !== null) {
      window.clearInterval(this.syncTimerId);
      this.syncTimerId = null;
    }
    if (this.guideFlashTimerId !== null) {
      window.clearTimeout(this.guideFlashTimerId);
      this.guideFlashTimerId = null;
    }
    if (this.toastTimerId !== null) {
      window.clearTimeout(this.toastTimerId);
      this.toastTimerId = null;
    }
    if (this.dashReadyPopTimerId !== null) {
      window.clearTimeout(this.dashReadyPopTimerId);
      this.dashReadyPopTimerId = null;
    }
    window.removeEventListener('blur', this.handleWindowBlur);
    window.removeEventListener('resize', this.handleWindowResize);
    window.removeEventListener('orientationchange', this.handleWindowResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    document.removeEventListener('visibilitychange', this.handleVisibilityChange);
    if (this.coarseQuery && typeof this.coarseQuery.removeEventListener === 'function') {
      this.coarseQuery.removeEventListener('change', this.handlePointerMediaChange);
    }
    this.finishDrag();
    this.releaseAllInputs();
    this.editorOpen = false;
    this.editorOnClose = null;
    this.lastNotifiedTouchMode = false;
    this.engine.setTouchControlsActive(false);
    document.body.classList.remove('has-touch-controls');
    this.overlay.remove();
  }

  // ==========================================================================
  // Widget Creation & Layout Persistence
  // ==========================================================================

  private createWidgetWrap(
    id: TouchWidgetId,
    buttonEl: HTMLElement
  ): HTMLDivElement {
    const wrap = el('div', `touch-widget-item touch-widget-${id}`);
    wrap.dataset.widgetId = id;
    wrap.appendChild(buttonEl);

    wrap.addEventListener('contextmenu', this.preventDefault);
    wrap.addEventListener('pointerdown', (e: PointerEvent) => {
      this.handleEditorPointerDown(id, wrap, e);
    });
    wrap.addEventListener('pointermove', (e: PointerEvent) => {
      this.handleEditorPointerMove(id, e);
    });
    const endDrag = (e: PointerEvent): void => {
      this.handleEditorPointerUp(id, wrap, e);
    };
    wrap.addEventListener('pointerup', endDrag);
    wrap.addEventListener('pointercancel', endDrag);
    wrap.addEventListener('lostpointercapture', endDrag);

    return wrap;
  }

  private loadPersistedLayout(): PersistedTouchLayout {
    const defaults = createDefaultLayout();
    try {
      if (typeof window === 'undefined' || !window.localStorage) {
        return { widgets: defaults, swapWeaponSlots: false };
      }
      const raw = window.localStorage.getItem(LAYOUT_STORAGE_KEY);
      if (!raw) {
        return { widgets: defaults, swapWeaponSlots: false };
      }
      const parsed = JSON.parse(raw) as Partial<{
        widgets: Partial<Record<TouchWidgetId, Partial<TouchWidgetLayout>>>;
        swapWeaponSlots: unknown;
      }>;
      if (!parsed || typeof parsed !== 'object') {
        return { widgets: defaults, swapWeaponSlots: false };
      }

      const sourceWidgets =
        parsed.widgets && typeof parsed.widgets === 'object' ? parsed.widgets : null;
      const result = createDefaultLayout();
      if (sourceWidgets) {
        for (const id of WIDGET_IDS) {
          const entry = sourceWidgets[id];
          if (!entry || typeof entry !== 'object') continue;
          const xPct = Number(entry.xPct);
          const yPct = Number(entry.yPct);
          const scale = Number(entry.scale);
          result[id] = {
            xPct: Number.isFinite(xPct)
              ? round2(clamp(xPct, MIN_X_PCT, MAX_X_PCT))
              : defaults[id].xPct,
            yPct: Number.isFinite(yPct)
              ? round2(clamp(yPct, MIN_Y_PCT, MAX_Y_PCT))
              : defaults[id].yPct,
            scale: Number.isFinite(scale)
              ? round2(clamp(scale, MIN_SCALE, MAX_SCALE))
              : defaults[id].scale,
          };
        }
      }
      return {
        widgets: result,
        swapWeaponSlots: Boolean(parsed.swapWeaponSlots),
      };
    } catch {
      return { widgets: defaults, swapWeaponSlots: false };
    }
  }

  private saveLayout(): void {
    try {
      if (typeof window === 'undefined' || !window.localStorage) return;
      const payload: PersistedTouchLayout = {
        widgets: this.layout,
        swapWeaponSlots: this.swapWeaponSlots,
      };
      window.localStorage.setItem(LAYOUT_STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota or private-mode failures
    }
  }

  private getViewportSize(): { vw: number; vh: number } {
    const vw = Math.max(320, typeof window !== 'undefined' ? window.innerWidth || 1280 : 1280);
    const vh = Math.max(240, typeof window !== 'undefined' ? window.innerHeight || 720 : 720);
    return { vw, vh };
  }

  private getResponsiveScale(): number {
    const { vw, vh } = this.getViewportSize();
    if (vw <= 680 || vh <= 370) return 0.88;
    if (vw <= 860 || vh <= 460) return 0.94;
    return 1.0;
  }

  private getWidgetPixelSize(id: TouchWidgetId): { w: number; h: number } {
    const meta = WIDGET_META[id];
    const effScale = this.layout[id].scale * this.getResponsiveScale();
    return {
      w: meta.baseWidth * effScale,
      h: meta.baseHeight * effScale,
    };
  }

  private getWidgetHitPixelSize(id: TouchWidgetId): { w: number; h: number } {
    const meta = WIDGET_META[id];
    const effScale = this.layout[id].scale * this.getResponsiveScale();
    return {
      w: meta.hitWidth * effScale,
      h: meta.hitHeight * effScale,
    };
  }

  private getWidgetDisplayName(id: TouchWidgetId): string {
    if (id === 'weaponA') {
      return this.swapWeaponSlots ? '武器1(槽2)' : '武器1';
    }
    if (id === 'weaponB') {
      return this.swapWeaponSlots ? '武器2(槽1)' : '武器2';
    }
    return WIDGET_META[id].displayName;
  }

  private applyWidgetLayout(id: TouchWidgetId): void {
    const cfg = this.layout[id];
    const wrap = this.widgetWraps[id];
    const effectiveScale = round2(cfg.scale * this.getResponsiveScale());
    wrap.style.left = `${cfg.xPct}%`;
    wrap.style.top = `${cfg.yPct}%`;
    wrap.style.transform = `translate(-50%, -50%) scale(${effectiveScale})`;
  }

  private applyAllWidgetLayouts(): void {
    for (const id of WIDGET_IDS) {
      this.applyWidgetLayout(id);
    }
  }

  // ==========================================================================
  // Layout Editor: Selection, Free Drag, Magnetic Snap & Group Alignment
  // ==========================================================================

  private selectEditorWidget(id: TouchWidgetId): void {
    this.selectedWidgetId = id;
    for (const wid of WIDGET_IDS) {
      this.widgetWraps[wid].classList.toggle('is-selected', wid === id);
    }
    this.syncScaleSliderUi();
  }

  private syncScaleSliderUi(): void {
    const id = this.selectedWidgetId;
    const pct = Math.round(this.layout[id].scale * 100);
    this.scaleSlider.value = String(pct);
    this.scaleLabel.textContent = `${this.getWidgetDisplayName(id)} ${pct}%`;
  }

  private readonly handleScaleInput = (): void => {
    const pct = clamp(Number(this.scaleSlider.value) || 100, MIN_SCALE * 100, MAX_SCALE * 100);
    const id = this.selectedWidgetId;
    this.layout[id].scale = round2(pct / 100);
    this.applyWidgetLayout(id);
    this.scaleLabel.textContent = `${this.getWidgetDisplayName(id)} ${Math.round(pct)}%`;
  };

  private readonly handleScaleCommit = (): void => {
    this.saveLayout();
  };

  private handleEditorPointerDown(
    id: TouchWidgetId,
    wrap: HTMLDivElement,
    e: PointerEvent
  ): void {
    if (!this.editorOpen) return;
    e.preventDefault();
    e.stopPropagation();

    this.selectEditorWidget(id);

    if (this.dragPointerId !== null && this.dragPointerId !== e.pointerId) {
      return;
    }

    const { vw, vh } = this.getViewportSize();
    const curX = (this.layout[id].xPct / 100) * vw;
    const curY = (this.layout[id].yPct / 100) * vh;

    this.dragWidgetId = id;
    this.dragPointerId = e.pointerId;
    this.dragOffsetX = curX - e.clientX;
    this.dragOffsetY = curY - e.clientY;

    wrap.classList.add('is-dragging');
    safeCapture(wrap, e.pointerId);
  }

  private handleEditorPointerMove(id: TouchWidgetId, e: PointerEvent): void {
    if (!this.editorOpen) return;
    if (this.dragWidgetId !== id || this.dragPointerId !== e.pointerId) return;
    e.preventDefault();
    e.stopPropagation();

    const { vw, vh } = this.getViewportSize();
    const minPxX = (MIN_X_PCT / 100) * vw;
    const maxPxX = (MAX_X_PCT / 100) * vw;
    const minPxY = (MIN_Y_PCT / 100) * vh;
    const maxPxY = (MAX_Y_PCT / 100) * vh;

    const rawX = clamp(e.clientX + this.dragOffsetX, minPxX, maxPxX);
    const rawY = clamp(e.clientY + this.dragOffsetY, minPxY, maxPxY);

    // Smart magnetic alignment snap against all other widgets + screen center guides
    let snappedX = rawX;
    let snappedY = rawY;
    let bestDx = SNAP_THRESHOLD_PX + 1;
    let bestDy = SNAP_THRESHOLD_PX + 1;
    let snapGuideX: number | null = null;
    let snapGuideY: number | null = null;
    const snapPartners = new Set<TouchWidgetId>();

    // Screen center guides
    const screenMidX = vw * 0.5;
    const screenMidY = vh * 0.5;
    if (Math.abs(rawX - screenMidX) <= SNAP_THRESHOLD_PX) {
      bestDx = Math.abs(rawX - screenMidX);
      snappedX = screenMidX;
      snapGuideX = screenMidX;
    }
    if (Math.abs(rawY - screenMidY) <= SNAP_THRESHOLD_PX) {
      bestDy = Math.abs(rawY - screenMidY);
      snappedY = screenMidY;
      snapGuideY = screenMidY;
    }

    // Other widget centers
    for (const otherId of WIDGET_IDS) {
      if (otherId === id) continue;
      const otherX = (this.layout[otherId].xPct / 100) * vw;
      const otherY = (this.layout[otherId].yPct / 100) * vh;

      const dx = Math.abs(rawX - otherX);
      if (dx <= SNAP_THRESHOLD_PX && dx < bestDx) {
        bestDx = dx;
        snappedX = otherX;
        snapGuideX = otherX;
      }

      const dy = Math.abs(rawY - otherY);
      if (dy <= SNAP_THRESHOLD_PX && dy < bestDy) {
        bestDy = dy;
        snappedY = otherY;
        snapGuideY = otherY;
      }
    }

    // Highlight every widget aligned on the active snapped axis
    for (const otherId of WIDGET_IDS) {
      if (otherId === id) continue;
      const otherX = (this.layout[otherId].xPct / 100) * vw;
      const otherY = (this.layout[otherId].yPct / 100) * vh;
      if (
        (snapGuideX !== null && Math.abs(otherX - snapGuideX) < 1.5) ||
        (snapGuideY !== null && Math.abs(otherY - snapGuideY) < 1.5)
      ) {
        snapPartners.add(otherId);
      }
    }

    this.layout[id].xPct = round2(clamp((snappedX / vw) * 100, MIN_X_PCT, MAX_X_PCT));
    this.layout[id].yPct = round2(clamp((snappedY / vh) * 100, MIN_Y_PCT, MAX_Y_PCT));
    this.applyWidgetLayout(id);

    this.showAlignGuides(snapGuideX, snapGuideY);
    for (const wid of WIDGET_IDS) {
      this.widgetWraps[wid].classList.toggle('is-snap-partner', snapPartners.has(wid));
    }
  }

  private handleEditorPointerUp(
    id: TouchWidgetId,
    wrap: HTMLDivElement,
    e: PointerEvent
  ): void {
    if (this.dragWidgetId !== id || this.dragPointerId !== e.pointerId) return;
    e.preventDefault();
    e.stopPropagation();

    safeRelease(wrap, e.pointerId);
    wrap.classList.remove('is-dragging');
    this.dragWidgetId = null;
    this.dragPointerId = null;
    this.hideAlignGuides();
    this.clearSnapPartnerHighlights();
    this.saveLayout();
  }

  private finishDrag(): void {
    if (this.dragWidgetId !== null) {
      const wrap = this.widgetWraps[this.dragWidgetId];
      if (this.dragPointerId !== null) {
        safeRelease(wrap, this.dragPointerId);
      }
      wrap.classList.remove('is-dragging');
    }
    this.dragWidgetId = null;
    this.dragPointerId = null;
    this.clearSnapPartnerHighlights();
  }

  private clearSnapPartnerHighlights(): void {
    for (const wid of WIDGET_IDS) {
      this.widgetWraps[wid].classList.remove('is-snap-partner');
    }
  }

  private showAlignGuides(guideX: number | null, guideY: number | null): void {
    if (this.guideFlashTimerId !== null) {
      window.clearTimeout(this.guideFlashTimerId);
      this.guideFlashTimerId = null;
    }
    if (guideX !== null) {
      this.alignGuideV.style.left = `${Math.round(guideX)}px`;
      this.alignGuideV.classList.remove('is-hidden');
    } else {
      this.alignGuideV.classList.add('is-hidden');
    }

    if (guideY !== null) {
      this.alignGuideH.style.top = `${Math.round(guideY)}px`;
      this.alignGuideH.classList.remove('is-hidden');
    } else {
      this.alignGuideH.classList.add('is-hidden');
    }
  }

  private flashAlignGuides(guideX: number | null, guideY: number | null): void {
    this.showAlignGuides(guideX, guideY);
    this.guideFlashTimerId = window.setTimeout(() => {
      this.guideFlashTimerId = null;
      this.hideAlignGuides();
    }, 680);
  }

  private hideAlignGuides(): void {
    if (this.guideFlashTimerId !== null) {
      window.clearTimeout(this.guideFlashTimerId);
      this.guideFlashTimerId = null;
    }
    this.alignGuideH.classList.add('is-hidden');
    this.alignGuideV.classList.add('is-hidden');
  }

  private showEditorToast(message: string): void {
    this.editorToast.textContent = message;
    this.editorToast.classList.remove('is-hidden');
    this.editorToast.classList.add('is-visible');
    if (this.toastTimerId !== null) {
      window.clearTimeout(this.toastTimerId);
    }
    this.toastTimerId = window.setTimeout(() => {
      this.toastTimerId = null;
      this.editorToast.classList.remove('is-visible');
      this.editorToast.classList.add('is-hidden');
    }, 1800);
  }

  private alignLeftHorizontal(): void {
    const { vw, vh } = this.getViewportSize();
    const avgY = round2(
      clamp((this.layout.ccw.yPct + this.layout.cw.yPct) * 0.5, MIN_Y_PCT + 4, MAX_Y_PCT - 4)
    );

    const hitCcw = this.getWidgetHitPixelSize('ccw');
    const hitCw = this.getWidgetHitPixelSize('cw');
    const visCcw = this.getWidgetPixelSize('ccw');
    const minHitGapPx = Math.max(8, Math.round(vw * 0.01));
    const minDxPct = ((hitCcw.w * 0.5 + hitCw.w * 0.5 + minHitGapPx) / vw) * 100;
    const idealDxPct = Math.max(minDxPct, 10.0);
    const maxComfortDxPct = Math.max(idealDxPct * 1.4, 15.0);

    const curDx = this.layout.cw.xPct - this.layout.ccw.xPct;
    let leftX = this.layout.ccw.xPct;
    let rightX = this.layout.cw.xPct;

    if (curDx < minDxPct || curDx > maxComfortDxPct) {
      const half = idealDxPct * 0.5;
      const rawMid = (this.layout.ccw.xPct + this.layout.cw.xPct) * 0.5;
      const minMid = Math.max(MIN_X_PCT + 1.5, ((visCcw.w * 0.5 + 14) / vw) * 100) + half;
      const maxMid = MAX_X_PCT - 1.5 - half;
      const midX = clamp(rawMid, minMid, Math.max(minMid, maxMid));
      leftX = midX - half;
      rightX = midX + half;
    }

    this.layout.ccw.xPct = round2(clamp(leftX, MIN_X_PCT, MAX_X_PCT));
    this.layout.ccw.yPct = avgY;
    this.layout.cw.xPct = round2(clamp(rightX, MIN_X_PCT, MAX_X_PCT));
    this.layout.cw.yPct = avgY;

    this.applyWidgetLayout('ccw');
    this.applyWidgetLayout('cw');
    this.saveLayout();
    this.flashAlignGuides(null, (avgY / 100) * vh);
    this.showEditorToast('左侧方向键已水平对齐');
  }

  private alignRightCluster(): void {
    const { vw, vh } = this.getViewportSize();

    // Exact radial geometry around Jump's current position (in % of viewport):
    // - dash lower-right (+6.0% x, +15.0% y)
    // - weaponA lower-left (-9.7% x, +7.0% y)
    // - weaponB upper-left (-6.2% x, -15.0% y)
    // - skill directly above (0% x, -29.0% y)
    // - pickup cleanly left of weaponA (-18.4% x, +8.5% y)
    const DASH_DX = 6.0;
    const DASH_DY = 15.0;
    const WEAPON_A_DX = -9.7;
    const WEAPON_A_DY = 7.0;
    const WEAPON_B_DX = -6.2;
    const WEAPON_B_DY = -15.0;
    const SKILL_DX = 0.0;
    const SKILL_DY = -29.0;
    const PICKUP_DX = -18.4;
    const PICKUP_DY = 8.5;

    const visDash = this.getWidgetPixelSize('dash');
    const visSkill = this.getWidgetPixelSize('skill');
    const visPickup = this.getWidgetPixelSize('pickup');

    const minSafeEdgeX = (px: number): number => Math.max(MIN_X_PCT, ((px * 0.5 + 8) / vw) * 100);
    const maxSafeEdgeX = (px: number): number =>
      Math.min(MAX_X_PCT, 100 - ((px * 0.5 + 8) / vw) * 100);
    const minSafeEdgeY = (px: number): number => Math.max(MIN_Y_PCT, ((px * 0.5 + 8) / vh) * 100);
    const maxSafeEdgeY = (px: number): number =>
      Math.min(MAX_Y_PCT, 100 - ((px * 0.5 + 8) / vh) * 100);

    const minJumpX = Math.max(minSafeEdgeX(visPickup.w) - PICKUP_DX, 55.0);
    const maxJumpX = maxSafeEdgeX(visDash.w) - DASH_DX;
    const minJumpY = minSafeEdgeY(visSkill.h) - SKILL_DY;
    const maxJumpY = maxSafeEdgeY(visDash.h) - DASH_DY;

    const anchorJumpX = round2(
      clamp(this.layout.jump.xPct, minJumpX, Math.max(minJumpX, maxJumpX))
    );
    const anchorJumpY = round2(
      clamp(this.layout.jump.yPct, minJumpY, Math.max(minJumpY, maxJumpY))
    );

    const clampX = (xPct: number): number => round2(clamp(xPct, MIN_X_PCT, MAX_X_PCT));
    const clampY = (yPct: number): number => round2(clamp(yPct, MIN_Y_PCT, MAX_Y_PCT));

    this.layout.jump.xPct = anchorJumpX;
    this.layout.jump.yPct = anchorJumpY;
    this.layout.dash.xPct = clampX(anchorJumpX + DASH_DX);
    this.layout.dash.yPct = clampY(anchorJumpY + DASH_DY);
    this.layout.weaponA.xPct = clampX(anchorJumpX + WEAPON_A_DX);
    this.layout.weaponA.yPct = clampY(anchorJumpY + WEAPON_A_DY);
    this.layout.weaponB.xPct = clampX(anchorJumpX + WEAPON_B_DX);
    this.layout.weaponB.yPct = clampY(anchorJumpY + WEAPON_B_DY);
    this.layout.skill.xPct = clampX(anchorJumpX + SKILL_DX);
    this.layout.skill.yPct = clampY(anchorJumpY + SKILL_DY);
    this.layout.pickup.xPct = clampX(anchorJumpX + PICKUP_DX);
    this.layout.pickup.yPct = clampY(anchorJumpY + PICKUP_DY);

    this.applyAllWidgetLayouts();
    this.saveLayout();
    this.flashAlignGuides((anchorJumpX / 100) * vw, (anchorJumpY / 100) * vh);
    this.showEditorToast('右侧已对齐为跳跃中心弧形布局');
  }

  // ==========================================================================
  // Device Detection & Global Listeners
  // ==========================================================================

  private detectTouchDevice(): boolean {
    const coarse = this.coarseQuery ? this.coarseQuery.matches : false;
    const maxTouch =
      typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0;
    return coarse || maxTouch;
  }

  private notifyEngineTouchMode(): void {
    const active = this.isTouchModeActive();
    if (this.lastNotifiedTouchMode !== active) {
      this.lastNotifiedTouchMode = active;
      this.engine.setTouchControlsActive(active);
    }
  }

  private readonly preventDefault = (e: Event): void => {
    e.preventDefault();
  };

  private readonly handlePointerMediaChange = (): void => {
    this.isTouchDevice = this.detectTouchDevice();
    this.notifyEngineTouchMode();
    this.syncUi();
  };

  private readonly handleWindowBlur = (): void => {
    this.releaseAllInputs();
  };

  private readonly handleWindowResize = (): void => {
    this.applyAllWidgetLayouts();
  };

  private readonly handleKeyDown = (e: KeyboardEvent): void => {
    if (this.editorOpen && e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      this.closeLayoutEditor();
    }
  };

  private readonly handleVisibilityChange = (): void => {
    if (document.hidden) {
      this.releaseAllInputs();
    }
  };

  // ==========================================================================
  // Left-Thumb Slide-Between-CCW-and-CW (Live Outer Hitbox Rect Hit-Testing)
  // ==========================================================================

  private computeSlideDir(clientX: number, clientY: number): -1 | 1 {
    const ccwRect = this.ccwBtn.getBoundingClientRect();
    const cwRect = this.cwBtn.getBoundingClientRect();
    const pad = 4;

    const inCcw =
      clientX >= ccwRect.left - pad &&
      clientX <= ccwRect.right + pad &&
      clientY >= ccwRect.top - pad &&
      clientY <= ccwRect.bottom + pad;
    const inCw =
      clientX >= cwRect.left - pad &&
      clientX <= cwRect.right + pad &&
      clientY >= cwRect.top - pad &&
      clientY <= cwRect.bottom + pad;

    if (inCcw && !inCw) return -1;
    if (inCw && !inCcw) return 1;

    const ccwCx = ccwRect.left + ccwRect.width * 0.5;
    const ccwCy = ccwRect.top + ccwRect.height * 0.5;
    const cwCx = cwRect.left + cwRect.width * 0.5;
    const cwCy = cwRect.top + cwRect.height * 0.5;

    const dCcw = (clientX - ccwCx) ** 2 + (clientY - ccwCy) ** 2;
    const dCw = (clientX - cwCx) ** 2 + (clientY - cwCy) ** 2;
    return dCcw <= dCw ? -1 : 1;
  }

  private setLeftDir(dir: -1 | 0 | 1): void {
    if (this.leftActiveDir === dir) return;
    this.leftActiveDir = dir;
    this.ccwBtn.classList.toggle('is-active', dir === -1);
    this.cwBtn.classList.toggle('is-active', dir === 1);
    this.engine.setTouchMoveDir(dir);
  }

  private bindLeftDirButton(btn: HTMLButtonElement, initialDir: -1 | 1): void {
    btn.addEventListener('contextmenu', this.preventDefault);

    btn.addEventListener('pointerdown', (e: PointerEvent) => {
      if (this.editorOpen) return;
      e.preventDefault();
      e.stopPropagation();
      if (this.leftPointerId !== null && this.leftPointerId !== e.pointerId) {
        return;
      }
      this.leftPointerId = e.pointerId;
      this.leftCaptureEl = btn;
      safeCapture(btn, e.pointerId);
      this.setLeftDir(initialDir);
    });

    btn.addEventListener('pointermove', (e: PointerEvent) => {
      if (this.editorOpen) return;
      if (this.leftPointerId !== e.pointerId) return;
      e.preventDefault();
      e.stopPropagation();
      this.setLeftDir(this.computeSlideDir(e.clientX, e.clientY));
    });

    const release = (e: PointerEvent): void => {
      if (this.leftPointerId !== e.pointerId) return;
      e.preventDefault();
      e.stopPropagation();
      safeRelease(btn, e.pointerId);
      this.leftPointerId = null;
      this.leftCaptureEl = null;
      this.setLeftDir(0);
    };

    btn.addEventListener('pointerup', release);
    btn.addEventListener('pointercancel', release);
    btn.addEventListener('lostpointercapture', release);
  }

  // ==========================================================================
  // Right Cluster: Independent Multi-Touch Button Helpers & Dual-Weapon Fire
  // ==========================================================================

  private getSlotForWidget(widget: 'weaponA' | 'weaponB'): 0 | 1 {
    if (widget === 'weaponA') {
      return this.swapWeaponSlots ? 1 : 0;
    }
    return this.swapWeaponSlots ? 0 : 1;
  }

  private hasWeaponInSlot(slot: 0 | 1): boolean {
    if (!this.hasSyncedWeapons) {
      return slot === 0;
    }
    return slot === 0 ? this.weapon0Id !== null : this.weapon1Id !== null;
  }

  private computeWeaponSlideTarget(
    clientX: number,
    clientY: number,
    currentWidget: 'weaponA' | 'weaponB'
  ): 'weaponA' | 'weaponB' {
    const rectA = this.weaponABtn.getBoundingClientRect();
    const rectB = this.weaponBBtn.getBoundingClientRect();
    if (rectA.width <= 0 || rectA.height <= 0 || rectB.width <= 0 || rectB.height <= 0) {
      return currentWidget;
    }

    const pad = 4;
    const inA =
      clientX >= rectA.left - pad &&
      clientX <= rectA.right + pad &&
      clientY >= rectA.top - pad &&
      clientY <= rectA.bottom + pad;
    const inB =
      clientX >= rectB.left - pad &&
      clientX <= rectB.right + pad &&
      clientY >= rectB.top - pad &&
      clientY <= rectB.bottom + pad;

    if (inA && !inB) return 'weaponA';
    if (inB && !inA) return 'weaponB';
    if (inA && inB) {
      const aCx = rectA.left + rectA.width * 0.5;
      const aCy = rectA.top + rectA.height * 0.5;
      const bCx = rectB.left + rectB.width * 0.5;
      const bCy = rectB.top + rectB.height * 0.5;
      const dA = (clientX - aCx) ** 2 + (clientY - aCy) ** 2;
      const dB = (clientX - bCx) ** 2 + (clientY - bCy) ** 2;
      return dA <= dB ? 'weaponA' : 'weaponB';
    }
    return currentWidget;
  }

  private refreshWeaponActiveVisuals(): void {
    const aActive =
      this.weaponAActiveWidget === 'weaponA' || this.weaponBActiveWidget === 'weaponA';
    const bActive =
      this.weaponAActiveWidget === 'weaponB' || this.weaponBActiveWidget === 'weaponB';
    this.weaponABtn.classList.toggle('is-active', aActive);
    this.weaponBBtn.classList.toggle('is-active', bActive);
  }

  private syncWeaponEngineFire(): void {
    const slot0Active = this.weaponAFiringSlot === 0 || this.weaponBFiringSlot === 0;
    const slot1Active = this.weaponAFiringSlot === 1 || this.weaponBFiringSlot === 1;
    if (slot0Active !== this.engineWeaponFire0) {
      this.engineWeaponFire0 = slot0Active;
      this.engine.setTouchWeaponFire(0, slot0Active);
    }
    if (slot1Active !== this.engineWeaponFire1) {
      this.engineWeaponFire1 = slot1Active;
      this.engine.setTouchWeaponFire(1, slot1Active);
    }
  }

  private bindWeaponHoldButton(
    widget: 'weaponA' | 'weaponB',
    btn: HTMLButtonElement,
    getPointerId: () => number | null,
    setPointerId: (id: number | null) => void,
    getActiveWidget: () => 'weaponA' | 'weaponB' | null,
    setActiveWidget: (w: 'weaponA' | 'weaponB' | null) => void,
    getFiringSlot: () => 0 | 1 | null,
    setFiringSlot: (slot: 0 | 1 | null) => void,
    getOtherPointerId: () => number | null,
    getOtherActiveWidget: () => 'weaponA' | 'weaponB' | null
  ): void {
    btn.addEventListener('contextmenu', this.preventDefault);

    btn.addEventListener('pointerdown', (e: PointerEvent) => {
      if (this.editorOpen) return;
      e.preventDefault();
      e.stopPropagation();
      if (getPointerId() !== null && getPointerId() !== e.pointerId) return;

      const slot = this.getSlotForWidget(widget);
      if (!this.hasWeaponInSlot(slot)) return;

      setPointerId(e.pointerId);
      setActiveWidget(widget);
      setFiringSlot(slot);
      safeCapture(btn, e.pointerId);
      this.refreshWeaponActiveVisuals();
      this.syncWeaponEngineFire();
    });

    btn.addEventListener('pointermove', (e: PointerEvent) => {
      if (this.editorOpen) return;
      if (getPointerId() !== e.pointerId) return;
      const curWidget = getActiveWidget();
      if (!curWidget) return;
      e.preventDefault();
      e.stopPropagation();

      const nextWidget = this.computeWeaponSlideTarget(e.clientX, e.clientY, curWidget);
      if (nextWidget === curWidget) return;

      // Never steal the other weapon button if a second finger is holding it
      if (getOtherPointerId() !== null && getOtherActiveWidget() === nextWidget) {
        return;
      }

      const nextSlot = this.getSlotForWidget(nextWidget);
      if (!this.hasWeaponInSlot(nextSlot)) return;

      setActiveWidget(nextWidget);
      setFiringSlot(nextSlot);
      this.refreshWeaponActiveVisuals();
      this.syncWeaponEngineFire();
    });

    const release = (e: PointerEvent): void => {
      if (getPointerId() !== e.pointerId) return;
      e.preventDefault();
      e.stopPropagation();
      safeRelease(btn, e.pointerId);
      const prevSlot = getFiringSlot();
      setPointerId(null);
      setActiveWidget(null);
      setFiringSlot(null);
      this.refreshWeaponActiveVisuals();
      if (prevSlot !== null) {
        this.syncWeaponEngineFire();
      }
    };

    btn.addEventListener('pointerup', release);
    btn.addEventListener('pointercancel', release);
    btn.addEventListener('lostpointercapture', release);
  }

  private bindJumpButton(): void {
    const btn = this.jumpBtn;
    btn.addEventListener('contextmenu', this.preventDefault);

    btn.addEventListener('pointerdown', (e: PointerEvent) => {
      if (this.editorOpen) return;
      e.preventDefault();
      e.stopPropagation();
      if (this.jumpPointerId !== null && this.jumpPointerId !== e.pointerId) return;
      this.jumpPointerId = e.pointerId;
      this.jumpSlidToDash = false;
      safeCapture(btn, e.pointerId);
      btn.classList.add('is-active');
      this.engine.setTouchJump(true);
    });

    // Ergonomic thumb-flick: sliding thumb from Jump into Dash's live bounding rect
    // triggers Dash cleanly regardless of Dash's relative direction (above, below, or lower-right).
    btn.addEventListener('pointermove', (e: PointerEvent) => {
      if (this.editorOpen) return;
      if (this.jumpPointerId !== e.pointerId) return;
      e.preventDefault();
      e.stopPropagation();

      const jumpRect = btn.getBoundingClientRect();
      const dashRect = this.dashBtn.getBoundingClientRect();
      if (
        jumpRect.width <= 0 ||
        jumpRect.height <= 0 ||
        dashRect.width <= 0 ||
        dashRect.height <= 0
      ) {
        return;
      }

      const inJump =
        e.clientX >= jumpRect.left &&
        e.clientX <= jumpRect.right &&
        e.clientY >= jumpRect.top &&
        e.clientY <= jumpRect.bottom;
      const inDash =
        e.clientX >= dashRect.left &&
        e.clientX <= dashRect.right &&
        e.clientY >= dashRect.top &&
        e.clientY <= dashRect.bottom;

      let crossedIntoDash = false;
      if (inDash) {
        if (!inJump) {
          crossedIntoDash = true;
        } else {
          // When outer hitboxes slightly overlap, trigger Dash as soon as the thumb
          // crosses closer to Dash's center than Jump's center.
          const jumpCx = jumpRect.left + jumpRect.width * 0.5;
          const jumpCy = jumpRect.top + jumpRect.height * 0.5;
          const dashCx = dashRect.left + dashRect.width * 0.5;
          const dashCy = dashRect.top + dashRect.height * 0.5;
          const dJumpSq = (e.clientX - jumpCx) ** 2 + (e.clientY - jumpCy) ** 2;
          const dDashSq = (e.clientX - dashCx) ** 2 + (e.clientY - dashCy) ** 2;
          crossedIntoDash = dDashSq < dJumpSq;
        }
      }

      if (!this.jumpSlidToDash && crossedIntoDash && this.dashPointerId === null) {
        this.jumpSlidToDash = true;
        btn.classList.remove('is-active');
        this.engine.setTouchJump(false);
        this.dashBtn.classList.add('is-active');
        this.engine.triggerTouchDash();
      } else if (this.jumpSlidToDash && !inDash && this.dashPointerId === null) {
        this.dashBtn.classList.remove('is-active');
      }
    });

    const release = (e: PointerEvent): void => {
      if (this.jumpPointerId !== e.pointerId) return;
      e.preventDefault();
      e.stopPropagation();
      safeRelease(btn, e.pointerId);
      const slid = this.jumpSlidToDash;
      this.jumpPointerId = null;
      this.jumpSlidToDash = false;
      btn.classList.remove('is-active');
      if (this.dashPointerId === null) {
        this.dashBtn.classList.remove('is-active');
      }
      if (!slid) {
        this.engine.setTouchJump(false);
      }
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
      if (this.editorOpen) return;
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
      if (this.leftCaptureEl) {
        safeRelease(this.leftCaptureEl, this.leftPointerId);
      }
      this.leftPointerId = null;
      this.leftCaptureEl = null;
    }
    this.setLeftDir(0);

    if (this.weaponAPointerId !== null) {
      safeRelease(this.weaponABtn, this.weaponAPointerId);
      this.weaponAPointerId = null;
    }
    this.weaponAActiveWidget = null;
    this.weaponAFiringSlot = null;
    this.weaponABtn.classList.remove('is-active');

    if (this.weaponBPointerId !== null) {
      safeRelease(this.weaponBBtn, this.weaponBPointerId);
      this.weaponBPointerId = null;
    }
    this.weaponBActiveWidget = null;
    this.weaponBFiringSlot = null;
    this.weaponBBtn.classList.remove('is-active');

    this.engineWeaponFire0 = false;
    this.engineWeaponFire1 = false;
    this.engine.setTouchWeaponFire(0, false);
    this.engine.setTouchWeaponFire(1, false);

    if (this.jumpPointerId !== null) {
      safeRelease(this.jumpBtn, this.jumpPointerId);
      this.jumpPointerId = null;
    }
    this.jumpSlidToDash = false;
    this.jumpBtn.classList.remove('is-active');
    this.engine.setTouchJump(false);

    if (this.dashPointerId !== null) {
      safeRelease(this.dashBtn, this.dashPointerId);
      this.dashPointerId = null;
    }
    this.dashBtn.classList.remove('is-active');

    if (this.skillPointerId !== null) {
      safeRelease(this.skillBtn, this.skillPointerId);
      this.skillPointerId = null;
    }
    this.skillBtn.classList.remove('is-active');

    if (this.pickupPointerId !== null) {
      safeRelease(this.pickupBtn, this.pickupPointerId);
      this.pickupPointerId = null;
    }
    this.pickupBtn.classList.remove('is-active');
  }

  private triggerDashReadyPop(): void {
    if (this.dashReadyPopTimerId !== null) {
      window.clearTimeout(this.dashReadyPopTimerId);
      this.dashReadyPopTimerId = null;
    }
    this.dashBtn.classList.remove('is-ready-pop');
    void this.dashBtn.offsetWidth;
    this.dashBtn.classList.add('is-ready-pop');
    this.dashReadyPopTimerId = window.setTimeout(() => {
      this.dashReadyPopTimerId = null;
      this.dashBtn.classList.remove('is-ready-pop');
    }, 420);
  }

  // ==========================================================================
  // Dynamic Weapon & Interact Visual Helpers
  // ==========================================================================

  private syncWeaponStateFromHud(state: TouchHudState): void {
    const activeIdx: 0 | 1 = state.activeWeaponIdx === 1 ? 1 : 0;
    let w0Id: WeaponId | null = state.weapon0Id ?? null;
    let w0Rarity: WeaponRarity | null = state.weapon0Rarity ?? null;
    let w1Id: WeaponId | null = state.weapon1Id ?? null;
    let w1Rarity: WeaponRarity | null = state.weapon1Rarity ?? null;

    // Fallback compatibility if engine only supplies activeWeaponId / otherWeaponId
    if (state.weapon0Id === undefined && state.weapon1Id === undefined) {
      if (activeIdx === 0) {
        w0Id = state.activeWeaponId ?? null;
        w1Id = state.otherWeaponId ?? null;
        w1Rarity = state.otherWeaponRarity ?? null;
      } else {
        w1Id = state.activeWeaponId ?? null;
        w0Id = state.otherWeaponId ?? null;
        w0Rarity = state.otherWeaponRarity ?? null;
      }
    }

    this.weapon0Id = w0Id;
    this.weapon0Rarity = w0Rarity;
    this.weapon1Id = w1Id;
    this.weapon1Rarity = w1Rarity;
    this.activeWeaponIdx = activeIdx;
    this.hasSyncedWeapons = true;

    this.refreshWeaponButtonsVisuals();
  }

  private renderSingleWeaponButton(
    widget: 'weaponA' | 'weaponB',
    btn: HTMLButtonElement,
    iconWrap: HTMLSpanElement,
    lastKey: string
  ): string {
    const slot = this.getSlotForWidget(widget);
    const weaponId = slot === 0 ? this.weapon0Id : this.weapon1Id;
    const rarity = slot === 0 ? this.weapon0Rarity : this.weapon1Rarity;
    const isEquipped = weaponId !== null && slot === this.activeWeaponIdx;

    btn.setAttribute('aria-label', this.getWidgetDisplayName(widget));

    if (weaponId) {
      const rarityColor =
        (rarity && RARITY_META[rarity]?.color) || '#5cf2ff';
      btn.style.setProperty('--weapon-rarity-color', rarityColor);
      btn.classList.remove('is-empty-slot');
      btn.classList.toggle('is-equipped', isEquipped);

      if (lastKey !== weaponId) {
        iconWrap.innerHTML = getWeaponSvgIcon(weaponId);
        return weaponId;
      }
      return lastKey;
    }

    btn.style.setProperty('--weapon-rarity-color', '#6e739e');
    btn.classList.add('is-empty-slot');
    btn.classList.remove('is-equipped');

    if (lastKey !== '__empty__') {
      iconWrap.innerHTML = EMPTY_WEAPON_SLOT_SVG;
      return '__empty__';
    }
    return lastKey;
  }

  private refreshWeaponButtonsVisuals(): void {
    this.lastWeaponARenderKey = this.renderSingleWeaponButton(
      'weaponA',
      this.weaponABtn,
      this.weaponAIconWrap,
      this.lastWeaponARenderKey
    );
    this.lastWeaponBRenderKey = this.renderSingleWeaponButton(
      'weaponB',
      this.weaponBBtn,
      this.weaponBIconWrap,
      this.lastWeaponBRenderKey
    );
  }

  private setInteractVisual(kind: TouchInteractKind): void {
    if (this.lastInteractKind !== kind) {
      this.lastInteractKind = kind;
      this.pickupIconWrap.innerHTML = getInteractSvgIcon(kind);
      const ariaLabel =
        kind === 'feed'
          ? '喂食星球'
          : kind === 'shop'
            ? '打开星际商店'
            : kind === 'sacrifice'
              ? '打开星穹献祭坛'
              : kind === 'portal'
                ? '进入传送门'
                : '拾取武器';
      this.pickupBtn.setAttribute('aria-label', ariaLabel);
    }

    this.pickupBtn.classList.toggle('is-poi-feed', kind === 'feed');
    this.pickupBtn.classList.toggle('is-poi-shop', kind === 'shop');
    this.pickupBtn.classList.toggle('is-poi-sacrifice', kind === 'sacrifice');
    this.pickupBtn.classList.toggle('is-poi-pickup', kind === 'pickup');
    this.pickupBtn.classList.toggle('is-poi-portal', kind === 'portal');
  }

  // ==========================================================================
  // Lightweight 120ms HUD Synchronization
  // ==========================================================================

  public update(state: TouchHudState): void {
    const accentColor = state.accentColor || '#a29bfe';
    this.notifyEngineTouchMode();

    // While layout editor is open, keep overlay & all 8 preview widgets visible
    if (this.editorOpen) {
      this.skillBtn.style.setProperty('--skill-accent', accentColor);
      this.syncWeaponStateFromHud(state);
      return;
    }

    const playVisible = Boolean(state.inPlaying ?? state.visible);
    const shouldShow = this.isTouchModeActive() && playVisible;

    if (shouldShow !== this.isVisible) {
      this.isVisible = shouldShow;
      this.overlay.classList.toggle('is-hidden', !shouldShow);
      this.overlay.classList.toggle('is-visible', shouldShow);
      document.body.classList.toggle('has-touch-controls', shouldShow);
      if (!shouldShow) {
        this.wasDashOnCooldown = false;
        this.dashBtn.classList.remove('is-ready-pop');
        this.releaseAllInputs();
      }
    }

    if (!shouldShow) return;

    // 1. Tactical Skill Radial Cooldown & Character Accent Glow
    this.skillBtn.style.setProperty('--skill-accent', accentColor);
    const cd = state.tacticalCooldown ?? state.tacticalCd ?? 0;
    const maxCd = Math.max(0.1, state.tacticalMaxCooldown ?? state.tacticalMaxCd ?? 1);
    const onCooldown = cd > 0.05;
    this.skillBtn.classList.toggle('is-cooldown', onCooldown);
    this.skillBtn.classList.toggle('is-ready', !onCooldown);
    if (onCooldown) {
      const ratio = clamp(cd / maxCd, 0, 1);
      const deg = Math.round(ratio * 360);
      this.skillCdOverlay.style.setProperty('--cd-deg', `${deg}deg`);
      this.skillCdText.textContent = cd >= 10 ? String(Math.ceil(cd)) : cd.toFixed(1);
    } else {
      this.skillCdOverlay.style.setProperty('--cd-deg', '0deg');
      this.skillCdText.textContent = '';
    }

    // 2. Dash Radial Cooldown & Ready Pop Feedback
    const dashCd = state.dashCooldown ?? 0;
    const dashMaxCd = Math.max(0.1, state.dashMaxCooldown ?? 1);
    const dashOnCooldown = dashCd > 0.05;
    this.dashBtn.classList.toggle('is-cooldown', dashOnCooldown);
    this.dashBtn.classList.toggle('is-ready', !dashOnCooldown);
    if (dashOnCooldown) {
      const ratio = clamp(dashCd / dashMaxCd, 0, 1);
      const deg = Math.round(ratio * 360);
      this.dashCdOverlay.style.setProperty('--cd-deg', `${deg}deg`);
      this.dashCdText.textContent =
        dashCd >= 10 ? String(Math.ceil(dashCd)) : dashCd.toFixed(1);
    } else {
      this.dashCdOverlay.style.setProperty('--cd-deg', '0deg');
      this.dashCdText.textContent = '';
      if (this.wasDashOnCooldown) {
        this.triggerDashReadyPop();
      }
    }
    this.wasDashOnCooldown = dashOnCooldown;

    // 3. Direct Dual-Weapon Buttons (weaponA & weaponB icons, rarity rims, active glow)
    this.syncWeaponStateFromHud(state);

    // 4. Contextual Nearby Interact Icon Button (feed / shop / sacrifice / pickup)
    const showInteract = Boolean(state.hasNearbyWeapon || state.hasNearbyInteractable);
    this.pickupBtn.classList.toggle('is-hidden', !showInteract);
    this.widgetWraps.pickup.classList.toggle('is-widget-hidden', !showInteract);
    if (showInteract) {
      this.setInteractVisual(resolveInteractKind(state));
    } else if (this.pickupPointerId !== null) {
      safeRelease(this.pickupBtn, this.pickupPointerId);
      this.pickupPointerId = null;
      this.pickupBtn.classList.remove('is-active');
    }
  }

  public readonly syncUi = (): void => {
    this.update(this.engine.getTouchHudState());
  };
}
