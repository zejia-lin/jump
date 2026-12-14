export type AssetKey =
  | 'ground'
  | 'brick'
  | 'reinforced_3'
  | 'reinforced_2'
  | 'reinforced_1'
  | 'steel'
  | 'energy'
  | 'river'
  | 'snow'
  | 'forest'
  | 'scorched'
  | 'eagle_alive'
  | 'eagle_destroyed'
  | 'tank_p1'
  | 'tank_p2'
  | 'tank_enemy_standard'
  | 'tank_enemy_rapid'
  | 'tank_enemy_assault'
  | 'tank_enemy_flame'
  | 'tank_enemy_demo'
  | 'tank_enemy_ap'
  | 'tank_enemy_mine';

const ASSET_VERSION = 'hd4';

const ASSET_PATHS: Record<AssetKey, string> = {
  ground: `/assets/ground.png?v=${ASSET_VERSION}`,
  brick: `/assets/brick.png?v=${ASSET_VERSION}`,
  reinforced_3: `/assets/reinforced_3.png?v=${ASSET_VERSION}`,
  reinforced_2: `/assets/reinforced_2.png?v=${ASSET_VERSION}`,
  reinforced_1: `/assets/reinforced_1.png?v=${ASSET_VERSION}`,
  steel: `/assets/steel.png?v=${ASSET_VERSION}`,
  energy: `/assets/energy.png?v=${ASSET_VERSION}`,
  river: `/assets/river.png?v=${ASSET_VERSION}`,
  snow: `/assets/snow.png?v=${ASSET_VERSION}`,
  forest: `/assets/forest.png?v=${ASSET_VERSION}`,
  scorched: `/assets/scorched.png?v=${ASSET_VERSION}`,
  eagle_alive: `/assets/eagle_alive.png?v=${ASSET_VERSION}`,
  eagle_destroyed: `/assets/eagle_destroyed.png?v=${ASSET_VERSION}`,
  tank_p1: `/assets/tank_p1.png?v=${ASSET_VERSION}`,
  tank_p2: `/assets/tank_p2.png?v=${ASSET_VERSION}`,
  tank_enemy_standard: `/assets/tank_enemy_standard.png?v=${ASSET_VERSION}`,
  tank_enemy_rapid: `/assets/tank_enemy_rapid.png?v=${ASSET_VERSION}`,
  tank_enemy_assault: `/assets/tank_enemy_assault.png?v=${ASSET_VERSION}`,
  tank_enemy_flame: `/assets/tank_enemy_flame.png?v=${ASSET_VERSION}`,
  tank_enemy_demo: `/assets/tank_enemy_demo.png?v=${ASSET_VERSION}`,
  tank_enemy_ap: `/assets/tank_enemy_ap.png?v=${ASSET_VERSION}`,
  tank_enemy_mine: `/assets/tank_enemy_mine.png?v=${ASSET_VERSION}`,
};

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) * 0.5;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === rn) h = (gn - bn) / d + (gn < bn ? 6 : 0);
  else if (max === gn) h = (bn - rn) / d + 2;
  else h = (rn - gn) / d + 4;
  return [h * 60, s, l];
}

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  const hh = ((h % 360) + 360) % 360 / 360;
  if (s <= 0) {
    const v = Math.round(Math.max(0, Math.min(1, l)) * 255);
    return [v, v, v];
  }
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const hue2rgb = (t: number) => {
    let tt = t;
    if (tt < 0) tt += 1;
    if (tt > 1) tt -= 1;
    if (tt < 1 / 6) return p + (q - p) * 6 * tt;
    if (tt < 1 / 2) return q;
    if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
    return p;
  };
  return [
    Math.round(Math.max(0, Math.min(1, hue2rgb(hh + 1 / 3))) * 255),
    Math.round(Math.max(0, Math.min(1, hue2rgb(hh))) * 255),
    Math.round(Math.max(0, Math.min(1, hue2rgb(hh - 1 / 3))) * 255),
  ];
}

