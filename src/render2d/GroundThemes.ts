/**
 * Curated 51-stage unique battlefield ground theme catalog + lazy 256x256 seamless
 * offscreen tile baker for Tank 2004 Remake (`stage-00` .. `stage-50`).
 *
 * Readability Guardrail:
 * - Every `baseColor` sits in a balanced mid-light to mid-tone daylight/slate luminance band
 *   (never pure white, never pitch black, never neon-saturated) so red/grey bricks, steel,
 *   energy walls, dense forest canopies, tanks, projectiles, mines, and semi-transparent
 *   3-color Tank 2004 pickup icons remain effortlessly legible on every single stage.
 * - `getStageGroundColor` and `getStageGroundTheme` are pure zero-DOM functions, safe to
 *   import in Vitest/Node tests as well as browser minimap UIs.
 */

export const GROUND_TILE_SIZE = 256;
export const GROUND_THEME_COUNT = 51;

export type GroundPatternType =
  | 'proving_range'
  | 'stone_flagstone'
  | 'hex_cobble'
  | 'venetian_paving'
  | 'pine_needles'
  | 'sand_ripples'
  | 'limestone_ripples'
  | 'cracked_clay'
  | 'frozen_slate'
  | 'ceremonial_granite'
  | 'tarmac_runway'
  | 'industrial_plate'
  | 'zen_gravel'
  | 'marble_checker'
  | 'cobblestone'
  | 'glacier_frost'
  | 'river_pebbles'
  | 'mud_trench'
  | 'moss_soil'
  | 'canyon_strata'
  | 'mosaic_sand'
  | 'volcanic_ash'
  | 'great_wall_stone'
  | 'ice_tiles'
  | 'iron_grate'
  | 'meadow_grass'
  | 'coral_sand'
  | 'diagonal_strata'
  | 'shingle_gravel'
  | 'ashlar_masonry'
  | 'autumn_leaves'
  | 'carrier_deck'
  | 'arena_sand'
  | 'red_sandstone'
  | 'highway_asphalt'
  | 'faraday_mesh'
  | 'emerald_jade'
  | 'bamboo_earth'
  | 'sniper_lanes'
  | 'herringbone_brick'
  | 'diamond_plate'
  | 'circuit_grid'
  | 'classic_2004'
  | 'factory_concrete'
  | 'temple_carving'
  | 'savanna_earth'
  | 'starship_hull'
  | 'laterite_crust'
  | 'salt_flat'
  | 'obsidian_rock'
  | 'storm_apron'
  | 'royal_marble';

export interface GroundThemeSpec {
  readonly id: string;
  readonly label: string;
  readonly baseColor: string;
  readonly accentColor: string;
  readonly grainColor: string;
  readonly lineColor: string;
  readonly pattern: GroundPatternType;
  readonly seed: number;
}

const STAGE_GROUND_LIST: readonly GroundThemeSpec[] = [
  // =========================================================================
  // STAGE 00 — Training Range (装备靶场)
  // =========================================================================
  {
    id: 'stage-00',
    label: '靶场沙坪',
    baseColor: '#dfd3b4',
    accentColor: '#e9dfc4',
    grainColor: '#b7a47d',
    lineColor: '#9f8c67',
    pattern: 'proving_range',
    seed: 1001,
  },

  // =========================================================================
  // CHAPTER 1 — 铁壁防线 (Stages 01–10)
  // =========================================================================
  {
    id: 'stage-01',
    label: '砂岩石板',
    baseColor: '#d8c7a2',
    accentColor: '#e5d7b8',
    grainColor: '#ae9970',
    lineColor: '#96805a',
    pattern: 'stone_flagstone',
    seed: 1013,
  },
  {
    id: 'stage-02',
    label: '蜂巢石砖',
    baseColor: '#d4bea4',
    accentColor: '#e2cfba',
    grainColor: '#a88d70',
    lineColor: '#91765b',
    pattern: 'hex_cobble',
    seed: 1021,
  },
  {
    id: 'stage-03',
    label: '水城石道',
    baseColor: '#e6dec8',
    accentColor: '#f1ebdb',
    grainColor: '#bfb49a',
    lineColor: '#9f947c',
    pattern: 'venetian_paving',
    seed: 1033,
  },
  {
    id: 'stage-04',
    label: '红杉松针',
    baseColor: '#c9b898',
    accentColor: '#d7c8ab',
    grainColor: '#9a7f58',
    lineColor: '#816745',
    pattern: 'pine_needles',
    seed: 1049,
  },
  {
    id: 'stage-05',
    label: '金色沙丘',
    baseColor: '#e3cb96',
    accentColor: '#efe0b8',
    grainColor: '#bf9f62',
    lineColor: '#ab8a4f',
    pattern: 'sand_ripples',
    seed: 1061,
  },
  {
    id: 'stage-06',
    label: '灰砖沙岩',
    baseColor: '#dcc79c',
    accentColor: '#ead9b3',
    grainColor: '#b79e70',
    lineColor: '#9c8357',
    pattern: 'limestone_ripples',
    seed: 1069,
  },
  {
    id: 'stage-07',
    label: '冻土页岩',
    baseColor: '#c4ced6',
    accentColor: '#d7e0e7',
    grainColor: '#909fab',
    lineColor: '#758594',
    pattern: 'frozen_slate',
    seed: 1087,
  },
  {
    id: 'stage-08',
    label: '花岗广场',
    baseColor: '#cfc0ba',
    accentColor: '#ded2cd',
    grainColor: '#9e8b84',
    lineColor: '#84726b',
    pattern: 'ceremonial_granite',
    seed: 1097,
  },
  {
    id: 'stage-09',
    label: '战备跑道',
    baseColor: '#c7c8c2',
    accentColor: '#d6d7d2',
    grainColor: '#969891',
    lineColor: '#7d8078',
    pattern: 'tarmac_runway',
    seed: 1109,
  },
  {
    id: 'stage-10',
    label: '堡垒钢板',
    baseColor: '#aeb5bc',
    accentColor: '#c1c8cf',
    grainColor: '#7c858f',
    lineColor: '#66707a',
    pattern: 'industrial_plate',
    seed: 1123,
  },

  // =========================================================================
  // CHAPTER 2 — 奇观水火 (Stages 11–20)
  // =========================================================================
  {
    id: 'stage-11',
    label: '枯山禅沙',
    baseColor: '#d6d4cc',
    accentColor: '#e4e2db',
    grainColor: '#a6a399',
    lineColor: '#8d8a7f',
    pattern: 'zen_gravel',
    seed: 2011,
  },
  {
    id: 'stage-12',
    label: '棋盘大理石',
    baseColor: '#d9d2c5',
    accentColor: '#e6e0d5',
    grainColor: '#b0a797',
    lineColor: '#968d7e',
    pattern: 'marble_checker',
    seed: 2027,
  },
  {
    id: 'stage-13',
    label: '青苔圆石',
    baseColor: '#bfc6b0',
    accentColor: '#d1d7c4',
    grainColor: '#899478',
    lineColor: '#727d62',
    pattern: 'cobblestone',
    seed: 2039,
  },
  {
    id: 'stage-14',
    label: '蓝冰湖面',
    baseColor: '#bed4e2',
    accentColor: '#d5e6f0',
    grainColor: '#87a8bd',
    lineColor: '#6c91aa',
    pattern: 'glacier_frost',
    seed: 2053,
  },
  {
    id: 'stage-15',
    label: '河滩鹅卵',
    baseColor: '#c5cbb8',
    accentColor: '#d6dbc9',
    grainColor: '#929b82',
    lineColor: '#7c856d',
    pattern: 'river_pebbles',
    seed: 2069,
  },
  {
    id: 'stage-16',
    label: '堑壕泥板',
    baseColor: '#c4b79b',
    accentColor: '#d4c8af',
    grainColor: '#928365',
    lineColor: '#7b6c50',
    pattern: 'mud_trench',
    seed: 2081,
  },
  {
    id: 'stage-17',
    label: '苔藓林地',
    baseColor: '#b8caa4',
    accentColor: '#cad9b8',
    grainColor: '#81996a',
    lineColor: '#6a8254',
    pattern: 'moss_soil',
    seed: 2099,
  },
  {
    id: 'stage-18',
    label: '峡谷岩层',
    baseColor: '#c8c2b4',
    accentColor: '#d8d2c6',
    grainColor: '#999080',
    lineColor: '#807867',
    pattern: 'canyon_strata',
    seed: 2113,
  },
  {
    id: 'stage-19',
    label: '玫瑰镶嵌',
    baseColor: '#dbc7c4',
    accentColor: '#e9d9d6',
    grainColor: '#b09490',
    lineColor: '#987c78',
    pattern: 'mosaic_sand',
    seed: 2129,
  },
  {
    id: 'stage-20',
    label: '火山凝灰',
    baseColor: '#b5ada8',
    accentColor: '#c7c0bb',
    grainColor: '#877a73',
    lineColor: '#70635c',
    pattern: 'volcanic_ash',
    seed: 2143,
  },

  // =========================================================================
  // CHAPTER 3 — 极地航母 (Stages 21–30)
  // =========================================================================
  {
    id: 'stage-21',
    label: '关隘青砖',
    baseColor: '#bfbda8',
    accentColor: '#d1cfbd',
    grainColor: '#8f8c74',
    lineColor: '#78755f',
    pattern: 'great_wall_stone',
    seed: 3011,
  },
  {
    id: 'stage-22',
    label: '冰砖方格',
    baseColor: '#c9dae3',
    accentColor: '#dce9f0',
    grainColor: '#94afc0',
    lineColor: '#7a98ab',
    pattern: 'ice_tiles',
    seed: 3023,
  },
  {
    id: 'stage-23',
    label: '钢铁格栅',
    baseColor: '#b2bac2',
    accentColor: '#c6cdd4',
    grainColor: '#808b96',
    lineColor: '#6a7580',
    pattern: 'iron_grate',
    seed: 3037,
  },
  {
    id: 'stage-24',
    label: '风车草甸',
    baseColor: '#c2d1a8',
    accentColor: '#d3dfbd',
    grainColor: '#8da26f',
    lineColor: '#768c58',
    pattern: 'meadow_grass',
    seed: 3049,
  },
  {
    id: 'stage-25',
    label: '珊瑚贝沙',
    baseColor: '#e4d9be',
    accentColor: '#efe6d1',
    grainColor: '#beae8c',
    lineColor: '#a69573',
    pattern: 'coral_sand',
    seed: 3067,
  },
  {
    id: 'stage-26',
    label: '斜切板岩',
    baseColor: '#b9c1c7',
    accentColor: '#cbd3d9',
    grainColor: '#87929b',
    lineColor: '#6f7b85',
    pattern: 'diagonal_strata',
    seed: 3079,
  },
  {
    id: 'stage-27',
    label: '海峡砾滩',
    baseColor: '#c2c0b3',
    accentColor: '#d3d1c5',
    grainColor: '#918e7e',
    lineColor: '#7a7768',
    pattern: 'shingle_gravel',
    seed: 3089,
  },
  {
    id: 'stage-28',
    label: '圣殿灰岩',
    baseColor: '#d1c9bc',
    accentColor: '#e0d9ce',
    grainColor: '#a39989',
    lineColor: '#8b8171',
    pattern: 'ashlar_masonry',
    seed: 3109,
  },
  {
    id: 'stage-29',
    label: '秋枫落叶',
    baseColor: '#d7b999',
    accentColor: '#e5ccb0',
    grainColor: '#b3794e',
    lineColor: '#99623b',
    pattern: 'autumn_leaves',
    seed: 3121,
  },
  {
    id: 'stage-30',
    label: '航母甲板',
    baseColor: '#a7b0ba',
    accentColor: '#bac3cc',
    grainColor: '#788390',
    lineColor: '#626d7a',
    pattern: 'carrier_deck',
    seed: 3137,
  },

  // =========================================================================
  // CHAPTER 4 — 矩阵奇迹 (Stages 31–40)
  // =========================================================================
  {
    id: 'stage-31',
    label: '斗兽场沙',
    baseColor: '#e0cfa8',
    accentColor: '#ecdfbf',
    grainColor: '#b9a273',
    lineColor: '#a08a5d',
    pattern: 'arena_sand',
    seed: 4013,
  },
  {
    id: 'stage-32',
    label: '努比亚红砂',
    baseColor: '#dbb692',
    accentColor: '#e8c9aa',
    grainColor: '#b2845a',
    lineColor: '#9a6e46',
    pattern: 'red_sandstone',
    seed: 4027,
  },
  {
    id: 'stage-33',
    label: '高速沥青',
    baseColor: '#b4bac0',
    accentColor: '#c6ccd2',
    grainColor: '#848c94',
    lineColor: '#6e767e',
    pattern: 'highway_asphalt',
    seed: 4049,
  },
  {
    id: 'stage-34',
    label: '法拉第网板',
    baseColor: '#b7c2c4',
    accentColor: '#c9d4d6',
    grainColor: '#829396',
    lineColor: '#6b7d80',
    pattern: 'faraday_mesh',
    seed: 4057,
  },
  {
    id: 'stage-35',
    label: '青玉庭砖',
    baseColor: '#bdd0c4',
    accentColor: '#cfe0d5',
    grainColor: '#84a290',
    lineColor: '#6c8a78',
    pattern: 'emerald_jade',
    seed: 4073,
  },
  {
    id: 'stage-36',
    label: '桦林冻原',
    baseColor: '#c9cdb9',
    accentColor: '#d9ddcb',
    grainColor: '#969c82',
    lineColor: '#7f866c',
    pattern: 'bamboo_earth',
    seed: 4091,
  },
  {
    id: 'stage-37',
    label: '靶道水泥',
    baseColor: '#c1c4bc',
    accentColor: '#d2d5ce',
    grainColor: '#8f9489',
    lineColor: '#777d72',
    pattern: 'sniper_lanes',
    seed: 4111,
  },
  {
    id: 'stage-38',
    label: '人字港砖',
    baseColor: '#d0c4b2',
    accentColor: '#dfd5c6',
    grainColor: '#a2937c',
    lineColor: '#8a7c66',
    pattern: 'herringbone_brick',
    seed: 4127,
  },
  {
    id: 'stage-39',
    label: '防滑菱纹钢',
    baseColor: '#aeb6bc',
    accentColor: '#c2c9cf',
    grainColor: '#7d878f',
    lineColor: '#677179',
    pattern: 'diamond_plate',
    seed: 4139,
  },
  {
    id: 'stage-40',
    label: '量子晶圆',
    baseColor: '#b2c4cf',
    accentColor: '#c7d8e2',
    grainColor: '#7c96a7',
    lineColor: '#627e91',
    pattern: 'circuit_grid',
    seed: 4157,
  },

  // =========================================================================
  // CHAPTER 5 — 终极情怀 (Stages 41–50)
  // =========================================================================
  {
    id: 'stage-41',
    label: '2004经典土',
    baseColor: '#ddd0a6',
    accentColor: '#e9dfbc',
    grainColor: '#b5a36e',
    lineColor: '#9d8b58',
    pattern: 'classic_2004',
    seed: 5009,
  },
  {
    id: 'stage-42',
    label: '战车装配坪',
    baseColor: '#bcc0b8',
    accentColor: '#cdd1ca',
    grainColor: '#8a9085',
    lineColor: '#747a6f',
    pattern: 'factory_concrete',
    seed: 5021,
  },
  {
    id: 'stage-43',
    label: '金鹰神殿石',
    baseColor: '#dfd1b0',
    accentColor: '#ebe0c4',
    grainColor: '#b8a477',
    lineColor: '#9f8b5f',
    pattern: 'temple_carving',
    seed: 5039,
  },
  {
    id: 'stage-44',
    label: '稀树荒原',
    baseColor: '#d3c69c',
    accentColor: '#e1d6b2',
    grainColor: '#a69665',
    lineColor: '#8e7f51',
    pattern: 'savanna_earth',
    seed: 5051,
  },
  {
    id: 'stage-45',
    label: '星舰钛甲板',
    baseColor: '#b4bcc9',
    accentColor: '#c8cfdb',
    grainColor: '#818c9e',
    lineColor: '#697488',
    pattern: 'starship_hull',
    seed: 5077,
  },
  {
    id: 'stage-46',
    label: '赤岩红壤',
    baseColor: '#cfa896',
    accentColor: '#dfbeae',
    grainColor: '#a2715d',
    lineColor: '#895b48',
    pattern: 'laterite_crust',
    seed: 5087,
  },
  {
    id: 'stage-47',
    label: '极地盐霜',
    baseColor: '#ccd5dc',
    accentColor: '#dfe6ec',
    grainColor: '#96a5b0',
    lineColor: '#7d8e9a',
    pattern: 'salt_flat',
    seed: 5101,
  },
  {
    id: 'stage-48',
    label: '迷宫黑曜板',
    baseColor: '#b2b5be',
    accentColor: '#c5c8d0',
    grainColor: '#808491',
    lineColor: '#696e7c',
    pattern: 'obsidian_rock',
    seed: 5113,
  },
  {
    id: 'stage-49',
    label: '风暴停机坪',
    baseColor: '#acb5bf',
    accentColor: '#bfc8d1',
    grainColor: '#798593',
    lineColor: '#636f7d',
    pattern: 'storm_apron',
    seed: 5147,
  },
  {
    id: 'stage-50',
    label: '皇冠金纹石',
    baseColor: '#e1d6bc',
    accentColor: '#ede4cf',
    grainColor: '#bba97d',
    lineColor: '#a28f61',
    pattern: 'royal_marble',
    seed: 5171,
  },
];

