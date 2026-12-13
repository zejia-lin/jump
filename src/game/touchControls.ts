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
  | 'attack'
  | 'jump'
  | 'swap'
  | 'skill'
  | 'pickup';

export interface TouchWidgetLayout {
  xPct: number;
  yPct: number;
  scale: number;
}

export type TouchLayoutMap = Record<TouchWidgetId, TouchWidgetLayout>;

interface PersistedTouchLayout {
  widgets: TouchLayoutMap;
}

interface WidgetMeta {
  displayName: string;
  baseWidth: number;
  baseHeight: number;
  hitWidth: number;
  hitHeight: number;
}

const LAYOUT_STORAGE_KEY = 'fed_rogue_touch_layout_v7';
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
  'attack',
  'jump',
  'swap',
  'skill',
  'pickup',
];

// Visual face sizes (48-56px substantial & crisp) vs generous invisible outer hit targets (+14-16px)
const WIDGET_META: Record<TouchWidgetId, WidgetMeta> = {
  ccw: { displayName: '逆时针', baseWidth: 54, baseHeight: 50, hitWidth: 68, hitHeight: 64 },
  cw: { displayName: '顺时针', baseWidth: 54, baseHeight: 50, hitWidth: 68, hitHeight: 64 },
  attack: { displayName: '攻击', baseWidth: 56, baseHeight: 56, hitWidth: 70, hitHeight: 70 },
  jump: { displayName: '跳跃', baseWidth: 52, baseHeight: 52, hitWidth: 66, hitHeight: 66 },
  swap: { displayName: '切枪', baseWidth: 48, baseHeight: 48, hitWidth: 64, hitHeight: 64 },
  skill: { displayName: '技能', baseWidth: 50, baseHeight: 50, hitWidth: 66, hitHeight: 66 },
  pickup: { displayName: '交互', baseWidth: 48, baseHeight: 48, hitWidth: 64, hitHeight: 64 },
};