function makeRotatedVariant(
  img: HTMLImageElement,
  quarterTurns: number,
  flipX: boolean,
): HTMLCanvasElement {
  const size = Math.max(img.naturalWidth, img.naturalHeight);
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.translate(size * 0.5, size * 0.5);
  ctx.rotate((quarterTurns * Math.PI) / 2);
  if (flipX) {
    ctx.scale(-1, 1);
  }
  ctx.drawImage(img, -size * 0.5, -size * 0.5, size, size);
  return canvas;
}

/**
 * Generates curated factory-paint color variants of an enemy tank sprite
 * while preserving iconic class accents (hazard stripes, red flame canisters, cyan railgun).
 */
function makeTankColorVariant(
  img: HTMLImageElement,
  key: AssetKey,
  variant: 1 | 2,
): HTMLCanvasElement {
  const w = img.naturalWidth;
  const h = img.naturalHeight;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;
  ctx.drawImage(img, 0, 0, w, h);

  const imgData = ctx.getImageData(0, 0, w, h);
  const d = imgData.data;

  for (let i = 0; i < d.length; i += 4) {
    const a = d[i + 3];
    if (a < 16) continue;
    const r = d[i];
    const g = d[i + 1];
    const b = d[i + 2];
    const [hue, sat, lum] = rgbToHsl(r, g, b);

    // Keep very dark outlines & deep black rubber treads untouched
    if (lum < 0.14) continue;

    let nh = hue;
    let ns = sat;
    let nl = lum;
    let changed = false;

    switch (key) {
      case 'tank_enemy_standard': {
        // Neutral steel grunt -> Variant 1: Army Olive, Variant 2: Desert Khaki/Tan
        if (sat < 0.25 && lum >= 0.18 && lum <= 0.82) {
          nh = variant === 1 ? 92 : 36;
          ns = variant === 1 ? 0.34 : 0.42;
          nl = variant === 1 ? lum * 0.96 : Math.min(0.88, lum * 1.12);
          changed = true;
        }
        break;
      }
      case 'tank_enemy_rapid': {
        // Blazing orange racer -> Variant 1: Deep Scarlet Red, Variant 2: Electric Gold-Yellow
        if (sat > 0.22 && (hue < 55 || hue > 335)) {
          nh = hue + (variant === 1 ? -18 : 24);
          ns = Math.min(1, sat * 1.06);
          nl = variant === 2 ? Math.min(0.85, lum * 1.06) : lum * 0.95;
          changed = true;
        }
        break;
      }
      case 'tank_enemy_assault': {
        // Fierce crimson striker -> Variant 1: Royal Violet-Magenta, Variant 2: Burnt Tiger-Orange
        if (sat > 0.18 && (hue < 35 || hue > 320)) {
          nh = hue + (variant === 1 ? -72 : 28);
          ns = Math.min(1, sat * (variant === 1 ? 0.95 : 1.08));
          nl = variant === 2 ? Math.min(0.84, lum * 1.08) : lum * 1.02;
          changed = true;
        }
        break;
      }
      case 'tank_enemy_flame': {
        // Keep bright red/orange/yellow pressurized side canisters & nozzle flame iconic!
        // Tint only the dark/neutral armor hull (Variant 1: Warm Bronze-Rust, Variant 2: Dark Olive-Iron)
        if (sat < 0.28 && lum >= 0.16 && lum <= 0.65) {
          nh = variant === 1 ? 26 : 86;
          ns = variant === 1 ? 0.38 : 0.32;
          nl = lum * 1.06;
          changed = true;
        }
        break;
      }
      case 'tank_enemy_demo': {
        // Preserve bright yellow hazard stripes (hue 42..68, sat > 0.45, lum > 0.38)
        const isHazardYellow = hue >= 40 && hue <= 68 && sat > 0.42 && lum > 0.35;
        if (!isHazardYellow && sat > 0.12 && hue >= 65 && hue <= 145) {
          if (variant === 1) {
            // Heavy Steel-Slate Juggernaut
            nh = 212;
            ns = 0.24;
            nl = lum * 0.96;
          } else {
            // Heavy Desert-Bronze Juggernaut
            nh = 34;
            ns = Math.min(0.55, sat * 1.15);
            nl = lum * 1.04;
          }
          changed = true;
        }
        break;
      }
      case 'tank_enemy_ap': {
        // Preserve glowing cyan railgun core (hue 172..202 & bright)
        const isCyanCore = hue >= 170 && hue <= 204 && sat > 0.4 && lum > 0.46;
        if (!isCyanCore && sat > 0.16 && hue >= 195 && hue <= 265) {
          if (variant === 1) {
            // Dark Teal-Steel Destroyer
            nh = hue - 32;
            ns = sat * 0.9;
          } else {
            // Deep Royal Indigo-Purple Destroyer
            nh = hue + 36;
            ns = Math.min(1, sat * 1.05);
          }
          changed = true;
        }
        break;
      }
      case 'tank_enemy_mine': {
        // Construction yellow -> Variant 1: Safety Amber-Orange, Variant 2: Industrial Olive-Chartreuse
        if (sat > 0.25 && hue >= 28 && hue <= 72) {
          nh = hue + (variant === 1 ? -16 : 20);
          ns = Math.min(1, sat * 1.04);
          changed = true;
        }
        break;
      }
      default:
        break;
    }

    if (changed) {
      const [nr, ng, nb] = hslToRgb(nh, ns, nl);
      d[i] = nr;
      d[i + 1] = ng;
      d[i + 2] = nb;
    }
  }

  ctx.putImageData(imgData, 0, 0);
  return canvas;
}