export const ALL_STAGE_GROUND_IDS: readonly string[] = STAGE_GROUND_LIST.map((t) => t.id);

export const STAGE_GROUND_THEMES: Readonly<Record<string, GroundThemeSpec>> = Object.freeze(
  Object.fromEntries(STAGE_GROUND_LIST.map((spec) => [spec.id, spec])),
);

/** Deterministic FNV-1a hash for custom / test level ids outside stage-00..stage-50. */
function hashString(str: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

/** Deterministic fallback theme for any custom/test levelId. */
export function getStageGroundTheme(levelId: string): GroundThemeSpec {
  const exact = STAGE_GROUND_THEMES[levelId];
  if (exact) return exact;
  const idx = hashString(levelId || 'stage-00') % STAGE_GROUND_LIST.length;
  return STAGE_GROUND_LIST[idx];
}

/**
 * Pure zero-DOM helper returning the exact curated ground hex color for any stage id.
 * Safe to call in UI minimaps, preview cards, and headless Node/Vitest tests.
 */
export function getStageGroundColor(levelId: string): string {
  return getStageGroundTheme(levelId).baseColor;
}

// ============================================================================
// Seamless 256x256 Procedural Ground Tile Baker (Lazy Cached)
// ============================================================================

const tileCache = new Map<string, HTMLCanvasElement>();

function makeRng(seed: number): () => number {
  let s = (seed ^ 0x9e3779b9) >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function parseHex(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const n = parseInt(clean, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function rgba(hex: string, alpha: number): string {
  const [r, g, b] = parseHex(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/** Calls `fn(x + ox, y + oy)` across all periodic 256x256 wrap edges within `margin`. */
function drawWrapped(
  x: number,
  y: number,
  margin: number,
  fn: (wx: number, wy: number) => void,
): void {
  const S = GROUND_TILE_SIZE;
  const xs = [x];
  if (x < margin) xs.push(x + S);
  if (x > S - margin) xs.push(x - S);

  const ys = [y];
  if (y < margin) ys.push(y + S);
  if (y > S - margin) ys.push(y - S);

  for (const wx of xs) {
    for (const wy of ys) {
      fn(wx, wy);
    }
  }
}

/** Soft seamless ambient mottling so no ground feels flat or plastic. */
function paintAmbientMottling(
  ctx: CanvasRenderingContext2D,
  theme: GroundThemeSpec,
  rand: () => number,
  blobs = 14,
  alpha = 0.22,
): void {
  const S = GROUND_TILE_SIZE;
  for (let i = 0; i < blobs; i++) {
    const x = rand() * S;
    const y = rand() * S;
    const r = 28 + rand() * 44;
    const color = i % 2 === 0 ? theme.accentColor : theme.grainColor;
    const a = alpha * (0.55 + rand() * 0.45);
    drawWrapped(x, y, r, (wx, wy) => {
      const grad = ctx.createRadialGradient(wx, wy, 2, wx, wy, r);
      grad.addColorStop(0, rgba(color, a));
      grad.addColorStop(1, rgba(color, 0));
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(wx, wy, r, 0, Math.PI * 2);
      ctx.fill();
    });
  }
}

/** Seamless fine tactile mineral/soil micro-grain. */
function paintMicroGrain(
  ctx: CanvasRenderingContext2D,
  theme: GroundThemeSpec,
  rand: () => number,
  count = 420,
  alpha = 0.22,
): void {
  const S = GROUND_TILE_SIZE;
  for (let i = 0; i < count; i++) {
    const x = rand() * S;
    const y = rand() * S;
    const w = 1 + rand() * 2.1;
    const h = 1 + rand() * 1.7;
    const light = rand() > 0.56;
    ctx.fillStyle = rgba(
      light ? theme.accentColor : theme.grainColor,
      alpha * (0.45 + rand() * 0.55),
    );
    drawWrapped(x, y, 3, (wx, wy) => {
      ctx.fillRect(wx, wy, w, h);
    });
  }
}

/** Pixel-exact seamless periodic Voronoi renderer for cracked clay and crystalline salt flats. */
function paintPeriodicVoronoi(
  ctx: CanvasRenderingContext2D,
  theme: GroundThemeSpec,
  rand: () => number,
  seedCount: number,
  mode: 'crack' | 'ridge',
): void {
  const S = GROUND_TILE_SIZE;
  const pts: Array<[number, number, number]> = [];
  for (let i = 0; i < seedCount; i++) {
    pts.push([rand() * S, rand() * S, (rand() - 0.5) * 14]);
  }

  const img = ctx.getImageData(0, 0, S, S);
  const data = img.data;
  const [br, bg, bb] = parseHex(theme.baseColor);
  const [lr, lg, lb] = parseHex(mode === 'crack' ? theme.lineColor : theme.accentColor);
  const [ar, ag, ab] = parseHex(mode === 'crack' ? theme.accentColor : theme.lineColor);

  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      let d1 = 1e9;
      let d2 = 1e9;
      let tint = 0;
      for (let i = 0; i < seedCount; i++) {
        let dx = Math.abs(x - pts[i][0]);
        if (dx > 128) dx = 256 - dx;
        let dy = Math.abs(y - pts[i][1]);
        if (dy > 128) dy = 256 - dy;
        const d = Math.sqrt(dx * dx + dy * dy);
        if (d < d1) {
          d2 = d1;
          d1 = d;
          tint = pts[i][2];
        } else if (d < d2) {
          d2 = d;
        }
      }
      const edge = d2 - d1;
      const idx = (y * S + x) * 4;
      let r = br + tint;
      let g = bg + tint;
      let b = bb + tint;

      if (mode === 'crack') {
        if (edge < 1.8) {
          const t = 1 - edge / 1.8;
          r = r * (1 - t * 0.62) + lr * (t * 0.62);
          g = g * (1 - t * 0.62) + lg * (t * 0.62);
          b = b * (1 - t * 0.62) + lb * (t * 0.62);
        } else if (edge < 4.0) {
          const t = (4.0 - edge) / 2.2;
          r = r * (1 - t * 0.18) + ar * (t * 0.18);
          g = g * (1 - t * 0.18) + ag * (t * 0.18);
          b = b * (1 - t * 0.18) + ab * (t * 0.18);
        }
      } else {
        // Crystalline salt-flat polygon ridge
        if (edge < 2.2) {
          const t = 1 - edge / 2.2;
          r = r * (1 - t * 0.55) + lr * (t * 0.55);
          g = g * (1 - t * 0.55) + lg * (t * 0.55);
          b = b * (1 - t * 0.55) + lb * (t * 0.55);
        } else if (edge < 4.5) {
          const t = (4.5 - edge) / 2.3;
          r = r * (1 - t * 0.22) + ar * (t * 0.22);
          g = g * (1 - t * 0.22) + ag * (t * 0.22);
          b = b * (1 - t * 0.22) + ab * (t * 0.22);
        }
      }

      data[idx] = Math.max(0, Math.min(255, Math.round(r)));
      data[idx + 1] = Math.max(0, Math.min(255, Math.round(g)));
      data[idx + 2] = Math.max(0, Math.min(255, Math.round(b)));
      data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
}

/** Helper to draw staggered rectangular stone/brick/panel courses seamlessly on 256x256. */
function paintStaggeredSlabs(
  ctx: CanvasRenderingContext2D,
  theme: GroundThemeSpec,
  rand: () => number,
  slabW: number,
  slabH: number,
  jointAlpha = 0.28,
  highlightAlpha = 0.28,
  tintAlpha = 0.16,
  rivets = false,
): void {
  const S = GROUND_TILE_SIZE;
  const rows = Math.round(S / slabH);
  const cols = Math.round(S / slabW);

  for (let r = 0; r < rows; r++) {
    const y = r * slabH;
    const offset = r % 2 === 1 ? slabW * 0.5 : 0;
    for (let c = -1; c <= cols; c++) {
      const x = c * slabW + offset;
      // Deterministic per-wrapped-tile tint so left/right wrapped half-slabs match!
      const wrapCol = ((c % cols) + cols) % cols;
      const tone = ((wrapCol * 17 + r * 31 + theme.seed) % 7) / 6;
      ctx.fillStyle = rgba(
        tone > 0.5 ? theme.accentColor : theme.grainColor,
        Math.abs(tone - 0.5) * 2 * tintAlpha,
      );
      ctx.fillRect(x + 1, y + 1, slabW - 2, slabH - 2);

      // Subtle sunlit top-left bevel
      ctx.strokeStyle = rgba(theme.accentColor, highlightAlpha);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x + 1.5, y + slabH - 1.5);
      ctx.lineTo(x + 1.5, y + 1.5);
      ctx.lineTo(x + slabW - 1.5, y + 1.5);
      ctx.stroke();

      // Mortar / panel seam
      ctx.strokeStyle = rgba(theme.lineColor, jointAlpha);
      ctx.lineWidth = 1.25;
      ctx.strokeRect(x + 0.5, y + 0.5, slabW - 1, slabH - 1);

      if (rivets) {
        ctx.fillStyle = rgba(theme.lineColor, jointAlpha * 1.25);
        const pad = 5;
        ctx.beginPath();
        ctx.arc(x + pad, y + pad, 1.4, 0, Math.PI * 2);
        ctx.arc(x + slabW - pad, y + pad, 1.4, 0, Math.PI * 2);
        ctx.arc(x + pad, y + slabH - pad, 1.4, 0, Math.PI * 2);
        ctx.arc(x + slabW - pad, y + slabH - pad, 1.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  // Keep RNG consumed consistently
  rand();
}

function renderPattern(
  ctx: CanvasRenderingContext2D,
  theme: GroundThemeSpec,
  rand: () => number,
): void {
  const S = GROUND_TILE_SIZE;
  const TWO_PI = Math.PI * 2;

  switch (theme.pattern) {
    case 'proving_range': {
      paintAmbientMottling(ctx, theme, rand, 12, 0.2);
      // Clean 64x64 military firing-range concrete pads
      ctx.strokeStyle = rgba(theme.lineColor, 0.22);
      ctx.lineWidth = 1.2;
      for (let i = 0; i < S; i += 64) {
        ctx.beginPath();
        ctx.moveTo(i + 0.5, 0);
        ctx.lineTo(i + 0.5, S);
        ctx.moveTo(0, i + 0.5);
        ctx.lineTo(S, i + 0.5);
        ctx.stroke();
      }
      // Subtle range-yardage corner crosshairs
      ctx.strokeStyle = rgba(theme.lineColor, 0.34);
      ctx.lineWidth = 1.1;
      for (let gy = 32; gy < S; gy += 64) {
        for (let gx = 32; gx < S; gx += 64) {
          ctx.beginPath();
          ctx.moveTo(gx - 5, gy);
          ctx.lineTo(gx + 5, gy);
          ctx.moveTo(gx, gy - 5);
          ctx.lineTo(gx, gy + 5);
          ctx.stroke();
        }
      }
      paintMicroGrain(ctx, theme, rand, 460, 0.22);
      break;
    }

    case 'stone_flagstone': {
      paintAmbientMottling(ctx, theme, rand, 14, 0.2);
      paintStaggeredSlabs(ctx, theme, rand, 64, 32, 0.28, 0.34, 0.18, false);
      paintMicroGrain(ctx, theme, rand, 440, 0.22);
      break;
    }

    case 'hex_cobble': {
      paintAmbientMottling(ctx, theme, rand, 10, 0.18);
      // Seamless 32x32 pitched hexagons (exact period 256x256!)
      for (let row = -1; row <= 8; row++) {
        const cy = row * 32;
        const xOff = (row & 1) !== 0 ? 16 : 0;
        for (let col = -1; col <= 8; col++) {
          const cx = col * 32 + xOff;
          const wrapC = ((col % 8) + 8) % 8;
          const wrapR = ((row % 8) + 8) % 8;
          const shade = ((wrapC * 13 + wrapR * 29 + theme.seed) % 5) / 4;
          ctx.beginPath();
          ctx.moveTo(cx, cy - 22);
          ctx.lineTo(cx + 16, cy - 10);
          ctx.lineTo(cx + 16, cy + 10);
          ctx.lineTo(cx, cy + 22);
          ctx.lineTo(cx - 16, cy + 10);
          ctx.lineTo(cx - 16, cy - 10);
          ctx.closePath();

          ctx.fillStyle = rgba(
            shade > 0.5 ? theme.accentColor : theme.grainColor,
            Math.abs(shade - 0.5) * 0.32,
          );
          ctx.fill();
          ctx.strokeStyle = rgba(theme.lineColor, 0.3);
          ctx.lineWidth = 1.25;
          ctx.stroke();
        }
      }
      paintMicroGrain(ctx, theme, rand, 360, 0.18);
      break;
    }

    case 'venetian_paving': {
      paintAmbientMottling(ctx, theme, rand, 12, 0.16);
      // Crisp 32x32 sunlit travertine walkway stones sized to 1-tank-wide (32px) dry causeways
      const step = 32;
      for (let r = 0; r < 8; r++) {
        const y = r * step;
        const off = (r & 1) === 1 ? 16 : 0;
        for (let c = -1; c <= 8; c++) {
          const x = c * step + off;
          const wrapC = ((c % 8) + 8) % 8;
          const tone = ((wrapC * 13 + r * 29 + theme.seed) % 7) / 6;
          ctx.fillStyle = rgba(
            tone > 0.5 ? theme.accentColor : theme.grainColor,
            Math.abs(tone - 0.5) * 0.24,
          );
          ctx.fillRect(x + 1, y + 1, step - 2, step - 2);

          // Bright sunlit travertine bevel highlight
          ctx.strokeStyle = rgba(theme.accentColor, 0.48);
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(x + 1.5, y + step - 1.5);
          ctx.lineTo(x + 1.5, y + 1.5);
          ctx.lineTo(x + step - 1.5, y + 1.5);
          ctx.stroke();

          // Clean warm sandstone mortar seam
          ctx.strokeStyle = rgba(theme.lineColor, 0.28);
          ctx.lineWidth = 1.15;
          ctx.strokeRect(x + 0.5, y + 0.5, step - 1, step - 1);

          // Subtle recessed Venetian stone inlay groove
          ctx.strokeStyle = rgba(theme.lineColor, 0.12);
          ctx.lineWidth = 0.85;
          ctx.strokeRect(x + 4, y + 4, step - 8, step - 8);
        }
      }
      paintMicroGrain(ctx, theme, rand, 360, 0.16);
      break;
    }

    case 'pine_needles': {
      paintAmbientMottling(ctx, theme, rand, 18, 0.26);
      // Hundreds of slender fallen redwood pine needles (wrapped seamlessly)
      ctx.lineCap = 'round';
      for (let i = 0; i < 240; i++) {
        const x = rand() * S;
        const y = rand() * S;
        const ang = rand() * TWO_PI;
        const len = 6 + rand() * 8;
        const dx = Math.cos(ang) * len * 0.5;
        const dy = Math.sin(ang) * len * 0.5;
        ctx.strokeStyle = rgba(
          i % 3 === 0 ? theme.lineColor : theme.grainColor,
          0.22 + rand() * 0.2,
        );
        ctx.lineWidth = 1 + rand() * 0.6;
        drawWrapped(x, y, len, (wx, wy) => {
          ctx.beginPath();
          ctx.moveTo(wx - dx, wy - dy);
          ctx.lineTo(wx + dx, wy + dy);
          ctx.stroke();
        });
      }
      paintMicroGrain(ctx, theme, rand, 320, 0.18);
      break;
    }

    case 'sand_ripples': {
      paintAmbientMottling(ctx, theme, rand, 12, 0.18);
      // Sweeping periodic wind-sculpted desert sand ripples
      const bands = 16;
      const step = S / bands;
      for (let i = 0; i < bands; i++) {
        const baseY = i * step;
        const phase = i * 0.7;
        // Shadow trough
        ctx.strokeStyle = rgba(theme.grainColor, 0.28);
        ctx.lineWidth = 4.2;
        ctx.beginPath();
        for (let x = 0; x <= S; x += 4) {
          const wy =
            baseY +
            Math.sin((x / S) * TWO_PI * 2 + phase) * 3.8 +
            Math.cos((x / S) * TWO_PI * 3 - phase) * 1.4;
          if (x === 0) ctx.moveTo(x, wy);
          else ctx.lineTo(x, wy);
        }
        ctx.stroke();

        // Sunlit dune crest
        ctx.strokeStyle = rgba(theme.accentColor, 0.45);
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        for (let x = 0; x <= S; x += 4) {
          const wy =
            baseY -
            2.4 +
            Math.sin((x / S) * TWO_PI * 2 + phase) * 3.8 +
            Math.cos((x / S) * TWO_PI * 3 - phase) * 1.4;
          if (x === 0) ctx.moveTo(x, wy);
          else ctx.lineTo(x, wy);
        }
        ctx.stroke();
      }
      paintMicroGrain(ctx, theme, rand, 500, 0.2);
      break;
    }

    case 'limestone_ripples': {
      paintAmbientMottling(ctx, theme, rand, 14, 0.2);
      // Subtle weathered desert-limestone bedding planes under windblown sand
      paintStaggeredSlabs(ctx, theme, rand, 64, 32, 0.14, 0.18, 0.1, false);
      // Fine crisp wind-rippled desert sand striations (classic Tank 2004 grey-brick maze ground)
      const ripples = 24;
      const rStep = S / ripples;
      for (let i = 0; i < ripples; i++) {
        const y0 = i * rStep;
        const phase = i * 0.85;
        ctx.strokeStyle = rgba(theme.grainColor, 0.22);
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        for (let x = 0; x <= S; x += 4) {
          const wy =
            y0 +
            Math.sin((x / S) * TWO_PI * 3 + phase) * 2.1 +
            Math.cos((x / S) * TWO_PI * 2 - phase) * 1.1;
          if (x === 0) ctx.moveTo(x, wy);
          else ctx.lineTo(x, wy);
        }
        ctx.stroke();

        ctx.strokeStyle = rgba(theme.accentColor, 0.34);
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        for (let x = 0; x <= S; x += 4) {
          const wy =
            y0 -
            1.6 +
            Math.sin((x / S) * TWO_PI * 3 + phase) * 2.1 +
            Math.cos((x / S) * TWO_PI * 2 - phase) * 1.1;
          if (x === 0) ctx.moveTo(x, wy);
          else ctx.lineTo(x, wy);
        }
        ctx.stroke();
      }
      // Subtle desert pebble flecks along sandy limestone corridors
      for (let i = 0; i < 48; i++) {
        const x = rand() * S;
        const y = rand() * S;
        const r = 1.1 + rand() * 1.8;
        drawWrapped(x, y, 4, (wx, wy) => {
          ctx.fillStyle = rgba(theme.lineColor, 0.2);
          ctx.beginPath();
          ctx.ellipse(wx, wy, r * 1.2, r * 0.75, rand() * Math.PI, 0, TWO_PI);
          ctx.fill();
        });
      }
      paintMicroGrain(ctx, theme, rand, 480, 0.2);
      break;
    }

    case 'cracked_clay': {
      paintPeriodicVoronoi(ctx, theme, rand, 24, 'crack');
      paintMicroGrain(ctx, theme, rand, 360, 0.18);
      break;
    }

    case 'frozen_slate': {
      paintAmbientMottling(ctx, theme, rand, 14, 0.24);
      paintStaggeredSlabs(ctx, theme, rand, 64, 32, 0.22, 0.32, 0.14, false);
      // Delicate diagonal crystalline frost veins
      ctx.strokeStyle = rgba(theme.accentColor, 0.36);
      ctx.lineWidth = 1.2;
      for (let i = 0; i < 18; i++) {
        const x = rand() * S;
        const y = rand() * S;
        const ang = (rand() - 0.5) * 1.6;
        const len = 18 + rand() * 26;
        drawWrapped(x, y, len, (wx, wy) => {
          ctx.beginPath();
          ctx.moveTo(wx, wy);
          ctx.lineTo(wx + Math.cos(ang) * len * 0.5, wy + Math.sin(ang) * len * 0.5 + 3);
          ctx.lineTo(wx + Math.cos(ang) * len, wy + Math.sin(ang) * len);
          ctx.stroke();
        });
      }
      paintMicroGrain(ctx, theme, rand, 340, 0.18);
      break;
    }

    case 'ceremonial_granite': {
      paintAmbientMottling(ctx, theme, rand, 12, 0.16);
      // 64x64 formal granite plaza slabs with corner diamond accents
      for (let gy = 0; gy < S; gy += 64) {
        for (let gx = 0; gx < S; gx += 64) {
          ctx.strokeStyle = rgba(theme.lineColor, 0.28);
          ctx.lineWidth = 1.3;
          ctx.strokeRect(gx + 0.5, gy + 0.5, 63, 63);
          ctx.strokeStyle = rgba(theme.accentColor, 0.32);
          ctx.lineWidth = 1;
          ctx.strokeRect(gx + 2, gy + 2, 60, 60);

          // Tiny corner diamond medallion
          ctx.fillStyle = rgba(theme.lineColor, 0.22);
          ctx.beginPath();
          ctx.moveTo(gx, gy - 5);
          ctx.lineTo(gx + 5, gy);
          ctx.lineTo(gx, gy + 5);
          ctx.lineTo(gx - 5, gy);
          ctx.closePath();
          ctx.fill();
        }
      }
      // Feldspar granite speckles
      paintMicroGrain(ctx, theme, rand, 620, 0.24);
      break;
    }

    case 'tarmac_runway': {
      paintAmbientMottling(ctx, theme, rand, 12, 0.18);
      // Longitudinal concrete/tarmac expansion lanes (64x128)
      ctx.strokeStyle = rgba(theme.lineColor, 0.26);
      ctx.lineWidth = 1.4;
      for (let x = 0; x < S; x += 64) {
        ctx.beginPath();
        ctx.moveTo(x + 0.5, 0);
        ctx.lineTo(x + 0.5, S);
        ctx.stroke();
      }
      for (let y = 0; y < S; y += 128) {
        ctx.beginPath();
        ctx.moveTo(0, y + 0.5);
        ctx.lineTo(S, y + 0.5);
        ctx.stroke();
      }
      // Subtle brushed tarmac grain lines
      ctx.strokeStyle = rgba(theme.grainColor, 0.14);
      ctx.lineWidth = 1;
      for (let y = 4; y < S; y += 8) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(S, y);
        ctx.stroke();
      }
      // Faint runway centerline dashes
      ctx.fillStyle = rgba(theme.accentColor, 0.38);
      for (let y = 16; y < S; y += 64) {
        ctx.fillRect(126, y, 4, 24);
      }
      paintMicroGrain(ctx, theme, rand, 460, 0.22);
      break;
    }

    case 'industrial_plate': {
      paintAmbientMottling(ctx, theme, rand, 10, 0.18);
      paintStaggeredSlabs(ctx, theme, rand, 64, 64, 0.34, 0.32, 0.16, true);
      paintMicroGrain(ctx, theme, rand, 320, 0.18);
      break;
    }

    case 'zen_gravel': {
      paintAmbientMottling(ctx, theme, rand, 10, 0.14);
      // Serene periodic karesansui raked gravel grooves
      const grooves = 32;
      const step = S / grooves;
      for (let i = 0; i < grooves; i++) {
        const y0 = i * step;
        ctx.strokeStyle = rgba(theme.lineColor, 0.24);
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        for (let x = 0; x <= S; x += 4) {
          const wy = y0 + Math.sin((x / S) * TWO_PI) * 5;
          if (x === 0) ctx.moveTo(x, wy);
          else ctx.lineTo(x, wy);
        }
        ctx.stroke();

        ctx.strokeStyle = rgba(theme.accentColor, 0.35);
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (let x = 0; x <= S; x += 4) {
          const wy = y0 - 1.6 + Math.sin((x / S) * TWO_PI) * 5;
          if (x === 0) ctx.moveTo(x, wy);
          else ctx.lineTo(x, wy);
        }
        ctx.stroke();
      }
      // Two smooth nestled zen stones with concentric rings
      const stones: Array<[number, number, number]> = [
        [72, 84, 11],
        [194, 198, 9],
      ];
      for (const [sx, sy, sr] of stones) {
        ctx.strokeStyle = rgba(theme.lineColor, 0.22);
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(sx, sy, sr + 8, 0, TWO_PI);
        ctx.stroke();
        ctx.fillStyle = rgba(theme.grainColor, 0.45);
        ctx.beginPath();
        ctx.ellipse(sx, sy, sr, sr * 0.72, 0.3, 0, TWO_PI);
        ctx.fill();
      }
      paintMicroGrain(ctx, theme, rand, 360, 0.16);
      break;
    }

    case 'marble_checker': {
      // Subtle low-contrast royal checkerboard (64x64) with marble veins
      const size = 64;
      for (let r = 0; r < 4; r++) {
        for (let c = 0; c < 4; c++) {
          const isLight = (r + c) % 2 === 0;
          ctx.fillStyle = rgba(
            isLight ? theme.accentColor : theme.grainColor,
            isLight ? 0.38 : 0.2,
          );
          ctx.fillRect(c * size, r * size, size, size);
          ctx.strokeStyle = rgba(theme.lineColor, 0.2);
          ctx.lineWidth = 1;
          ctx.strokeRect(c * size + 0.5, r * size + 0.5, size - 1, size - 1);
        }
      }
      // Delicate diagonal marble veins (wrapped)
      ctx.strokeStyle = rgba(theme.lineColor, 0.16);
      ctx.lineWidth = 1.1;
      for (let i = 0; i < 14; i++) {
        const x = rand() * S;
        const y = rand() * S;
        const len = 36 + rand() * 44;
        drawWrapped(x, y, len, (wx, wy) => {
          ctx.beginPath();
          ctx.moveTo(wx, wy);
          ctx.bezierCurveTo(
            wx + len * 0.3,
            wy + len * 0.15,
            wx + len * 0.65,
            wy + len * 0.48,
            wx + len,
            wy + len * 0.6,
          );
          ctx.stroke();
        });
      }
      paintMicroGrain(ctx, theme, rand, 240, 0.12);
      break;
    }

    case 'cobblestone': {
      paintAmbientMottling(ctx, theme, rand, 12, 0.22);
      // Rounded mossy old-fortress cobbles (32x16 staggered)
      const cw = 32;
      const ch = 16;
      for (let r = 0; r < 16; r++) {
        const y = r * ch;
        const off = r % 2 === 1 ? cw * 0.5 : 0;
        for (let c = -1; c <= 8; c++) {
          const x = c * cw + off;
          const wrapC = ((c % 8) + 8) % 8;
          const shade = ((wrapC * 19 + r * 11 + theme.seed) % 5) / 4;
          const rx = x + 2;
          const ry = y + 2;
          const rw = cw - 4;
          const rh = ch - 4;
          const rad = 4;
          ctx.beginPath();
          ctx.moveTo(rx + rad, ry);
          ctx.lineTo(rx + rw - rad, ry);
          ctx.quadraticCurveTo(rx + rw, ry, rx + rw, ry + rad);
          ctx.lineTo(rx + rw, ry + rh - rad);
          ctx.quadraticCurveTo(rx + rw, ry + rh, rx + rw - rad, ry + rh);
          ctx.lineTo(rx + rad, ry + rh);
          ctx.quadraticCurveTo(rx, ry + rh, rx, ry + rh - rad);
          ctx.lineTo(rx, ry + rad);
          ctx.quadraticCurveTo(rx, ry, rx + rad, ry);
          ctx.closePath();
          ctx.fillStyle = rgba(
            shade > 0.5 ? theme.accentColor : theme.grainColor,
            Math.abs(shade - 0.5) * 0.34,
          );
          ctx.fill();
          ctx.strokeStyle = rgba(theme.lineColor, 0.28);
          ctx.lineWidth = 1.2;
          ctx.stroke();
        }
      }
      paintMicroGrain(ctx, theme, rand, 320, 0.18);
      break;
    }

    case 'glacier_frost': {
      paintAmbientMottling(ctx, theme, rand, 16, 0.28);
      // Crisp translucent-feel skate scratches & glacial stress fractures
      for (let i = 0; i < 24; i++) {
        const x = rand() * S;
        const y = rand() * S;
        const ang = rand() * TWO_PI;
        const len = 24 + rand() * 44;
        ctx.strokeStyle = rgba(
          i % 2 === 0 ? '#ffffff' : theme.lineColor,
          i % 2 === 0 ? 0.38 : 0.2,
        );
        ctx.lineWidth = i % 3 === 0 ? 1.4 : 0.9;
        drawWrapped(x, y, len, (wx, wy) => {
          ctx.beginPath();
          ctx.moveTo(wx, wy);
          ctx.quadraticCurveTo(
            wx + Math.cos(ang + 0.18) * len * 0.5,
            wy + Math.sin(ang + 0.18) * len * 0.5,
            wx + Math.cos(ang) * len,
            wy + Math.sin(ang) * len,
          );
          ctx.stroke();
        });
      }
      paintMicroGrain(ctx, theme, rand, 260, 0.16);
      break;
    }

    case 'river_pebbles': {
      paintAmbientMottling(ctx, theme, rand, 14, 0.22);
      // Subtle horizontal alluvial silt flow ripples
      for (let y = 16; y < S; y += 32) {
        ctx.strokeStyle = rgba(theme.accentColor, 0.26);
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let x = 0; x <= S; x += 8) {
          const wy = y + Math.sin((x / S) * TWO_PI * 2 + y * 0.05) * 3;
          if (x === 0) ctx.moveTo(x, wy);
          else ctx.lineTo(x, wy);
        }
        ctx.stroke();
      }
      // Smooth water-worn oval river pebbles
      for (let i = 0; i < 110; i++) {
        const x = rand() * S;
        const y = rand() * S;
        const rx = 3 + rand() * 5;
        const ry = 2 + rand() * 3.2;
        const rot = rand() * Math.PI;
        const light = i % 3 === 0;
        drawWrapped(x, y, rx + 2, (wx, wy) => {
          ctx.fillStyle = rgba(
            light ? theme.accentColor : theme.grainColor,
            0.22 + rand() * 0.16,
          );
          ctx.beginPath();
          ctx.ellipse(wx, wy, rx, ry, rot, 0, TWO_PI);
          ctx.fill();
          ctx.strokeStyle = rgba(theme.lineColor, 0.2);
          ctx.lineWidth = 0.8;
          ctx.stroke();
        });
      }
      paintMicroGrain(ctx, theme, rand, 320, 0.18);
      break;
    }

    case 'mud_trench': {
      paintAmbientMottling(ctx, theme, rand, 18, 0.26);
      // Subtle parallel tank-track cleat bands across trench loam
      const trackYs = [52, 74, 180, 202];
      for (const ty of trackYs) {
        ctx.fillStyle = rgba(theme.grainColor, 0.18);
        ctx.fillRect(0, ty - 5, S, 10);
        ctx.strokeStyle = rgba(theme.lineColor, 0.24);
        ctx.lineWidth = 1.4;
        for (let x = 4; x < S; x += 12) {
          ctx.beginPath();
          ctx.moveTo(x, ty - 4);
          ctx.lineTo(x, ty + 4);
          ctx.stroke();
        }
      }
      paintMicroGrain(ctx, theme, rand, 460, 0.24);
      break;
    }

    case 'moss_soil': {
      paintAmbientMottling(ctx, theme, rand, 22, 0.3);
      // Soft organic moss cushion pads & woodland speckles
      for (let i = 0; i < 64; i++) {
        const x = rand() * S;
        const y = rand() * S;
        const r = 5 + rand() * 11;
        drawWrapped(x, y, r, (wx, wy) => {
          ctx.fillStyle = rgba(
            i % 2 === 0 ? theme.grainColor : theme.accentColor,
            0.16 + rand() * 0.14,
          );
          ctx.beginPath();
          ctx.ellipse(wx, wy, r, r * 0.72, rand() * Math.PI, 0, TWO_PI);
          ctx.fill();
        });
      }
      paintMicroGrain(ctx, theme, rand, 420, 0.22);
      break;
    }

    case 'canyon_strata': {
      // Layered pale mineral sandstone horizontal bands
      for (let y = 0; y < S; y += 16) {
        const light = (y / 16) % 2 === 0;
        ctx.fillStyle = rgba(
          light ? theme.accentColor : theme.grainColor,
          light ? 0.2 : 0.16,
        );
        ctx.beginPath();
        ctx.moveTo(0, y);
        for (let x = 0; x <= S; x += 8) {
          ctx.lineTo(x, y + Math.sin((x / S) * TWO_PI * 2 + y * 0.08) * 3);
        }
        ctx.lineTo(S, y + 16);
        ctx.lineTo(0, y + 16);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = rgba(theme.lineColor, 0.18);
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (let x = 0; x <= S; x += 8) {
          const wy = y + Math.sin((x / S) * TWO_PI * 2 + y * 0.08) * 3;
          if (x === 0) ctx.moveTo(x, wy);
          else ctx.lineTo(x, wy);
        }
        ctx.stroke();
      }
      paintMicroGrain(ctx, theme, rand, 420, 0.2);
      break;
    }

    case 'mosaic_sand': {
      paintAmbientMottling(ctx, theme, rand, 10, 0.16);
      // Delicate 32x32 stone tesserae with nested diamond inlays
      const step = 32;
      for (let gy = 0; gy < S; gy += step) {
        for (let gx = 0; gx < S; gx += step) {
          ctx.strokeStyle = rgba(theme.lineColor, 0.24);
          ctx.lineWidth = 1;
          ctx.strokeRect(gx + 0.5, gy + 0.5, step - 1, step - 1);

          ctx.beginPath();
          ctx.moveTo(gx + step * 0.5, gy + 4);
          ctx.lineTo(gx + step - 4, gy + step * 0.5);
          ctx.lineTo(gx + step * 0.5, gy + step - 4);
          ctx.lineTo(gx + 4, gy + step * 0.5);
          ctx.closePath();
          ctx.fillStyle = rgba(
            ((gx + gy) / step) % 2 === 0 ? theme.accentColor : theme.grainColor,
            0.22,
          );
          ctx.fill();
          ctx.strokeStyle = rgba(theme.lineColor, 0.18);
          ctx.stroke();
        }
      }
      paintMicroGrain(ctx, theme, rand, 280, 0.15);
      break;
    }

    case 'volcanic_ash': {
      paintAmbientMottling(ctx, theme, rand, 20, 0.26);
      // Small weathered basalt pores + faint warm mineral fissure lines
      for (let i = 0; i < 95; i++) {
        const x = rand() * S;
        const y = rand() * S;
        const r = 1.5 + rand() * 3.8;
        drawWrapped(x, y, r + 2, (wx, wy) => {
          ctx.fillStyle = rgba(theme.lineColor, 0.22);
          ctx.beginPath();
          ctx.arc(wx, wy, r, 0, TWO_PI);
          ctx.fill();
          ctx.fillStyle = rgba(theme.accentColor, 0.2);
          ctx.beginPath();
          ctx.arc(wx - r * 0.25, wy - r * 0.25, r * 0.5, 0, TWO_PI);
          ctx.fill();
        });
      }
      // Subtle warm mineral vein lines (muted terracotta, never neon!)
      ctx.strokeStyle = 'rgba(168, 108, 78, 0.2)';
      ctx.lineWidth = 1.2;
      for (let i = 0; i < 10; i++) {
        const x = rand() * S;
        const y = rand() * S;
        const ang = rand() * TWO_PI;
        const len = 22 + rand() * 28;
        drawWrapped(x, y, len, (wx, wy) => {
          ctx.beginPath();
          ctx.moveTo(wx, wy);
          ctx.lineTo(wx + Math.cos(ang) * len * 0.5, wy + Math.sin(ang) * len * 0.5 + 4);
          ctx.lineTo(wx + Math.cos(ang) * len, wy + Math.sin(ang) * len);
          ctx.stroke();
        });
      }
      paintMicroGrain(ctx, theme, rand, 460, 0.22);
      break;
    }

    case 'great_wall_stone': {
      paintAmbientMottling(ctx, theme, rand, 12, 0.2);
      // Wide weathered mountain-pass flagstones (64x32) with transverse drainage grooves
      paintStaggeredSlabs(ctx, theme, rand, 64, 32, 0.3, 0.3, 0.2, false);
      paintMicroGrain(ctx, theme, rand, 440, 0.22);
      break;
    }

    case 'ice_tiles': {
      paintAmbientMottling(ctx, theme, rand, 10, 0.16);
      // Crisp geometric 64x64 ice blocks with diagonal crystal facet highlights
      const size = 64;
      for (let gy = 0; gy < S; gy += size) {
        for (let gx = 0; gx < S; gx += size) {
          // Subtle diagonal facet highlight
          ctx.fillStyle = rgba('#ffffff', 0.22);
          ctx.beginPath();
          ctx.moveTo(gx, gy);
          ctx.lineTo(gx + size, gy);
          ctx.lineTo(gx, gy + size);
          ctx.closePath();
          ctx.fill();

          ctx.strokeStyle = rgba(theme.lineColor, 0.26);
          ctx.lineWidth = 1.2;
          ctx.strokeRect(gx + 0.5, gy + 0.5, size - 1, size - 1);

          ctx.strokeStyle = rgba('#ffffff', 0.42);
          ctx.lineWidth = 1;
          ctx.strokeRect(gx + 2, gy + 2, size - 4, size - 4);
        }
      }
      paintMicroGrain(ctx, theme, rand, 220, 0.14);
      break;
    }

    case 'iron_grate': {
      paintAmbientMottling(ctx, theme, rand, 10, 0.14);
      // Periodic crisp metal grating lattice (16px pitch) + bolted 128px cross-girders
      ctx.strokeStyle = rgba(theme.lineColor, 0.22);
      ctx.lineWidth = 1;
      for (let i = 0; i < S; i += 16) {
        ctx.beginPath();
        ctx.moveTo(i + 0.5, 0);
        ctx.lineTo(i + 0.5, S);
        ctx.moveTo(0, i + 0.5);
        ctx.lineTo(S, i + 0.5);
        ctx.stroke();
      }
      // Subtle girder seams at 128px
      ctx.strokeStyle = rgba(theme.lineColor, 0.38);
      ctx.lineWidth = 2.4;
      for (let i = 0; i < S; i += 128) {
        ctx.beginPath();
        ctx.moveTo(i + 1, 0);
        ctx.lineTo(i + 1, S);
        ctx.moveTo(0, i + 1);
        ctx.lineTo(S, i + 1);
        ctx.stroke();
      }
      paintMicroGrain(ctx, theme, rand, 280, 0.14);
      break;
    }

    case 'meadow_grass': {
      paintAmbientMottling(ctx, theme, rand, 16, 0.22);
      // Breezy periodic diagonal pasture mower/wind bands
      ctx.fillStyle = rgba(theme.accentColor, 0.18);
      for (let k = -256; k < 512; k += 64) {
        ctx.beginPath();
        ctx.moveTo(k, 0);
        ctx.lineTo(k + 32, 0);
        ctx.lineTo(k + 32 - S, S);
        ctx.lineTo(k - S, S);
        ctx.closePath();
        ctx.fill();
      }
      // Delicate scattered grass blade tufts
      ctx.strokeStyle = rgba(theme.lineColor, 0.28);
      ctx.lineWidth = 1.1;
      ctx.lineCap = 'round';
      for (let i = 0; i < 90; i++) {
        const x = rand() * S;
        const y = rand() * S;
        drawWrapped(x, y, 8, (wx, wy) => {
          ctx.beginPath();
          ctx.moveTo(wx, wy);
          ctx.lineTo(wx - 2.5, wy - 5);
          ctx.moveTo(wx, wy);
          ctx.lineTo(wx + 0.5, wy - 6);
          ctx.moveTo(wx, wy);
          ctx.lineTo(wx + 3, wy - 4.5);
          ctx.stroke();
        });
      }
      paintMicroGrain(ctx, theme, rand, 320, 0.16);
      break;
    }

    case 'coral_sand': {
      paintAmbientMottling(ctx, theme, rand, 14, 0.2);
      // Delicate scalloped coastal tide curves
      for (let i = 0; i < 8; i++) {
        const y0 = i * 32 + 12;
        ctx.strokeStyle = rgba(theme.grainColor, 0.2);
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let x = 0; x <= S; x += 4) {
          const wy = y0 + Math.abs(Math.sin((x / S) * TWO_PI * 2 + i * 0.9)) * 6;
          if (x === 0) ctx.moveTo(x, wy);
          else ctx.lineTo(x, wy);
        }
        ctx.stroke();
      }
      // Tiny pale coral & shell specks
      for (let i = 0; i < 65; i++) {
        const x = rand() * S;
        const y = rand() * S;
        const r = 1.2 + rand() * 2.1;
        drawWrapped(x, y, 4, (wx, wy) => {
          ctx.fillStyle =
            i % 3 === 0 ? 'rgba(232, 184, 172, 0.45)' : rgba(theme.accentColor, 0.5);
          ctx.beginPath();
          ctx.arc(wx, wy, r, 0, TWO_PI);
          ctx.fill();
        });
      }
      paintMicroGrain(ctx, theme, rand, 440, 0.18);
      break;
    }

    case 'diagonal_strata': {
      paintAmbientMottling(ctx, theme, rand, 10, 0.16);
      // Exact 45-degree periodic geological slate bands
      for (let k = -256; k < 512; k += 32) {
        ctx.fillStyle = rgba(
          ((k / 32) & 1) === 0 ? theme.accentColor : theme.grainColor,
          0.18,
        );
        ctx.beginPath();
        ctx.moveTo(k, 0);
        ctx.lineTo(k + 16, 0);
        ctx.lineTo(k + 16 + S, S);
        ctx.lineTo(k + S, S);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = rgba(theme.lineColor, 0.22);
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(k, 0);
        ctx.lineTo(k + S, S);
        ctx.stroke();
      }
      paintMicroGrain(ctx, theme, rand, 360, 0.18);
      break;
    }

    case 'shingle_gravel': {
      paintAmbientMottling(ctx, theme, rand, 14, 0.2);
      // Dense coastal shingle stones
      for (let i = 0; i < 210; i++) {
        const x = rand() * S;
        const y = rand() * S;
        const rx = 2.2 + rand() * 3.8;
        const ry = 1.6 + rand() * 2.6;
        const rot = rand() * Math.PI;
        const pick = i % 3;
        drawWrapped(x, y, rx + 2, (wx, wy) => {
          ctx.fillStyle = rgba(
            pick === 0 ? theme.accentColor : pick === 1 ? theme.grainColor : theme.lineColor,
            0.22 + rand() * 0.14,
          );
          ctx.beginPath();
          ctx.ellipse(wx, wy, rx, ry, rot, 0, TWO_PI);
          ctx.fill();
        });
      }
      paintMicroGrain(ctx, theme, rand, 360, 0.2);
      break;
    }

    case 'ashlar_masonry': {
      paintAmbientMottling(ctx, theme, rand, 12, 0.18);
      paintStaggeredSlabs(ctx, theme, rand, 64, 32, 0.26, 0.36, 0.14, false);
      // Subtle vertical chisel-dressed stone lines inside blocks
      ctx.strokeStyle = rgba(theme.grainColor, 0.12);
      ctx.lineWidth = 0.8;
      for (let x = 8; x < S; x += 16) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, S);
        ctx.stroke();
      }
      paintMicroGrain(ctx, theme, rand, 340, 0.18);
      break;
    }

    case 'autumn_leaves': {
      paintAmbientMottling(ctx, theme, rand, 16, 0.22);
      // Muted russet, amber, and gold fallen autumn leaves (wrapped seamlessly)
      const leafPalette = ['#b86b42', '#c88c4b', '#a85a3a', '#d1a35a'];
      for (let i = 0; i < 115; i++) {
        const x = rand() * S;
        const y = rand() * S;
        const r = 3 + rand() * 3.8;
        const rot = rand() * TWO_PI;
        const col = leafPalette[i % leafPalette.length];
        drawWrapped(x, y, r + 3, (wx, wy) => {
          ctx.save();
          ctx.translate(wx, wy);
          ctx.rotate(rot);
          ctx.fillStyle = rgba(col, 0.34);
          ctx.beginPath();
          ctx.ellipse(0, 0, r * 1.25, r * 0.65, 0, 0, TWO_PI);
          ctx.fill();
          ctx.strokeStyle = rgba(theme.lineColor, 0.22);
          ctx.lineWidth = 0.7;
          ctx.beginPath();
          ctx.moveTo(-r, 0);
          ctx.lineTo(r, 0);
          ctx.stroke();
          ctx.restore();
        });
      }
      paintMicroGrain(ctx, theme, rand, 360, 0.18);
      break;
    }

    case 'carrier_deck': {
      paintAmbientMottling(ctx, theme, rand, 12, 0.16);
      // Naval flight deck non-skid plating seams (128x64)
      ctx.strokeStyle = rgba(theme.lineColor, 0.28);
      ctx.lineWidth = 1.2;
      for (let y = 0; y < S; y += 64) {
        ctx.beginPath();
        ctx.moveTo(0, y + 0.5);
        ctx.lineTo(S, y + 0.5);
        ctx.stroke();
      }
      for (let x = 0; x < S; x += 128) {
        ctx.beginPath();
        ctx.moveTo(x + 0.5, 0);
        ctx.lineTo(x + 0.5, S);
        ctx.stroke();
      }
      // Subtle recessed tie-down pad stars (64x64 grid)
      ctx.strokeStyle = rgba(theme.lineColor, 0.36);
      ctx.lineWidth = 1.2;
      for (let gy = 32; gy < S; gy += 64) {
        for (let gx = 32; gx < S; gx += 64) {
          ctx.beginPath();
          ctx.arc(gx, gy, 3.2, 0, TWO_PI);
          ctx.moveTo(gx - 5, gy);
          ctx.lineTo(gx + 5, gy);
          ctx.moveTo(gx, gy - 5);
          ctx.lineTo(gx, gy + 5);
          ctx.stroke();
        }
      }
      // Subtle weathered deck guide dash
      ctx.fillStyle = rgba('#e5d9b8', 0.3);
      for (let y = 12; y < S; y += 64) {
        ctx.fillRect(62, y, 4, 28);
      }
      paintMicroGrain(ctx, theme, rand, 520, 0.2);
      break;
    }

    case 'arena_sand': {
      paintAmbientMottling(ctx, theme, rand, 14, 0.2);
      // Swept Roman colosseum rake arcs + faint chariot track pairs
      for (let y = 8; y < S; y += 16) {
        ctx.strokeStyle = rgba(theme.grainColor, 0.2);
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        for (let x = 0; x <= S; x += 4) {
          const wy = y + Math.sin((x / S) * TWO_PI) * 4;
          if (x === 0) ctx.moveTo(x, wy);
          else ctx.lineTo(x, wy);
        }
        ctx.stroke();
      }
      // Subtle twin chariot wheel grooves
      ctx.strokeStyle = rgba(theme.lineColor, 0.18);
      ctx.lineWidth = 3;
      for (const y of [88, 120]) {
        ctx.beginPath();
        for (let x = 0; x <= S; x += 4) {
          const wy = y + Math.sin((x / S) * TWO_PI) * 6;
          if (x === 0) ctx.moveTo(x, wy);
          else ctx.lineTo(x, wy);
        }
        ctx.stroke();
      }
      paintMicroGrain(ctx, theme, rand, 480, 0.22);
      break;
    }

    case 'red_sandstone': {
      paintAmbientMottling(ctx, theme, rand, 14, 0.22);
      paintStaggeredSlabs(ctx, theme, rand, 64, 32, 0.28, 0.3, 0.18, false);
      // Wind-scoured horizontal sandstone striations
      ctx.strokeStyle = rgba(theme.grainColor, 0.16);
      ctx.lineWidth = 1;
      for (let y = 5; y < S; y += 11) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(S, y);
        ctx.stroke();
      }
      paintMicroGrain(ctx, theme, rand, 420, 0.2);
      break;
    }

    case 'highway_asphalt': {
      paintAmbientMottling(ctx, theme, rand, 10, 0.16);
      // Smooth expressway tarmac with subtle dual lane dashes
      ctx.fillStyle = rgba(theme.accentColor, 0.12);
      ctx.fillRect(24, 0, 80, S);
      ctx.fillRect(152, 0, 80, S);

      ctx.fillStyle = rgba('#ede6d3', 0.34);
      for (let y = 10; y < S; y += 64) {
        ctx.fillRect(126, y, 4, 28);
      }
      ctx.strokeStyle = rgba(theme.lineColor, 0.22);
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(0.5, 0);
      ctx.lineTo(0.5, S);
      ctx.stroke();
      paintMicroGrain(ctx, theme, rand, 600, 0.24);
      break;
    }

    case 'faraday_mesh': {
      paintAmbientMottling(ctx, theme, rand, 10, 0.16);
      // Geometric electromagnetic containment mesh (32x32 + diagonal diamond braces)
      ctx.strokeStyle = rgba(theme.lineColor, 0.22);
      ctx.lineWidth = 1;
      for (let i = 0; i < S; i += 32) {
        ctx.beginPath();
        ctx.moveTo(i + 0.5, 0);
        ctx.lineTo(i + 0.5, S);
        ctx.moveTo(0, i + 0.5);
        ctx.lineTo(S, i + 0.5);
        ctx.stroke();
      }
      // Subtle copper-tinted junction nodes at 64px intervals
      for (let gy = 0; gy < S; gy += 64) {
        for (let gx = 0; gx < S; gx += 64) {
          ctx.fillStyle = 'rgba(176, 128, 92, 0.32)';
          ctx.fillRect(gx - 2.5, gy - 2.5, 5, 5);
        }
      }
      paintMicroGrain(ctx, theme, rand, 280, 0.15);
      break;
    }

    case 'emerald_jade': {
      paintAmbientMottling(ctx, theme, rand, 14, 0.22);
      // Celadon-jade imperial courtyard tiles (64x64) with cloud-fret corner brackets
      const size = 64;
      for (let gy = 0; gy < S; gy += size) {
        for (let gx = 0; gx < S; gx += size) {
          ctx.strokeStyle = rgba(theme.lineColor, 0.28);
          ctx.lineWidth = 1.2;
          ctx.strokeRect(gx + 0.5, gy + 0.5, size - 1, size - 1);

          // Inner cloud-fret corner brackets
          ctx.strokeStyle = rgba(theme.lineColor, 0.2);
          ctx.lineWidth = 1;
          ctx.strokeRect(gx + 6, gy + 6, size - 12, size - 12);

          // Corner ornament squares
          ctx.strokeRect(gx + 6, gy + 6, 8, 8);
          ctx.strokeRect(gx + size - 14, gy + 6, 8, 8);
          ctx.strokeRect(gx + 6, gy + size - 14, 8, 8);
          ctx.strokeRect(gx + size - 14, gy + size - 14, 8, 8);
        }
      }
      paintMicroGrain(ctx, theme, rand, 260, 0.14);
      break;
    }

    case 'bamboo_earth': {
      paintAmbientMottling(ctx, theme, rand, 16, 0.24);
      // Delicate scattered pale birch/bamboo leaves & steppe soil streaks
      for (let i = 0; i < 120; i++) {
        const x = rand() * S;
        const y = rand() * S;
        const ang = rand() * TWO_PI;
        const len = 7 + rand() * 7;
        drawWrapped(x, y, len, (wx, wy) => {
          ctx.save();
          ctx.translate(wx, wy);
          ctx.rotate(ang);
          ctx.fillStyle = rgba(
            i % 2 === 0 ? theme.grainColor : theme.accentColor,
            0.3,
          );
          ctx.beginPath();
          ctx.ellipse(0, 0, len * 0.5, 1.8, 0, 0, TWO_PI);
          ctx.fill();
          ctx.restore();
        });
      }
      paintMicroGrain(ctx, theme, rand, 360, 0.18);
      break;
    }

    case 'sniper_lanes': {
      paintAmbientMottling(ctx, theme, rand, 10, 0.16);
      // Longitudinal sniper range concrete lanes (32px wide) with calibrated distance ticks
      for (let x = 0; x < S; x += 32) {
        if ((x / 32) % 2 === 0) {
          ctx.fillStyle = rgba(theme.accentColor, 0.14);
          ctx.fillRect(x, 0, 32, S);
        }
        ctx.strokeStyle = rgba(theme.lineColor, 0.24);
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(x + 0.5, 0);
        ctx.lineTo(x + 0.5, S);
        ctx.stroke();

        // Calibrated tick marks every 32px vertically
        ctx.strokeStyle = rgba(theme.lineColor, 0.28);
        for (let y = 16; y < S; y += 32) {
          ctx.beginPath();
          ctx.moveTo(x + 2, y);
          ctx.lineTo(x + 7, y);
          ctx.stroke();
        }
      }
      paintMicroGrain(ctx, theme, rand, 360, 0.18);
      break;
    }

    case 'herringbone_brick': {
      paintAmbientMottling(ctx, theme, rand, 10, 0.16);
      // Mathematically exact seamless 2:1 herringbone brick weave (period 64px on 256x256!)
      const u = 16;
      for (let iy = 0; iy < 16; iy++) {
        for (let ix = 0; ix < 16; ix++) {
          const d = (ix + iy) & 3;
          if (d !== 0 && d !== 2) continue;
          const bw = d === 0 ? u * 2 : u;
          const bh = d === 0 ? u : u * 2;
          const bx = ix * u;
          const by = iy * u;
          const shade = ((ix * 11 + iy * 23 + theme.seed) % 5) / 4;
          drawWrapped(bx, by, u * 2, (wx, wy) => {
            ctx.fillStyle = rgba(
              shade > 0.5 ? theme.accentColor : theme.grainColor,
              Math.abs(shade - 0.5) * 0.3,
            );
            ctx.fillRect(wx + 1, wy + 1, bw - 2, bh - 2);
            ctx.strokeStyle = rgba(theme.lineColor, 0.28);
            ctx.lineWidth = 1.1;
            ctx.strokeRect(wx + 0.5, wy + 0.5, bw - 1, bh - 1);
          });
        }
      }
      paintMicroGrain(ctx, theme, rand, 300, 0.16);
      break;
    }

    case 'diamond_plate': {
      paintAmbientMottling(ctx, theme, rand, 10, 0.14);
      // Matte gunmetal diamond treadplate (32x32 alternating angled raised lozenges)
      const step = 32;
      for (let gy = 0; gy < S; gy += step) {
        for (let gx = 0; gx < S; gx += step) {
          const cx = gx + step * 0.5;
          const cy = gy + step * 0.5;
          const ang = ((gx / step + gy / step) & 1) === 0 ? Math.PI * 0.25 : -Math.PI * 0.25;
          ctx.save();
          ctx.translate(cx, cy);
          ctx.rotate(ang);
          ctx.fillStyle = rgba(theme.lineColor, 0.26);
          ctx.beginPath();
          ctx.ellipse(1, 1, 7.5, 2.6, 0, 0, TWO_PI);
          ctx.fill();
          ctx.fillStyle = rgba(theme.accentColor, 0.38);
          ctx.beginPath();
          ctx.ellipse(0, 0, 7.2, 2.4, 0, 0, TWO_PI);
          ctx.fill();
          ctx.restore();
        }
      }
      // Subtle 128x128 deck sheet seams
      ctx.strokeStyle = rgba(theme.lineColor, 0.32);
      ctx.lineWidth = 1.5;
      for (let i = 0; i < S; i += 128) {
        ctx.beginPath();
        ctx.moveTo(i + 0.5, 0);
        ctx.lineTo(i + 0.5, S);
        ctx.moveTo(0, i + 0.5);
        ctx.lineTo(S, i + 0.5);
        ctx.stroke();
      }
      paintMicroGrain(ctx, theme, rand, 280, 0.14);
      break;
    }

    case 'circuit_grid': {
      paintAmbientMottling(ctx, theme, rand, 10, 0.16);
      // Clean futuristic silicon PCB grid & 45-degree trace bus lines (seamless 256x256)
      ctx.strokeStyle = rgba(theme.lineColor, 0.18);
      ctx.lineWidth = 1;
      for (let i = 0; i < S; i += 32) {
        ctx.beginPath();
        ctx.moveTo(i + 0.5, 0);
        ctx.lineTo(i + 0.5, S);
        ctx.moveTo(0, i + 0.5);
        ctx.lineTo(S, i + 0.5);
        ctx.stroke();
      }
      // Precision PCB traces with 45-degree bends & micro via nodes
      const traces: Array<Array<[number, number]>> = [
        [[0, 48], [64, 48], [96, 80], [192, 80], [224, 48], [256, 48]],
        [[0, 176], [80, 176], [112, 144], [176, 144], [208, 176], [256, 176]],
        [[48, 0], [48, 96], [80, 128], [80, 224], [48, 256]],
        [[176, 0], [176, 64], [208, 96], [208, 208], [176, 256]],
      ];
      ctx.strokeStyle = rgba(theme.accentColor, 0.44);
      ctx.lineWidth = 2;
      for (const path of traces) {
        ctx.beginPath();
        path.forEach(([px, py], idx) => {
          if (idx === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        });
        ctx.stroke();
      }
      // Micro via rings
      const vias: Array<[number, number]> = [
        [64, 48], [192, 80], [80, 176], [176, 144], [48, 96], [208, 96], [128, 128],
      ];
      for (const [vx, vy] of vias) {
        ctx.fillStyle = rgba(theme.lineColor, 0.34);
        ctx.beginPath();
        ctx.arc(vx, vy, 4, 0, TWO_PI);
        ctx.fill();
        ctx.fillStyle = rgba(theme.accentColor, 0.55);
        ctx.beginPath();
        ctx.arc(vx, vy, 1.8, 0, TWO_PI);
        ctx.fill();
      }
      paintMicroGrain(ctx, theme, rand, 240, 0.14);
      break;
    }

    case 'classic_2004': {
      paintAmbientMottling(ctx, theme, rand, 18, 0.24);
      // Nostalgic Tank 2004 heritage subtle mottled earth tiles (32x32 soft patches)
      for (let gy = 0; gy < S; gy += 32) {
        for (let gx = 0; gx < S; gx += 32) {
          const v = ((gx * 7 + gy * 13 + theme.seed) % 9) / 8;
          ctx.fillStyle = rgba(
            v > 0.5 ? theme.accentColor : theme.grainColor,
            Math.abs(v - 0.5) * 0.22,
          );
          ctx.fillRect(gx, gy, 32, 32);
        }
      }
      // Gentle warm stone flecks & classic sunlit ground pebbles
      for (let i = 0; i < 60; i++) {
        const x = rand() * S;
        const y = rand() * S;
        const r = 1.5 + rand() * 2.5;
        drawWrapped(x, y, 4, (wx, wy) => {
          ctx.fillStyle = rgba(theme.lineColor, 0.2);
          ctx.beginPath();
          ctx.ellipse(wx, wy, r, r * 0.7, rand() * Math.PI, 0, TWO_PI);
          ctx.fill();
        });
      }
      paintMicroGrain(ctx, theme, rand, 500, 0.22);
      break;
    }

    case 'factory_concrete': {
      paintAmbientMottling(ctx, theme, rand, 14, 0.2);
      // Heavy 128x128 assembly-bay concrete pours with subtle corner bay brackets
      for (let gy = 0; gy < S; gy += 128) {
        for (let gx = 0; gx < S; gx += 128) {
          ctx.strokeStyle = rgba(theme.lineColor, 0.3);
          ctx.lineWidth = 1.6;
          ctx.strokeRect(gx + 0.5, gy + 0.5, 127, 127);

          // Subtle inner bay corner alignment L-marks
          ctx.strokeStyle = rgba(theme.lineColor, 0.28);
          ctx.lineWidth = 1.5;
          const m = 10;
          const l = 12;
          ctx.beginPath();
          ctx.moveTo(gx + m, gy + m + l);
          ctx.lineTo(gx + m, gy + m);
          ctx.lineTo(gx + m + l, gy + m);
          ctx.moveTo(gx + 128 - m - l, gy + m);
          ctx.lineTo(gx + 128 - m, gy + m);
          ctx.lineTo(gx + 128 - m, gy + m + l);
          ctx.stroke();
        }
      }
      paintMicroGrain(ctx, theme, rand, 500, 0.22);
      break;
    }

    case 'temple_carving': {
      paintAmbientMottling(ctx, theme, rand, 12, 0.18);
      // Sunlit carved sandstone temple pavers (64x64) with recessed sun-diamond relief
      const size = 64;
      for (let gy = 0; gy < S; gy += size) {
        for (let gx = 0; gx < S; gx += size) {
          ctx.strokeStyle = rgba(theme.lineColor, 0.28);
          ctx.lineWidth = 1.2;
          ctx.strokeRect(gx + 0.5, gy + 0.5, size - 1, size - 1);
          ctx.strokeStyle = rgba(theme.accentColor, 0.38);
          ctx.strokeRect(gx + 4, gy + 4, size - 8, size - 8);

          // Subtle center sun-crest octagon/diamond carving
          const cx = gx + size * 0.5;
          const cy = gy + size * 0.5;
          ctx.strokeStyle = rgba(theme.lineColor, 0.18);
          ctx.beginPath();
          ctx.moveTo(cx, cy - 12);
          ctx.lineTo(cx + 12, cy);
          ctx.lineTo(cx, cy + 12);
          ctx.lineTo(cx - 12, cy);
          ctx.closePath();
          ctx.stroke();
        }
      }
      paintMicroGrain(ctx, theme, rand, 360, 0.18);
      break;
    }

    case 'savanna_earth': {
      paintAmbientMottling(ctx, theme, rand, 18, 0.24);
      // Dry steppe wind-bent grass wisps & sparse sun-warmed stones
      ctx.strokeStyle = rgba(theme.lineColor, 0.28);
      ctx.lineWidth = 1.1;
      ctx.lineCap = 'round';
      for (let i = 0; i < 65; i++) {
        const x = rand() * S;
        const y = rand() * S;
        drawWrapped(x, y, 10, (wx, wy) => {
          ctx.beginPath();
          ctx.moveTo(wx, wy);
          ctx.quadraticCurveTo(wx + 3, wy - 4, wx + 7, wy - 5);
          ctx.moveTo(wx + 1, wy);
          ctx.quadraticCurveTo(wx + 4, wy - 5, wx + 8, wy - 3);
          ctx.stroke();
        });
      }
      paintMicroGrain(ctx, theme, rand, 480, 0.22);
      break;
    }

    case 'starship_hull': {
      paintAmbientMottling(ctx, theme, rand, 10, 0.14);
      // Sleek brushed titanium aerospace hull panels (128x64 staggered)
      paintStaggeredSlabs(ctx, theme, rand, 128, 64, 0.3, 0.36, 0.15, true);
      // Fine brushed directional titanium sheen lines
      ctx.strokeStyle = rgba(theme.accentColor, 0.18);
      ctx.lineWidth = 1;
      for (let y = 3; y < S; y += 6) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(S, y);
        ctx.stroke();
      }
      // Subtle recessed engineering access hatches
      ctx.strokeStyle = rgba(theme.lineColor, 0.26);
      ctx.lineWidth = 1.2;
      ctx.strokeRect(42, 18, 28, 28);
      ctx.strokeRect(170, 146, 28, 28);
      paintMicroGrain(ctx, theme, rand, 240, 0.12);
      break;
    }

    case 'laterite_crust': {
      paintAmbientMottling(ctx, theme, rand, 18, 0.26);
      // Baked mesa hardpan contour rings + fine dry heat fissures
      for (let i = 0; i < 14; i++) {
        const x = rand() * S;
        const y = rand() * S;
        const rx = 14 + rand() * 24;
        const ry = 9 + rand() * 14;
        const rot = rand() * Math.PI;
        drawWrapped(x, y, rx + 4, (wx, wy) => {
          ctx.strokeStyle = rgba(theme.lineColor, 0.22);
          ctx.lineWidth = 1.3;
          ctx.beginPath();
          ctx.ellipse(wx, wy, rx, ry, rot, 0, TWO_PI);
          ctx.stroke();
          ctx.strokeStyle = rgba(theme.accentColor, 0.24);
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.ellipse(wx, wy, rx * 0.62, ry * 0.62, rot, 0, TWO_PI);
          ctx.stroke();
        });
      }
      paintMicroGrain(ctx, theme, rand, 480, 0.24);
      break;
    }

    case 'salt_flat': {
      paintPeriodicVoronoi(ctx, theme, rand, 22, 'ridge');
      paintMicroGrain(ctx, theme, rand, 300, 0.14);
      break;
    }

    case 'obsidian_rock': {
      paintAmbientMottling(ctx, theme, rand, 12, 0.18);
      // Chiseled labyrinth slate flagstones (64x64) with interlocking maze-key inlay lines
      const size = 64;
      for (let gy = 0; gy < S; gy += size) {
        for (let gx = 0; gx < S; gx += size) {
          ctx.strokeStyle = rgba(theme.lineColor, 0.3);
          ctx.lineWidth = 1.3;
          ctx.strokeRect(gx + 0.5, gy + 0.5, size - 1, size - 1);

          // Subtle recessed geometric maze-key L-groove
          ctx.strokeStyle = rgba(theme.accentColor, 0.28);
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(gx + 12, gy + 52);
          ctx.lineTo(gx + 12, gy + 12);
          ctx.lineTo(gx + 52, gy + 12);
          ctx.lineTo(gx + 52, gy + 36);
          ctx.lineTo(gx + 28, gy + 36);
          ctx.stroke();
        }
      }
      paintMicroGrain(ctx, theme, rand, 320, 0.16);
      break;
    }

    case 'storm_apron': {
      paintAmbientMottling(ctx, theme, rand, 16, 0.22);
      // Overcast steel-blue airfield concrete panels (64x64) with wind-driven rain streaks
      for (let i = 0; i < S; i += 64) {
        ctx.strokeStyle = rgba(theme.lineColor, 0.28);
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(i + 0.5, 0);
        ctx.lineTo(i + 0.5, S);
        ctx.moveTo(0, i + 0.5);
        ctx.lineTo(S, i + 0.5);
        ctx.stroke();
      }
      // Subtle diagonal rain-streaked sheen across apron
      ctx.strokeStyle = rgba(theme.accentColor, 0.22);
      ctx.lineWidth = 1;
      for (let i = 0; i < 85; i++) {
        const x = rand() * S;
        const y = rand() * S;
        const len = 14 + rand() * 18;
        drawWrapped(x, y, len, (wx, wy) => {
          ctx.beginPath();
          ctx.moveTo(wx, wy);
          ctx.lineTo(wx + len * 0.45, wy + len);
          ctx.stroke();
        });
      }
      paintMicroGrain(ctx, theme, rand, 380, 0.18);
      break;
    }

    case 'royal_marble': {
      paintAmbientMottling(ctx, theme, rand, 12, 0.16);
      // Grand champagne-ivory palace marble (64x64) with gilded diamond inlay & royal borders
      const size = 64;
      for (let gy = 0; gy < S; gy += size) {
        for (let gx = 0; gx < S; gx += size) {
          const isAlt = ((gx / size + gy / size) & 1) === 0;
          ctx.fillStyle = rgba(
            isAlt ? theme.accentColor : theme.grainColor,
            isAlt ? 0.26 : 0.12,
          );
          ctx.fillRect(gx, gy, size, size);

          ctx.strokeStyle = rgba(theme.lineColor, 0.24);
          ctx.lineWidth = 1.1;
          ctx.strokeRect(gx + 0.5, gy + 0.5, size - 1, size - 1);

          // Delicate gilded diamond border inlay
          const cx = gx + size * 0.5;
          const cy = gy + size * 0.5;
          ctx.strokeStyle = 'rgba(184, 150, 72, 0.28)';
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.moveTo(cx, gy + 7);
          ctx.lineTo(gx + size - 7, cy);
          ctx.lineTo(cx, gy + size - 7);
          ctx.lineTo(gx + 7, cy);
          ctx.closePath();
          ctx.stroke();

          // Tiny royal center star dot
          ctx.fillStyle = 'rgba(184, 150, 72, 0.32)';
          ctx.beginPath();
          ctx.arc(cx, cy, 2, 0, TWO_PI);
          ctx.fill();
        }
      }
      paintMicroGrain(ctx, theme, rand, 260, 0.14);
      break;
    }
  }
}

function bakeStageGroundTile(theme: GroundThemeSpec): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = GROUND_TILE_SIZE;
  canvas.height = GROUND_TILE_SIZE;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error(`Failed to create 2D context for ground theme "${theme.id}"`);
  }

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  // Solid base fill
  ctx.fillStyle = theme.baseColor;
  ctx.fillRect(0, 0, GROUND_TILE_SIZE, GROUND_TILE_SIZE);

  // Render stage-unique seamless 256x256 pattern
  const rand = makeRng(theme.seed);
  renderPattern(ctx, theme, rand);

  return canvas;
}

/**
 * Lazily bakes and caches the unique 256x256 seamless tileable ground `<canvas>`
 * for the given `levelId`.
 */
export function getStageGroundTile(levelId: string): HTMLCanvasElement {
  const theme = getStageGroundTheme(levelId);
  const cached = tileCache.get(theme.id);
  if (cached) return cached;
  const baked = bakeStageGroundTile(theme);
  tileCache.set(theme.id, baked);
  return baked;
}
