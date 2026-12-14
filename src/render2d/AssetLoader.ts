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
  | 'tank_enemy_flame'
  | 'tank_enemy_demo'
  | 'tank_enemy_ap'
  | 'tank_enemy_mine';

const ASSET_VERSION = 'hd3';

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
  tank_enemy_flame: `/assets/tank_enemy_flame.png?v=${ASSET_VERSION}`,
  tank_enemy_demo: `/assets/tank_enemy_demo.png?v=${ASSET_VERSION}`,
  tank_enemy_ap: `/assets/tank_enemy_ap.png?v=${ASSET_VERSION}`,
  tank_enemy_mine: `/assets/tank_enemy_mine.png?v=${ASSET_VERSION}`,
};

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
 * Loads and caches all pre-rendered HD 2D terrain, HQ, and tank sprites from /assets/.
 * Provides instant non-blocking access and pre-baked rotation/flip variants for organic tiles.
 */
export class HDAssetStore {
  private readonly images = new Map<AssetKey, HTMLImageElement>();
  private readonly variants = new Map<AssetKey, HTMLCanvasElement[]>();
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

  getLoadedCount(): number {
    return this.loadedCount;
  }
}