const ENEMY_TANK_KEYS = new Set<AssetKey>([
  'tank_enemy_standard',
  'tank_enemy_rapid',
  'tank_enemy_assault',
  'tank_enemy_flame',
  'tank_enemy_demo',
  'tank_enemy_ap',
  'tank_enemy_mine',
]);

/**
 * Loads and caches all pre-rendered HD 2D terrain, HQ, and tank sprites from /assets/.
 * Provides instant non-blocking access, rotation/flip variants for organic tiles,
 * and curated factory-paint color variants for enemy tanks of the same class.
 */
export class HDAssetStore {
  private readonly images = new Map<AssetKey, HTMLImageElement>();
  private readonly variants = new Map<AssetKey, HTMLCanvasElement[]>();
  private readonly tankColorVariants = new Map<AssetKey, CanvasImageSource[]>();
  private loadedCount = 0;

  constructor() {
    if (typeof Image === 'undefined') {
      return;
    }
    const keys = Object.keys(ASSET_PATHS) as AssetKey[];
    for (const key of keys) {
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => {
        if (img.naturalWidth > 0 && img.naturalHeight > 0) {
          this.images.set(key, img);
          this.loadedCount += 1;
          if (
            key === 'ground' ||
            key === 'snow' ||
            key === 'forest' ||
            key === 'scorched'
          ) {
            this.variants.set(key, [
              makeRotatedVariant(img, 0, false),
              makeRotatedVariant(img, 1, false),
              makeRotatedVariant(img, 2, false),
              makeRotatedVariant(img, 3, false),
              makeRotatedVariant(img, 0, true),
              makeRotatedVariant(img, 1, true),
            ]);
          } else if (ENEMY_TANK_KEYS.has(key)) {
            this.tankColorVariants.set(key, [
              img,
              makeTankColorVariant(img, key, 1),
              makeTankColorVariant(img, key, 2),
            ]);
          }
        }
      };
      img.src = ASSET_PATHS[key];
    }
  }

  get(key: AssetKey): HTMLImageElement | null {
    return this.images.get(key) ?? null;
  }

  getVariant(key: AssetKey, variantIndex: number): CanvasImageSource | null {
    const list = this.variants.get(key);
    if (list && list.length > 0) {
      return list[Math.abs(variantIndex) % list.length];
    }
    return this.images.get(key) ?? null;
  }

  getTankVariant(key: AssetKey, colorVariant: number): CanvasImageSource | null {
    const list = this.tankColorVariants.get(key);
    if (list && list.length > 0) {
      return list[Math.abs(colorVariant) % list.length];
    }
    return this.images.get(key) ?? null;
  }

  getLoadedCount(): number {
    return this.loadedCount;
  }
}