// Hand-tuned mobile v7 default layout:
// Larger buttons lifted higher & inward away from extreme corners:
// Wide-separated left movement pair (CCW/CW, 15.4% separation) + large central-right Attack anchor
// with Jump lower-right, Swap & Skill curving cleanly around upper-left/top of Attack, and contextual Pickup left.
function createDefaultLayout(): TouchLayoutMap {
  return {
    ccw: { xPct: 9.4, yPct: 64.0, scale: 1.24 },
    cw: { xPct: 24.8, yPct: 64.0, scale: 1.24 },
    attack: { xPct: 81.2, yPct: 63.5, scale: 1.26 },
    jump: { xPct: 89.2, yPct: 80.0, scale: 1.12 },
    swap: { xPct: 69.2, yPct: 57.5, scale: 1.06 },
    skill: { xPct: 79.0, yPct: 40.5, scale: 1.08 },
    pickup: { xPct: 59.5, yPct: 74.5, scale: 1.04 },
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

const ACTION_ICON_SWAP = wrapSvg(`
  <path d="M9.5 16.5C11.4 10.6 18.8 7.8 25.2 10.6C27.2 11.5 28.8 12.9 29.8 14.6" stroke="#140c24" stroke-width="7.6" stroke-linecap="round"/>
  <path d="M9.5 16.5C11.4 10.6 18.8 7.8 25.2 10.6C27.2 11.5 28.8 12.9 29.8 14.6" stroke="#5cf2ff" stroke-width="3.8" stroke-linecap="round"/>
  <path d="M24.2 16.2L32.8 17.8L31.4 9.2Z" fill="#e9feff" stroke="#140c24" stroke-width="2.4" stroke-linejoin="round"/>
  <path d="M30.5 23.5C28.6 29.4 21.2 32.2 14.8 29.4C12.8 28.5 11.2 27.1 10.2 25.4" stroke="#140c24" stroke-width="7.6" stroke-linecap="round"/>
  <path d="M30.5 23.5C28.6 29.4 21.2 32.2 14.8 29.4C12.8 28.5 11.2 27.1 10.2 25.4" stroke="#ffd166" stroke-width="3.8" stroke-linecap="round"/>
  <path d="M15.8 23.8L7.2 22.2L8.6 30.8Z" fill="#fff6d6" stroke="#140c24" stroke-width="2.4" stroke-linejoin="round"/>
`);

const SWAP_BADGE_SVG = wrapSvg(
  `
  <path d="M10.5 15.5H27.5" stroke="#140c24" stroke-width="6.4" stroke-linecap="round"/>
  <path d="M10.5 15.5H27.5" stroke="#5cf2ff" stroke-width="3.2" stroke-linecap="round"/>
  <path d="M23.5 9.5L31.5 15.5L23.5 21.5Z" fill="#e9feff" stroke="#140c24" stroke-width="2.2" stroke-linejoin="round"/>
  <path d="M29.5 24.5H12.5" stroke="#140c24" stroke-width="6.4" stroke-linecap="round"/>
  <path d="M29.5 24.5H12.5" stroke="#ffd166" stroke-width="3.2" stroke-linecap="round"/>
  <path d="M16.5 18.5L8.5 24.5L16.5 30.5Z" fill="#fff6d6" stroke="#140c24" stroke-width="2.2" stroke-linejoin="round"/>
`,
  'touch-swap-badge-svg'
);

const ACTION_ICON_SKILL = wrapSvg(`
  <path d="M20 4.5L24.2 15.8L35.5 20L24.2 24.2L20 35.5L15.8 24.2L4.5 20L15.8 15.8Z" fill="#f7f4ff" stroke="#140c24" stroke-width="2.8" stroke-linejoin="round"/>
  <path d="M20 10.5L22.3 17.7L29.5 20L22.3 22.3L20 29.5L17.7 22.3L10.5 20L17.7 17.7Z" fill="#5cf2ff"/>
  <circle cx="9.5" cy="9.5" r="2.6" fill="#ffd166" stroke="#140c24" stroke-width="1.9"/>
  <circle cx="31" cy="30.5" r="2.2" fill="#ff9ff3" stroke="#140c24" stroke-width="1.8"/>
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
  return WEAPON_SVG_MAP[weaponId] ?? WEAPON_SVG_MAP.pulse_blaster;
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

function ensureTouchRarityAuraStyles(): void {
  if (typeof document === 'undefined') return;
  if (document.getElementById('touch-rarity-aura-style')) return;
  const style = document.createElement('style');
  style.id = 'touch-rarity-aura-style';
  style.textContent = `
@keyframes touch-epic-aura {
  0%, 100% {
    box-shadow:
      0 4px 0 #140c24,
      0 6px 16px rgba(10, 6, 22, 0.56),
      0 0 18px rgba(199, 125, 255, 0.72),
      0 0 0 1.5px rgba(243, 184, 255, 0.52),
      inset 0 0 0 2.7px #c77dff,
      inset 0 -3px 0 rgba(42, 10, 74, 0.55);
  }
  50% {
    box-shadow:
      0 4px 0 #140c24,
      0 6px 18px rgba(10, 6, 22, 0.58),
      0 0 26px rgba(224, 86, 253, 0.92),
      0 0 0 2.4px rgba(247, 214, 255, 0.75),
      inset 0 0 0 2.9px #e5b3ff,
      inset 0 -3px 0 rgba(42, 10, 74, 0.55);
  }
}

@keyframes touch-legendary-aura {
  0%, 100% {
    box-shadow:
      0 4px 0 #140c24,
      0 6px 18px rgba(14, 7, 22, 0.62),
      0 0 22px rgba(255, 159, 67, 0.85),
      0 0 0 2px rgba(255, 241, 184, 0.78),
      inset 0 0 0 2.8px #ffd166,
      inset 0 0 12px rgba(255, 209, 102, 0.45);
  }
  50% {
    box-shadow:
      0 4px 0 #140c24,
      0 6px 20px rgba(14, 7, 22, 0.66),
      0 0 32px rgba(255, 209, 102, 1),
      0 0 0 3px rgba(255, 250, 218, 0.96),
      inset 0 0 0 3.1px #fff4b8,
      inset 0 0 16px rgba(255, 234, 167, 0.68);
  }
}

.touch-attack-btn[data-rarity="uncommon"] .touch-attack-face,
.touch-swap-btn.is-dual-weapon[data-rarity="uncommon"] .touch-swap-face {
  background: linear-gradient(155deg, #275a5e 0%, #1c3a4c 58%, #121c34 100%);
  box-shadow:
    0 4px 0 #140c24,
    0 6px 15px rgba(10, 6, 22, 0.54),
    0 0 15px rgba(46, 213, 115, 0.54),
    inset 0 0 0 2.5px #2ed573,
    inset 0 -3px 0 rgba(10, 36, 28, 0.48);
}

.touch-attack-btn[data-rarity="rare"] .touch-attack-face,
.touch-swap-btn.is-dual-weapon[data-rarity="rare"] .touch-swap-face {
  background: linear-gradient(155deg, #26598f 0%, #1d366d 58%, #12183a 100%);
  box-shadow:
    0 4px 0 #140c24,
    0 6px 15px rgba(10, 6, 22, 0.54),
    0 0 19px rgba(72, 219, 251, 0.68),
    0 0 0 1.2px rgba(168, 249, 255, 0.48),
    inset 0 0 0 2.6px #48dbfb,
    inset 0 -3px 0 rgba(10, 24, 58, 0.5);
}

.touch-attack-btn[data-rarity="epic"]:not(.is-active) .touch-attack-face,
.touch-swap-btn.is-dual-weapon[data-rarity="epic"]:not(.is-active) .touch-swap-face {
  background: radial-gradient(circle at 50% 34%, #6a32a8 0%, #3a1a6e 58%, #1b0d3a 100%);
  animation: touch-epic-aura 2.2s ease-in-out infinite;
}

.touch-attack-btn[data-rarity="legendary"]:not(.is-active) .touch-attack-face,
.touch-swap-btn.is-dual-weapon[data-rarity="legendary"]:not(.is-active) .touch-swap-face {
  background: radial-gradient(circle at 50% 34%, #9a5418 0%, #582816 56%, #241022 100%);
  animation: touch-legendary-aura 1.75s ease-in-out infinite;
}

.touch-attack-btn[data-rarity="legendary"] .touch-svg-icon,
.touch-swap-btn.is-dual-weapon[data-rarity="legendary"] .touch-svg-icon {
  filter: drop-shadow(0 0 5px rgba(255, 214, 102, 0.85));
}

.touch-attack-btn[data-rarity="epic"] .touch-svg-icon,
.touch-swap-btn.is-dual-weapon[data-rarity="epic"] .touch-svg-icon {
  filter: drop-shadow(0 0 4px rgba(199, 125, 255, 0.78));
}
`;
  document.head.appendChild(style);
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

  // Right-hand combat & interaction controls (Attack anchor + tucked lower-right Jump + Swap/Skill arc + Pickup)
  private readonly attackBtn: HTMLButtonElement;
  private readonly attackIconWrap: HTMLSpanElement;
  private readonly jumpBtn: HTMLButtonElement;
  private readonly swapBtn: HTMLButtonElement;
  private readonly swapIconWrap: HTMLSpanElement;
  private readonly swapBadgeWrap: HTMLSpanElement;
  private readonly skillBtn: HTMLButtonElement;
  private readonly skillCdOverlay: HTMLDivElement;
  private readonly skillCdText: HTMLSpanElement;
  private readonly pickupBtn: HTMLButtonElement;
  private readonly pickupIconWrap: HTMLSpanElement;

  // Cached dynamic icon keys & weapon state to avoid redundant DOM writes
  private lastAttackRenderKey = '';
  private lastSwapRenderKey = '';
  private lastInteractKind: TouchInteractKind | null = null;
  private wasSkillOnCooldown = false;
  private skillReadyPopTimerId: number | null = null;

  // Layout editor elements
  private readonly editorBackdrop: HTMLDivElement;
  private readonly editorToolbar: HTMLDivElement;
  private readonly alignGuideH: HTMLDivElement;
  private readonly alignGuideV: HTMLDivElement;
  private readonly scaleLabel: HTMLSpanElement;
  private readonly scaleSlider: HTMLInputElement;
  private readonly editorToast: HTMLDivElement;

  // Persisted layout state
  private layout: TouchLayoutMap;

  // Device detection & visibility state
  private readonly coarseQuery: MediaQueryList | null;
  private isTouchDevice: boolean;
  private forceShow = false;
  private isVisible = false;
  private lastNotifiedTouchMode: boolean | null = null;

  // Editor state
  private editorOpen = false;
  private editorOnClose: (() => void) | null = null;
  private selectedWidgetId: TouchWidgetId = 'attack';
  private dragWidgetId: TouchWidgetId | null = null;
  private dragPointerId: number | null = null;
  private dragOffsetX = 0;
  private dragOffsetY = 0;
  private guideFlashTimerId: number | null = null;
  private toastTimerId: number | null = null;

  // Independent multi-touch pointer tracking (every action button owns its own pointerId)
  private leftPointerId: number | null = null;
  private leftCaptureEl: HTMLElement | null = null;
  private leftActiveDir: -1 | 0 | 1 = 0;
  private attackPointerId: number | null = null;
  private jumpPointerId: number | null = null;
  private swapPointerId: number | null = null;
  private skillPointerId: number | null = null;
  private pickupPointerId: number | null = null;

  private syncTimerId: number | null = null;

  constructor(engine: GameEngine) {
    ensureTouchRarityAuraStyles();
    this.engine = engine;
    this.coarseQuery =
      typeof window.matchMedia === 'function'
        ? window.matchMedia('(pointer: coarse)')
        : null;
    this.isTouchDevice = this.detectTouchDevice();
    this.layout = this.loadPersistedLayout().widgets;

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

    // 3. Create all 7 independent icon-only cartoon touch widgets
    //    Each <button class="touch-btn"> is the larger invisible hit target;
    //    inner <span class="touch-btn-face"> renders the compact visible button.

    // 3a. CCW (hit: 68x64, visual face: 54x50)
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

    // 3b. CW (hit: 68x64, visual face: 54x50)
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

    // 3c. Primary Attack - Main Central-Right Thumb Anchor (hit: 70x70, visual face: 56x56)
    this.attackBtn = el('button', 'touch-btn touch-btn-attack touch-attack-btn');
    this.attackBtn.type = 'button';
    this.attackBtn.setAttribute('aria-label', '攻击');
    const attackFace = el('span', 'touch-btn-face touch-attack-face');
    this.attackIconWrap = el('span', 'touch-btn-svg touch-attack-svg');
    this.attackIconWrap.innerHTML = getWeaponSvgIcon('pulse_blaster');
    this.lastAttackRenderKey = 'pulse_blaster';
    attackFace.append(this.attackIconWrap);
    this.attackBtn.append(attackFace);
    this.bindHoldButton(
      this.attackBtn,
      () => this.attackPointerId,
      (id) => {
        this.attackPointerId = id;
      },
      (down) => {
        this.engine.setTouchFire(down);
      }
    );

    // 3d. Jump - Tucked Lower-Right Below Attack (hit: 66x66, visual face: 52x52)
    this.jumpBtn = el('button', 'touch-btn touch-btn-jump touch-jump-btn');
    this.jumpBtn.type = 'button';
    this.jumpBtn.setAttribute('aria-label', '跳跃');
    const jumpFace = el('span', 'touch-btn-face touch-jump-face');
    const jumpIcon = el('span', 'touch-btn-svg touch-jump-svg');
    jumpIcon.innerHTML = ACTION_ICON_JUMP;
    jumpFace.append(jumpIcon);
    this.jumpBtn.append(jumpFace);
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

    // 3e. Swap Weapon - Upper-Left of Arc (hit: 64x64, visual face: 48x48)
    this.swapBtn = el('button', 'touch-btn touch-btn-swap touch-swap-btn is-single-weapon');
    this.swapBtn.type = 'button';
    this.swapBtn.setAttribute('aria-label', '切枪');
    const swapFace = el('span', 'touch-btn-face touch-swap-face');
    this.swapIconWrap = el('span', 'touch-btn-svg touch-swap-svg');
    this.swapIconWrap.innerHTML = ACTION_ICON_SWAP;
    this.swapBadgeWrap = el('span', 'touch-swap-badge');
    this.swapBadgeWrap.innerHTML = SWAP_BADGE_SVG;
    this.lastSwapRenderKey = '__single__';
    swapFace.append(this.swapIconWrap, this.swapBadgeWrap);
    this.swapBtn.append(swapFace);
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

    // 3f. Tactical Skill - Top of Arc (hit: 66x66, visual face: 50x50; numeric countdown ONLY while cooling down)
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

    // 3g. Contextual Interact Icon Button (hit: 64x64, visual face: 48x48)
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
      attack: this.createWidgetWrap('attack', this.attackBtn),
      jump: this.createWidgetWrap('jump', this.jumpBtn),
      swap: this.createWidgetWrap('swap', this.swapBtn),
      skill: this.createWidgetWrap('skill', this.skillBtn),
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

    const scaleGroup = el('div', 'touch-editor-scale-group');
    this.scaleLabel = el('span', 'touch-editor-scale-label', '攻击 126%');
    this.scaleSlider = el('input', 'touch-editor-scale-slider');
    this.scaleSlider.type = 'range';
    this.scaleSlider.min = String(Math.round(MIN_SCALE * 100));
    this.scaleSlider.max = String(Math.round(MAX_SCALE * 100));
    this.scaleSlider.step = '1';
    this.scaleSlider.value = '126';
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
      this.widgetWraps.swap,
      this.widgetWraps.skill,
      this.widgetWraps.attack,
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

  /** Kept as no-op compatibility shim for external wiring (v6 uses Attack + Swap). */
  public isWeaponSlotsSwapped(): boolean {
    return false;
  }

  /** Kept as no-op compatibility shim for external wiring (v6 uses Attack + Swap). */
  public toggleWeaponSlotsSwapped(): boolean {
    return false;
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
    this.syncWeaponVisualsFromHud(latestHud);

    // Ensure overlay and all 7 widgets are visible during editing (even on desktop / paused)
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
    this.applyAllWidgetLayouts();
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
    if (this.skillReadyPopTimerId !== null) {
      window.clearTimeout(this.skillReadyPopTimerId);
      this.skillReadyPopTimerId = null;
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
        return { widgets: defaults };
      }
      const raw = window.localStorage.getItem(LAYOUT_STORAGE_KEY);
      if (!raw) {
        return { widgets: defaults };
      }
      const parsed = JSON.parse(raw) as Partial<{
        widgets: Partial<Record<TouchWidgetId, Partial<TouchWidgetLayout>>>;
      }>;
      if (!parsed || typeof parsed !== 'object') {
        return { widgets: defaults };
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
      return { widgets: result };
    } catch {
      return { widgets: defaults };
    }
  }

  private saveLayout(): void {
    try {
      if (typeof window === 'undefined' || !window.localStorage) return;
      const payload: PersistedTouchLayout = {
        widgets: this.layout,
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
    const minHitGapPx = Math.max(18, Math.round(vw * 0.03));
    const minDxPct = ((hitCcw.w * 0.5 + hitCw.w * 0.5 + minHitGapPx) / vw) * 100;
    const idealDxPct = Math.max(minDxPct, 15.4);
    const maxComfortDxPct = Math.max(idealDxPct * 1.35, 21.0);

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

    // Radial arc geometry around Attack's current position (v7, in % of viewport):
    // - jump lower-right (+8.0% x, +16.5% y)
    // - swap upper-left arc (-12.0% x, -6.0% y)
    // - skill top arc (-2.2% x, -23.0% y)
    // - pickup cleanly lower-left (-21.7% x, +11.0% y)
    const JUMP_DX = 8.0;
    const JUMP_DY = 16.5;
    const SWAP_DX = -12.0;
    const SWAP_DY = -6.0;
    const SKILL_DX = -2.2;
    const SKILL_DY = -23.0;
    const PICKUP_DX = -21.7;
    const PICKUP_DY = 11.0;

    const visJump = this.getWidgetPixelSize('jump');
    const visSkill = this.getWidgetPixelSize('skill');
    const visPickup = this.getWidgetPixelSize('pickup');

    const minSafeEdgeX = (px: number): number => Math.max(MIN_X_PCT, ((px * 0.5 + 8) / vw) * 100);
    const maxSafeEdgeX = (px: number): number =>
      Math.min(MAX_X_PCT, 100 - ((px * 0.5 + 8) / vw) * 100);
    const minSafeEdgeY = (px: number): number => Math.max(MIN_Y_PCT, ((px * 0.5 + 8) / vh) * 100);
    const maxSafeEdgeY = (px: number): number =>
      Math.min(MAX_Y_PCT, 100 - ((px * 0.5 + 8) / vh) * 100);

    const minAttackX = Math.max(minSafeEdgeX(visPickup.w) - PICKUP_DX, 55.0);
    const maxAttackX = maxSafeEdgeX(visJump.w) - JUMP_DX;
    const minAttackY = minSafeEdgeY(visSkill.h) - SKILL_DY;
    const maxAttackY = maxSafeEdgeY(visJump.h) - JUMP_DY;

    const anchorX = round2(
      clamp(this.layout.attack.xPct, minAttackX, Math.max(minAttackX, maxAttackX))
    );
    const anchorY = round2(
      clamp(this.layout.attack.yPct, minAttackY, Math.max(minAttackY, maxAttackY))
    );

    const clampX = (xPct: number): number => round2(clamp(xPct, MIN_X_PCT, MAX_X_PCT));
    const clampY = (yPct: number): number => round2(clamp(yPct, MIN_Y_PCT, MAX_Y_PCT));

    this.layout.attack.xPct = anchorX;
    this.layout.attack.yPct = anchorY;
    this.layout.jump.xPct = clampX(anchorX + JUMP_DX);
    this.layout.jump.yPct = clampY(anchorY + JUMP_DY);
    this.layout.swap.xPct = clampX(anchorX + SWAP_DX);
    this.layout.swap.yPct = clampY(anchorY + SWAP_DY);
    this.layout.skill.xPct = clampX(anchorX + SKILL_DX);
    this.layout.skill.yPct = clampY(anchorY + SKILL_DY);
    this.layout.pickup.xPct = clampX(anchorX + PICKUP_DX);
    this.layout.pickup.yPct = clampY(anchorY + PICKUP_DY);

    this.applyAllWidgetLayouts();
    this.saveLayout();
    this.flashAlignGuides((anchorX / 100) * vw, (anchorY / 100) * vh);
    this.showEditorToast('右侧已对齐为攻击中心弧形布局');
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
  // Right Cluster: Independent Multi-Touch Hold & One-Shot Button Helpers
  // ==========================================================================

  private bindHoldButton(
    btn: HTMLButtonElement,
    getId: () => number | null,
    setId: (id: number | null) => void,
    onChange: (down: boolean) => void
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
      onChange(true);
    });

    const release = (e: PointerEvent): void => {
      if (getId() !== e.pointerId) return;
      e.preventDefault();
      e.stopPropagation();
      safeRelease(btn, e.pointerId);
      setId(null);
      btn.classList.remove('is-active');
      onChange(false);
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

    if (this.attackPointerId !== null) {
      safeRelease(this.attackBtn, this.attackPointerId);
      this.attackPointerId = null;
    }
    this.attackBtn.classList.remove('is-active');
    this.engine.setTouchFire(false);

    if (this.jumpPointerId !== null) {
      safeRelease(this.jumpBtn, this.jumpPointerId);
      this.jumpPointerId = null;
    }
    this.jumpBtn.classList.remove('is-active');
    this.engine.setTouchJump(false);

    if (this.swapPointerId !== null) {
      safeRelease(this.swapBtn, this.swapPointerId);
      this.swapPointerId = null;
    }
    this.swapBtn.classList.remove('is-active');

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

  private triggerSkillReadyPop(): void {
    if (this.skillReadyPopTimerId !== null) {
      window.clearTimeout(this.skillReadyPopTimerId);
      this.skillReadyPopTimerId = null;
    }
    this.skillBtn.classList.remove('is-ready-pop');
    void this.skillBtn.offsetWidth;
    this.skillBtn.classList.add('is-ready-pop');
    this.skillReadyPopTimerId = window.setTimeout(() => {
      this.skillReadyPopTimerId = null;
      this.skillBtn.classList.remove('is-ready-pop');
    }, 420);
  }

  // ==========================================================================
  // Dynamic Weapon & Interact Visual Helpers
  // ==========================================================================

  private syncWeaponVisualsFromHud(state: TouchHudState): void {
    const activeIdx: 0 | 1 = state.activeWeaponIdx === 1 ? 1 : 0;
    const activeWeaponId: WeaponId =
      state.activeWeaponId ??
      (activeIdx === 1 ? state.weapon1Id : state.weapon0Id) ??
      state.weapon0Id ??
      'pulse_blaster';
    const activeRarity: WeaponRarity | null =
      activeIdx === 1
        ? (state.weapon1Rarity ?? state.weapon0Rarity ?? null)
        : (state.weapon0Rarity ?? state.weapon1Rarity ?? null);
    const activeRarityColor =
      (activeRarity && RARITY_META[activeRarity]?.color) || '#5cf2ff';

    this.attackBtn.dataset.rarity = activeRarity ?? 'common';
    this.attackBtn.style.setProperty('--attack-rarity-color', activeRarityColor);
    if (this.lastAttackRenderKey !== activeWeaponId) {
      this.lastAttackRenderKey = activeWeaponId;
      this.attackIconWrap.innerHTML = getWeaponSvgIcon(activeWeaponId);
    }

    const otherWeaponId: WeaponId | null =
      state.otherWeaponId ??
      (activeIdx === 0 ? state.weapon1Id : state.weapon0Id) ??
      null;
    const otherRarity: WeaponRarity | null =
      state.otherWeaponRarity ??
      (activeIdx === 0 ? state.weapon1Rarity : state.weapon0Rarity) ??
      null;
    const hasTwoWeapons = Boolean(
      (state.hasTwoWeapons ?? state.hasSecondWeapon ?? false) && otherWeaponId
    );

    if (hasTwoWeapons && otherWeaponId) {
      const otherRarityColor =
        (otherRarity && RARITY_META[otherRarity]?.color) || '#ffd166';
      this.swapBtn.dataset.rarity = otherRarity ?? 'common';
      this.swapBtn.style.setProperty('--swap-rarity-color', otherRarityColor);
      this.swapBtn.classList.add('is-dual-weapon');
      this.swapBtn.classList.remove('is-single-weapon');
      if (this.lastSwapRenderKey !== otherWeaponId) {
        this.lastSwapRenderKey = otherWeaponId;
        this.swapIconWrap.innerHTML = getWeaponSvgIcon(otherWeaponId);
      }
    } else {
      this.swapBtn.dataset.rarity = 'none';
      this.swapBtn.style.setProperty('--swap-rarity-color', '#8c96c8');
      this.swapBtn.classList.remove('is-dual-weapon');
      this.swapBtn.classList.add('is-single-weapon');
      if (this.lastSwapRenderKey !== '__single__') {
        this.lastSwapRenderKey = '__single__';
        this.swapIconWrap.innerHTML = ACTION_ICON_SWAP;
      }
    }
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

    // While layout editor is open, keep overlay & all 7 preview widgets visible
    if (this.editorOpen) {
      this.skillBtn.style.setProperty('--skill-accent', accentColor);
      this.syncWeaponVisualsFromHud(state);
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
        this.wasSkillOnCooldown = false;
        this.skillBtn.classList.remove('is-ready-pop');
        this.releaseAllInputs();
      }
    }

    if (!shouldShow) return;

    // 1. Tactical Skill Radial Cooldown, Character Accent Glow & Ready Flash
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
      if (this.wasSkillOnCooldown) {
        this.triggerSkillReadyPop();
      }
    }
    this.wasSkillOnCooldown = onCooldown;

    // 2. Primary Attack active weapon icon/rarity & Swap off-hand preview/badge
    this.syncWeaponVisualsFromHud(state);

    // 3. Contextual Nearby Interact Icon Button (feed / shop / sacrifice / portal / pickup)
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
