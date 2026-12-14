import type { HDAssetStore } from './AssetLoader';

/**
 * High-resolution (64x64 px per half-tile, 128x128 px for Eagle HQ, 96x96 px overhanging canopy)
 * procedural fallback texture atlas + HD pre-rendered asset overlay helpers for Tank 2004 Remake.
 */

export const TILE_TEX_SIZE = 64;
export const BASE_TEX_SIZE = 128;
export const FOREST_TEX_SIZE = 96; // 64px core + 16px organic overhang per side

const INK = '#1c2331';

/** Deterministic fast hash in [0, 1) for repeatable organic variation. */
export function hash2D(col: number, row: number, salt = 0): number {
  let n =
    Math.imul(col + 37, 374761393) +
    Math.imul(row + 17, 668265263) +
    Math.imul(salt + 1, 1442695041);
  n = (n ^ (n >>> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

/** Deterministic PRNG for texture baking. */
function makeRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function createOffscreen(width: number, height: number): {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
} {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Failed to create offscreen 2D context for TileTextureAtlas');
  }
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  return { canvas, ctx };
}

function traceRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const rad = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

export interface RiverNeighbors {
  top: boolean;
  right: boolean;
  bottom: boolean;
  left: boolean;
}

/**
 * Pre-baked HD offscreen cel-shaded texture atlas for all 7 terrains, scorched forest, and Eagle HQ.
 */
export class TileTextureAtlas {
  readonly ground: HTMLCanvasElement[];
  readonly brick: HTMLCanvasElement[];
  readonly reinforced: Record<1 | 2 | 3, HTMLCanvasElement[]>;
  readonly steel: HTMLCanvasElement[];
  readonly energyHousing: HTMLCanvasElement;
  readonly forestCanopy: HTMLCanvasElement[];
  readonly forestShadow: HTMLCanvasElement[];
  readonly scorched: HTMLCanvasElement[];
  readonly riverBase: HTMLCanvasElement[];
  readonly snow: HTMLCanvasElement[];
  readonly eagleAlive: HTMLCanvasElement;
  readonly eagleDestroyed: HTMLCanvasElement;

  constructor() {
    this.ground = [0, 1, 2, 3].map((v) => bakeGroundTile(v));
    this.brick = [0, 1, 2, 3].map((v) => bakeNormalBrickTile(v));
    this.reinforced = {
      3: [0, 1].map((v) => bakeReinforcedBrickTile(3, v)),
      2: [0, 1].map((v) => bakeReinforcedBrickTile(2, v)),
      1: [0, 1].map((v) => bakeReinforcedBrickTile(1, v)),
    };
    this.steel = [0, 1].map((v) => bakeSteelTile(v));
    this.energyHousing = bakeEnergyHousingTile();
    this.forestCanopy = [0, 1, 2, 3].map((v) => bakeForestCanopyTile(v));
    this.forestShadow = [0, 1, 2, 3].map((v) => bakeForestGroundShadow(v));
    this.scorched = [0, 1, 2].map((v) => bakeScorchedForestTile(v));
    this.riverBase = [0, 1].map((v) => bakeRiverBaseTile(v));
    this.snow = [0, 1, 2, 3].map((v) => bakeSnowTile(v));
    this.eagleAlive = bakeEagleBase(true);
    this.eagleDestroyed = bakeEagleBase(false);
  }

  getGround(col: number, row: number): HTMLCanvasElement {
    const idx = Math.floor(hash2D(col, row, 5) * this.ground.length);
    return this.ground[idx];
  }

  getBrick(col: number, row: number): HTMLCanvasElement {
    const idx = ((row & 1) * 2 + (col & 1)) % this.brick.length;
    return this.brick[idx];
  }

  getReinforcedBrick(col: number, row: number, hp: number): HTMLCanvasElement {
    const stage = Math.max(1, Math.min(3, Math.round(hp))) as 1 | 2 | 3;
    const list = this.reinforced[stage];
    return list[(col + row) & 1];
  }

  getSteel(col: number, row: number): HTMLCanvasElement {
    return this.steel[(col + row) & 1];
  }

  getForestCanopy(col: number, row: number): HTMLCanvasElement {
    const idx = Math.floor(hash2D(col, row, 19) * this.forestCanopy.length);
    return this.forestCanopy[idx];
  }

  getForestShadow(col: number, row: number): HTMLCanvasElement {
    const idx = Math.floor(hash2D(col, row, 19) * this.forestShadow.length);
    return this.forestShadow[idx];
  }

  getScorched(col: number, row: number): HTMLCanvasElement {
    const idx = Math.floor(hash2D(col, row, 27) * this.scorched.length);
    return this.scorched[idx];
  }

  getRiverBase(col: number, row: number): HTMLCanvasElement {
    return this.riverBase[(col + row) & 1];
  }

  getSnow(col: number, row: number): HTMLCanvasElement {
    const idx = Math.floor(hash2D(col, row, 33) * this.snow.length);
    return this.snow[idx];
  }
}

/* ============================================================================
 * 1. GROUND — Calm, clean warm cream-sandstone / sunlit golden meadow earth
 *    Low-noise warm canvas so green forest, blue river, red brick, purple energy,
 *    silver steel, white snow, and colorful tanks ALL pop like jewels!
 * ============================================================================ */
function bakeGroundTile(variant: number): HTMLCanvasElement {
  const S = TILE_TEX_SIZE;
  const { canvas, ctx } = createOffscreen(S, S);
  const rand = makeRng(1021 + variant * 137);

  // Clean sunlit warm cream-sandstone base
  ctx.fillStyle = variant % 2 === 0 ? '#e3d8b8' : '#dfd3b2';
  ctx.fillRect(0, 0, S, S);

  // Subtle large soft warm sunlit patches (clean, calm, zero noisy grit!)
  for (let i = 0; i < 3; i++) {
    const cx = 10 + rand() * (S - 20);
    const cy = 10 + rand() * (S - 20);
    const rx = 14 + rand() * 14;
    const ry = 9 + rand() * 9;
    ctx.fillStyle =
      i === 0 ? 'rgba(248, 242, 220, 0.42)' : 'rgba(202, 186, 146, 0.28)';
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, rand() * 0.6, 0, Math.PI * 2);
    ctx.fill();
  }

  // Minimal clean stylized terrain details (2 tiny warm pebbles + 1 delicate dry tuft)
  for (let i = 0; i < 2; i++) {
    const px = 10 + rand() * (S - 20);
    const py = 10 + rand() * (S - 20);
    const r = 1.8 + rand() * 1.4;
    ctx.fillStyle = '#c4b38c';
    ctx.beginPath();
    ctx.ellipse(px, py, r, r * 0.65, 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f5efd9';
    ctx.beginPath();
    ctx.ellipse(px - 0.5, py - 0.4, r * 0.55, r * 0.35, 0.2, 0, Math.PI * 2);
    ctx.fill();
  }

  if (variant === 1 || variant === 3) {
    const gx = 14 + rand() * (S - 28);
    const gy = 16 + rand() * (S - 28);
    ctx.strokeStyle = 'rgba(156, 142, 102, 0.48)';
    ctx.lineWidth = 1.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(gx, gy);
    ctx.lineTo(gx - 2.4, gy - 4.2);
    ctx.moveTo(gx, gy);
    ctx.lineTo(gx + 2.2, gy - 3.8);
    ctx.stroke();
  }

  return canvas;
}

/* ============================================================================
 * 2. NORMAL BRICK (1 HP) — Crisp Cel-Shaded Bright Terracotta Orange-Red
 * ============================================================================ */
function bakeNormalBrickTile(variant: number): HTMLCanvasElement {
  const S = TILE_TEX_SIZE;
  const { canvas, ctx } = createOffscreen(S, S);

  // Clean warm cream mortar bed
  ctx.fillStyle = '#f7edd8';
  ctx.fillRect(0, 0, S, S);

  const stagger = variant >= 2;
  const mortar = 4;
  const rowH = (S - mortar * 2 - 4) / 2; // crisp uniform courses

  const courses: Array<{ y: number; splits: number[] }> = [
    { y: 2, splits: stagger ? [0, 17, 47, 64] : [0, 32, 64] },
    { y: 2 + rowH + mortar, splits: stagger ? [0, 32, 64] : [0, 17, 47, 64] },
  ];

  for (let r = 0; r < courses.length; r++) {
    const course = courses[r];
    for (let i = 0; i < course.splits.length - 1; i++) {
      const x0 = course.splits[i];
      const x1 = course.splits[i + 1];
      const bx = x0 === 0 ? 2 : x0 + 2;
      const bw = x1 - bx - 2;
      if (bw <= 3) continue;

      const warmAlt = (i + r + variant) % 2 === 0;
      drawCelBrick(
        ctx,
        bx,
        course.y,
        bw,
        rowH,
        warmAlt ? '#f27c49' : '#eb6e3b',
        warmAlt ? '#e05a2b' : '#d65024',
        '#b83c17',
      );
    }
  }

  // Confident crisp cel outline around the solid tile edge
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  ctx.strokeRect(1.2, 1.2, S - 2.4, S - 2.4);

  return canvas;
}

function drawCelBrick(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  hi: string,
  mid: string,
  shadow: string,
): void {
  // Base saturated terracotta fill
  ctx.fillStyle = mid;
  traceRoundedRect(ctx, x, y, w, h, 3);
  ctx.fill();

  // Crisp 2-tone cel sunlit top-left band
  ctx.fillStyle = hi;
  ctx.fillRect(x + 2, y + 2, w - 4, 6);
  ctx.fillRect(x + 2, y + 2, 4, h - 6);

  // Crisp cel bottom-right shadow band
  ctx.fillStyle = shadow;
  ctx.fillRect(x + 2, y + h - 5, w - 4, 4);
  ctx.fillRect(x + w - 4, y + 4, 3, h - 6);

  // Sharp sunlit specular shine dot/dash
  ctx.fillStyle = 'rgba(255, 245, 225, 0.55)';
  ctx.fillRect(x + 4, y + 3.5, Math.min(10, w - 9), 2);

  // Clean ink brick contour
  ctx.strokeStyle = '#6b2210';
  ctx.lineWidth = 1.4;
  traceRoundedRect(ctx, x + 0.5, y + 0.5, w - 1, h - 1, 2.5);
  ctx.stroke();
}

/* ============================================================================
 * 3. REINFORCED BRICK (3 HP) — DEEP RICH MAHOGANY / CRIMSON-UMBER MASONRY
 *    + ANTIQUE BRASS CORNER CLASPS (ZERO GRAY! 100% distinct from Silver Steel!)
 * ============================================================================ */
function bakeReinforcedBrickTile(hp: 1 | 2 | 3, variant: number): HTMLCanvasElement {
  const S = TILE_TEX_SIZE;
  const { canvas, ctx } = createOffscreen(S, S);

  // Deep dark mahogany mortar bed
  ctx.fillStyle = '#381514';
  ctx.fillRect(0, 0, S, S);

  const stagger = variant === 1;
  const mortar = 4;
  const rowH = (S - mortar * 2 - 4) / 2;

  const courses: Array<{ y: number; splits: number[] }> = [
    { y: 2, splits: stagger ? [0, 20, 46, 64] : [0, 32, 64] },
    { y: 2 + rowH + mortar, splits: stagger ? [0, 32, 64] : [0, 20, 46, 64] },
  ];

  // Rich burgundy-mahogany armored stone blocks (warm & dark — impossible to confuse with silver steel!)
  const hi = hp === 1 ? '#964239' : '#a64a40';
  const mid = hp === 1 ? '#6b2924' : '#7a312b';
  const lo = '#471916';

  for (const course of courses) {
    for (let i = 0; i < course.splits.length - 1; i++) {
      const x0 = course.splits[i];
      const x1 = course.splits[i + 1];
      const bx = x0 === 0 ? 2 : x0 + 2;
      const bw = x1 - bx - 2;
      if (bw <= 3) continue;

      ctx.fillStyle = mid;
      traceRoundedRect(ctx, bx, course.y, bw, rowH, 2.5);
      ctx.fill();

      // Bold chisel top-left cel bevel
      ctx.fillStyle = hi;
      ctx.fillRect(bx + 2, course.y + 2, bw - 4, 5.5);
      ctx.fillRect(bx + 2, course.y + 2, 3.5, rowH - 6);

      // Bold bottom-right dark mahogany shadow bevel
      ctx.fillStyle = lo;
      ctx.fillRect(bx + 2, course.y + rowH - 5, bw - 4, 4);
      ctx.fillRect(bx + bw - 4, course.y + 4, 3, rowH - 6);
    }
  }

  // Warm antique-brass / bronze horizontal reinforcement strap
  ctx.fillStyle = '#b07b20';
  ctx.fillRect(2, 29, S - 4, 6);
  ctx.fillStyle = '#f2c96b';
  ctx.fillRect(2, 29.5, S - 4, 2);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.2;
  ctx.strokeRect(2, 29, S - 4, 6);

  // Warm antique-brass corner clasps with bold rivets
  const corners: Array<[number, number]> = [
    [1.5, 1.5],
    [S - 15.5, 1.5],
    [1.5, S - 15.5],
    [S - 15.5, S - 15.5],
  ];
  for (const [cx, cy] of corners) {
    ctx.fillStyle = '#d49b38';
    traceRoundedRect(ctx, cx, cy, 14, 14, 2);
    ctx.fill();

    // Brass cel highlight & shadow
    ctx.fillStyle = '#fae094';
    ctx.fillRect(cx + 1.5, cy + 1.5, 11, 3);
    ctx.fillStyle = '#8f5e14';
    ctx.fillRect(cx + 1.5, cy + 10.5, 11, 2.5);

    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.5;
    traceRoundedRect(ctx, cx, cy, 14, 14, 2);
    ctx.stroke();

    // Brass rivet stud
    ctx.fillStyle = '#5c3808';
    ctx.beginPath();
    ctx.arc(cx + 7, cy + 7, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff3c4';
    ctx.beginPath();
    ctx.arc(cx + 6.4, cy + 6.4, 1.3, 0, Math.PI * 2);
    ctx.fill();
  }

  // Confident outer ink outline
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6;
  ctx.strokeRect(1.3, 1.3, S - 2.6, S - 2.6);

  // Progressive bold cel-shaded battle damage cracks!
  if (hp <= 2) {
    // Stage 2 (HP = 2): Bold jagged diagonal cracks + warm orange-brown rubble chips
    drawCelCrack(
      ctx,
      [
        [14, 7],
        [21, 18],
        [29, 25],
        [34, 35],
        [43, 44],
        [50, 57],
      ],
      3.4,
    );
    drawCelCrack(
      ctx,
      [
        [29, 25],
        [19, 34],
        [14, 43],
      ],
      2.4,
    );

    // Chipped warm terracotta/amber rubble scar
    ctx.fillStyle = '#f29e52';
    ctx.fillRect(25, 22, 4, 3);
    ctx.fillRect(36, 36, 4, 3);
  }

  if (hp === 1) {
    // Stage 3 (HP = 1): Severe shattered masonry crater, broken corner & rubble chunks!
    ctx.fillStyle = '#1d0b0c';
    ctx.beginPath();
    ctx.moveTo(20, 17);
    ctx.lineTo(41, 16);
    ctx.lineTo(48, 31);
    ctx.lineTo(42, 47);
    ctx.lineTo(22, 45);
    ctx.lineTo(15, 31);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#f2a463';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Exposed bent antique-bronze reinforcement bars inside cavity
    ctx.strokeStyle = '#d49b38';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(18, 25);
    ctx.lineTo(46, 23);
    ctx.moveTo(20, 38);
    ctx.lineTo(44, 40);
    ctx.stroke();
    ctx.strokeStyle = '#fff1b8';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(18, 24);
    ctx.lineTo(46, 22);
    ctx.stroke();

    // Extra spiderweb cracks + broken dark corner
    drawCelCrack(
      ctx,
      [
        [52, 8],
        [43, 18],
      ],
      3.0,
    );
    drawCelCrack(
      ctx,
      [
        [21, 44],
        [8, 56],
      ],
      3.0,
    );

    ctx.fillStyle = '#1c0c0d';
    ctx.beginPath();
    ctx.moveTo(S, 0);
    ctx.lineTo(S - 13, 0);
    ctx.lineTo(S - 7, 9);
    ctx.lineTo(S, 13);
    ctx.closePath();
    ctx.fill();
  }

  return canvas;
}

function drawCelCrack(
  ctx: CanvasRenderingContext2D,
  pts: Array<[number, number]>,
  width: number,
): void {
  if (pts.length < 2) return;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Warm chipped clay highlight lip
  ctx.strokeStyle = '#f0ab78';
  ctx.lineWidth = width + 2;
  ctx.beginPath();
  ctx.moveTo(pts[0][0] + 1.4, pts[0][1] + 1.2);
  for (let i = 1; i < pts.length; i++) {
    ctx.lineTo(pts[i][0] + 1.4, pts[i][1] + 1.2);
  }
  ctx.stroke();

  // Crisp deep ink fissure
  ctx.strokeStyle = '#16090a';
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) {
    ctx.lineTo(pts[i][0], pts[i][1]);
  }
  ctx.stroke();
  ctx.restore();
}

/* ============================================================================
 * 4. STEEL WALL — Bright Cool Silver-White Machined Armor & Chunky Rivets
 *    Completely bright, cool, and crisp metallic vs warm mahogany Reinforced Brick!
 * ============================================================================ */
function bakeSteelTile(variant: number): HTMLCanvasElement {
  const S = TILE_TEX_SIZE;
  const { canvas, ctx } = createOffscreen(S, S);

  // Cool bright silver-white base slab
  ctx.fillStyle = '#d8e2ec';
  ctx.fillRect(0, 0, S, S);

  // Clean 2-tone cel chamfer bevel (pure sunlit white top-left, cool steel shadow bottom-right)
  ctx.fillStyle = '#f7fbff';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(S, 0);
  ctx.lineTo(S - 7, 7);
  ctx.lineTo(7, 7);
  ctx.lineTo(7, S - 7);
  ctx.lineTo(0, S);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#97a9bc';
  ctx.beginPath();
  ctx.moveTo(S, S);
  ctx.lineTo(0, S);
  ctx.lineTo(7, S - 7);
  ctx.lineTo(S - 7, S - 7);
  ctx.lineTo(S - 7, 7);
  ctx.lineTo(S, 0);
  ctx.closePath();
  ctx.fill();

  // Inner embossed cool silver panel
  ctx.fillStyle = '#e5eef6';
  ctx.fillRect(10, 10, S - 20, S - 20);

  // Bold clean cel-shaded diagonal brushed-metal shine stripes!
  ctx.save();
  ctx.beginPath();
  ctx.rect(10, 10, S - 20, S - 20);
  ctx.clip();

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(variant === 0 ? 10 : 14, 10);
  ctx.lineTo(variant === 0 ? 27 : 31, 10);
  ctx.lineTo(10, variant === 0 ? 27 : 31);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(35, 10);
  ctx.lineTo(44, 10);
  ctx.lineTo(10, 44);
  ctx.lineTo(10, 35);
  ctx.closePath();
  ctx.fill();

  // Crisp inner bottom-right panel shadow band
  ctx.fillStyle = '#b4c4d4';
  ctx.fillRect(10, S - 15, S - 20, 5);
  ctx.fillRect(S - 15, 10, 5, S - 20);
  ctx.restore();

  // Crisp inner recessed seam
  ctx.strokeStyle = '#5f7285';
  ctx.lineWidth = 2;
  ctx.strokeRect(10, 10, S - 20, S - 20);

  // 4 chunky dark-steel corner rivets with crisp white glints
  const rivets: Array<[number, number]> = [
    [10, 10],
    [S - 10, 10],
    [10, S - 10],
    [S - 10, S - 10],
  ];
  for (const [rx, ry] of rivets) {
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.arc(rx, ry, 4.4, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#64748b';
    ctx.beginPath();
    ctx.arc(rx, ry, 3.0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(rx - 1.0, ry - 1.0, 1.3, 0, Math.PI * 2);
    ctx.fill();
  }

  // Confident crisp dark ink outline
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6;
  ctx.strokeRect(1.3, 1.3, S - 2.6, S - 2.6);

  return canvas;
}

/* ============================================================================
 * 5. ENERGY WALL — VIBRANT LUMINOUS AMETHYST / MAGENTA-VIOLET CRYSTAL BARRIER
 *    + PEARL-WHITE TITANIUM END-CAPS (ZERO BLUE! 100% distinct from Azure River!)
 * ============================================================================ */
function bakeEnergyHousingTile(): HTMLCanvasElement {
  const S = TILE_TEX_SIZE;
  const { canvas, ctx } = createOffscreen(S, S);

  // Rich royal-amethyst crystal core chamber
  const chamber = ctx.createLinearGradient(0, 0, S, S);
  chamber.addColorStop(0, '#7e22ce');
  chamber.addColorStop(0.5, '#a21caf');
  chamber.addColorStop(1, '#6b21a8');
  ctx.fillStyle = chamber;
  ctx.fillRect(0, 0, S, S);

  // Crisp faceted violet crystal planes inside chamber
  ctx.fillStyle = '#c026d3';
  ctx.beginPath();
  ctx.moveTo(8, 8);
  ctx.lineTo(S - 8, 8);
  ctx.lineTo(S - 18, S * 0.5);
  ctx.lineTo(18, S * 0.5);
  ctx.closePath();
  ctx.fill();

  // Sleek Pearl-White Titanium Corner Emitter Caps (bright, high-tech, cel-shaded!)
  const caps: Array<[number, number]> = [
    [1.5, 1.5],
    [S - 17.5, 1.5],
    [1.5, S - 17.5],
    [S - 17.5, S - 17.5],
  ];
  for (const [cx, cy] of caps) {
    ctx.fillStyle = '#f8fafc';
    traceRoundedRect(ctx, cx, cy, 16, 16, 3);
    ctx.fill();

    // Cool pearl cel shadow
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(cx + 2, cy + 11.5, 12, 3);
    ctx.fillRect(cx + 11.5, cy + 2, 3, 12);

    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.8;
    traceRoundedRect(ctx, cx, cy, 16, 16, 3);
    ctx.stroke();

    // Glowing magenta-violet emitter crystal node
    ctx.fillStyle = '#c026d3';
    ctx.beginPath();
    ctx.arc(cx + 8, cy + 8, 3.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fae8ff';
    ctx.beginPath();
    ctx.arc(cx + 7.2, cy + 7.2, 1.6, 0, Math.PI * 2);
    ctx.fill();
  }

  // Confident outer ink frame
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6;
  ctx.strokeRect(1.3, 1.3, S - 2.6, S - 2.6);

  return canvas;
}

/** Draws electric-blue sci-fi Energy Wall with subtle animated plasma pulse. */
export function drawEnergyWallHD(
  ctx: CanvasRenderingContext2D,
  atlas: TileTextureAtlas,
  x: number,
  y: number,
  size: number,
  timeSec: number,
  col: number,
  row: number,
  assets?: HDAssetStore,
): void {
  const hdImg = assets?.get('energy') ?? null;
  const pulse = 0.5 + 0.5 * Math.sin(timeSec * 4.4 + (col + row) * 0.65);
  const cx = x + size * 0.5;
  const cy = y + size * 0.5;

  if (hdImg) {
    ctx.drawImage(hdImg, x, y, size, size);

    // Subtle full-bleed electric-cyan crystal breathing shimmer (frameless energy block)
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const glow = ctx.createRadialGradient(cx, cy, size * 0.05, cx, cy, size * 0.56);
    glow.addColorStop(0, `rgba(186, 240, 255, ${(0.14 + pulse * 0.16).toFixed(3)})`);
    glow.addColorStop(0.6, `rgba(14, 165, 233, ${(0.09 + pulse * 0.1).toFixed(3)})`);
    glow.addColorStop(1, 'rgba(2, 132, 199, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(x, y, size, size);
    ctx.restore();
    return;
  }

  ctx.drawImage(atlas.energyHousing, x, y, size, size);

  // Fallback electric-blue core pulse
  const glow = ctx.createRadialGradient(cx, cy, size * 0.05, cx, cy, size * 0.42);
  glow.addColorStop(0, `rgba(255, 255, 255, ${(0.85 + pulse * 0.15).toFixed(2)})`);
  glow.addColorStop(0.42, `rgba(125, 211, 252, ${(0.72 + pulse * 0.24).toFixed(2)})`);
  glow.addColorStop(1, 'rgba(2, 132, 199, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(x + size * 0.14, y + size * 0.14, size * 0.72, size * 0.72);
}

/* ============================================================================
 * 6. DENSE FOREST — Lush Cartoon-Crisp Emerald Rounded Pine & Broadleaf Canopy
 *    Joyful vibrant green with clean dark-green cel outlines (drawn OVER tanks!)
 * ============================================================================ */
function bakeForestGroundShadow(variant: number): HTMLCanvasElement {
  const S = FOREST_TEX_SIZE;
  const { canvas, ctx } = createOffscreen(S, S);
  const rand = makeRng(5121 + variant * 131);

  // Clean soft cool-olive shadow oval beneath tree clusters
  ctx.fillStyle = 'rgba(42, 62, 48, 0.24)';
  for (let i = 0; i < 4; i++) {
    const cx = S * 0.5 + (rand() - 0.5) * 32 + 5;
    const cy = S * 0.5 + (rand() - 0.5) * 32 + 6;
    const r = 17 + rand() * 8;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  return canvas;
}

function bakeForestCanopyTile(variant: number): HTMLCanvasElement {
  const S = FOREST_TEX_SIZE;
  const { canvas, ctx } = createOffscreen(S, S);
  const rand = makeRng(5531 + variant * 211);

  // 5 lush plump cartoon-crisp treetop clusters
  const trees: Array<{ x: number; y: number; r: number }> = [
    { x: 34 + (rand() - 0.5) * 8, y: 34 + (rand() - 0.5) * 8, r: 21 + rand() * 3 },
    { x: 62 + (rand() - 0.5) * 8, y: 35 + (rand() - 0.5) * 8, r: 19 + rand() * 3 },
    { x: 35 + (rand() - 0.5) * 8, y: 61 + (rand() - 0.5) * 8, r: 20 + rand() * 3 },
    { x: 61 + (rand() - 0.5) * 8, y: 61 + (rand() - 0.5) * 8, r: 21 + rand() * 3 },
    { x: 48 + (rand() - 0.5) * 6, y: 47 + (rand() - 0.5) * 6, r: 22 + rand() * 3 },
  ];

  // 1. Clean crisp dark-forest outer ink silhouette around combined canopy
  for (const t of trees) {
    drawCelTreePuff(ctx, t.x, t.y, t.r + 2.4, '#133b22');
  }

  // 2. Deep emerald cel shadow volume
  for (const t of trees) {
    drawCelTreePuff(ctx, t.x, t.y, t.r, '#1f7a3e');
  }

  // 3. Vibrant emerald mid-canopy (shifted slightly NW toward sun)
  for (const t of trees) {
    drawCelTreePuff(ctx, t.x - 1.8, t.y - 2.2, t.r * 0.84, '#34a853');
  }

  // 4. Bright sunlit spring-green cel highlight puffs!
  for (const t of trees) {
    drawCelTreePuff(ctx, t.x - 4.2, t.y - 4.6, t.r * 0.48, '#7ce063');
    // Sharp crisp sunlit leaf shine dot
    ctx.fillStyle = '#c4f79c';
    ctx.beginPath();
    ctx.arc(t.x - 6, t.y - 6.5, t.r * 0.16, 0, Math.PI * 2);
    ctx.fill();
  }

  return canvas;
}

function drawCelTreePuff(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  color: string,
): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  // Clean scalloped cartoon-crisp 6-lobe crown puff
  const lobes = 6;
  for (let i = 0; i < lobes; i++) {
    const a = (i / lobes) * Math.PI * 2;
    const lx = cx + Math.cos(a) * r * 0.32;
    const ly = cy + Math.sin(a) * r * 0.32;
    ctx.moveTo(lx + r * 0.72, ly);
    ctx.arc(lx, ly, r * 0.72, 0, Math.PI * 2);
  }
  ctx.fill();
}

/* ============================================================================
 * 7. SCORCHED FOREST (M2-ready) — Soft warm ash-gray patch + clean dead stumps
 * ============================================================================ */
function bakeScorchedForestTile(variant: number): HTMLCanvasElement {
  const S = TILE_TEX_SIZE;
  const { canvas, ctx } = createOffscreen(S, S);
  const rand = makeRng(6131 + variant * 173);

  // Soft warm ash-gray soil patch blended cleanly onto warm sandstone
  const soot = ctx.createRadialGradient(S * 0.5, S * 0.5, 4, S * 0.5, S * 0.5, S * 0.48);
  soot.addColorStop(0, 'rgba(128, 122, 114, 0.74)');
  soot.addColorStop(0.68, 'rgba(150, 144, 134, 0.44)');
  soot.addColorStop(1, 'rgba(170, 162, 148, 0)');
  ctx.fillStyle = soot;
  ctx.fillRect(0, 0, S, S);

  // Clean stylized charcoal-brown dead tree stumps & twigs
  const stumps: Array<[number, number]> = [
    [19 + rand() * 8, 21 + rand() * 8],
    [41 + rand() * 8, 39 + rand() * 8],
  ];

  for (const [sx, sy] of stumps) {
    ctx.strokeStyle = '#3f352f';
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    for (let b = 0; b < 3; b++) {
      const a = rand() * Math.PI * 2;
      const len = 7 + rand() * 5;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + Math.cos(a) * len, sy + Math.sin(a) * len);
      ctx.stroke();
    }

    ctx.fillStyle = '#4f433c';
    ctx.beginPath();
    ctx.arc(sx, sy, 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.4;
    ctx.stroke();

    ctx.fillStyle = '#9c8f84';
    ctx.beginPath();
    ctx.arc(sx - 0.6, sy - 0.6, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }

  return canvas;
}

/* ============================================================================
 * 8. RIVER — Exclusive Sparkling Deep Azure / Cerulean Blue + Sandy Banks
 * ============================================================================ */
function bakeRiverBaseTile(variant: number): HTMLCanvasElement {
  const S = TILE_TEX_SIZE;
  const { canvas, ctx } = createOffscreen(S, S);

  // Clean bright cerulean-azure cel water base
  const grad = ctx.createLinearGradient(0, 0, 0, S);
  grad.addColorStop(0, '#2297df');
  grad.addColorStop(0.5, '#35adf0');
  grad.addColorStop(1, '#1b8ed6');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, S, S);

  // Clean stylized subtle brighter turquoise current band
  ctx.fillStyle =
    variant === 0 ? 'rgba(118, 220, 255, 0.24)' : 'rgba(20, 114, 182, 0.14)';
  ctx.fillRect(0, variant === 0 ? 14 : 34, S, 14);

  return canvas;
}

/** Draws natural turquoise-aqua River with soft sandy banks & gentle animated sunlit ripples. */
export function drawRiverHD(
  ctx: CanvasRenderingContext2D,
  atlas: TileTextureAtlas,
  x: number,
  y: number,
  size: number,
  timeSec: number,
  col: number,
  row: number,
  neighbors: RiverNeighbors,
  assets?: HDAssetStore,
): void {
  const hdRiver = assets?.get('river') ?? null;

  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, size + 0.35, size + 0.35);
  ctx.clip();

  if (hdRiver) {
    // Calm, gentle water current scroll using the tileable HD turquoise water texture
    const drift = ((timeSec * 1.45) % size + size) % size;
    ctx.drawImage(hdRiver, x + drift - size, y, size + 0.4, size + 0.4);
    ctx.drawImage(hdRiver, x + drift, y, size + 0.4, size + 0.4);

    // Low-frequency, sparse sunlit surface glints (calm & easy on the eyes)
    const glint = Math.sin(timeSec * 0.72 + col * 2.1 + row * 2.9);
    if (glint > 0.935) {
      const gx = x + size * (0.22 + hash2D(col, row, 41) * 0.56);
      const gy = y + size * (0.22 + hash2D(col, row, 42) * 0.56);
      const r = size * 0.085 * ((glint - 0.935) / 0.065);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.beginPath();
      ctx.moveTo(gx, gy - r);
      ctx.lineTo(gx + r * 0.65, gy);
      ctx.lineTo(gx, gy + r);
      ctx.lineTo(gx - r * 0.65, gy);
      ctx.closePath();
      ctx.fill();
    }

    // Soft natural warm-sand shoreline transition + translucent foam along non-river edges
    const bank = size * 0.13;
    const foam = size * 0.08;
    if (!neighbors.top) {
      const g = ctx.createLinearGradient(x, y, x, y + bank + foam);
      g.addColorStop(0, '#ddd0ae');
      g.addColorStop(0.55, '#cbb98c');
      g.addColorStop(0.7, 'rgba(210, 248, 244, 0.68)');
      g.addColorStop(1, 'rgba(210, 248, 244, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(x, y, size + 0.4, bank + foam);
    }
    if (!neighbors.left) {
      const g = ctx.createLinearGradient(x, y, x + bank + foam, y);
      g.addColorStop(0, '#ddd0ae');
      g.addColorStop(0.55, '#cbb98c');
      g.addColorStop(0.7, 'rgba(210, 248, 244, 0.68)');
      g.addColorStop(1, 'rgba(210, 248, 244, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(x, y, bank + foam, size + 0.4);
    }
    if (!neighbors.bottom) {
      const g = ctx.createLinearGradient(x, y + size, x, y + size - bank - foam);
      g.addColorStop(0, '#e3d8b8');
      g.addColorStop(0.55, '#d4c398');
      g.addColorStop(0.7, 'rgba(210, 248, 244, 0.62)');
      g.addColorStop(1, 'rgba(210, 248, 244, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(x, y + size - bank - foam, size + 0.4, bank + foam + 0.4);
    }
    if (!neighbors.right) {
      const g = ctx.createLinearGradient(x + size, y, x + size - bank - foam, y);
      g.addColorStop(0, '#e3d8b8');
      g.addColorStop(0.55, '#d4c398');
      g.addColorStop(0.7, 'rgba(210, 248, 244, 0.62)');
      g.addColorStop(1, 'rgba(210, 248, 244, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(x + size - bank - foam, y, bank + foam + 0.4, size + 0.4);
    }

    ctx.restore();
    return;
  }

  ctx.drawImage(atlas.getRiverBase(col, row), x, y, size + 0.35, size + 0.35);

  const flow = ((timeSec * 8.5 + col * 5 + row * 7) % size + size) % size;
  const wLen = size * 0.46;

  // Crisp fallback white curved wave crests
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
  ctx.lineWidth = Math.max(1.1, size * 0.08);
  ctx.lineCap = 'round';

  const drawWaveLine = (wx: number, wy: number, len: number) => {
    ctx.beginPath();
    ctx.moveTo(x + wx, y + wy);
    ctx.quadraticCurveTo(x + wx + len * 0.5, y + wy - size * 0.08, x + wx + len, y + wy);
    ctx.stroke();
  };

  drawWaveLine(flow - size * 0.3, size * 0.3, wLen);
  drawWaveLine(flow - size * 0.3 - size, size * 0.3, wLen);
  drawWaveLine(((flow + size * 0.5) % size) - size * 0.2, size * 0.74, wLen * 0.88);
  drawWaveLine(((flow + size * 0.5) % size) - size * 1.2, size * 0.74, wLen * 0.88);

  const bank = size * 0.14;
  const foam = size * 0.08;

  if (!neighbors.top) {
    ctx.fillStyle = '#e8d59e';
    ctx.fillRect(x, y, size, bank);
    ctx.fillStyle = '#7cdcf5';
    ctx.fillRect(x, y + bank, size, foam);
  }
  if (!neighbors.left) {
    ctx.fillStyle = '#e8d59e';
    ctx.fillRect(x, y, bank, size);
    ctx.fillStyle = '#7cdcf5';
    ctx.fillRect(x + bank, y, foam, size);
  }
  if (!neighbors.bottom) {
    ctx.fillStyle = '#efe0b4';
    ctx.fillRect(x, y + size - bank, size, bank);
    ctx.fillStyle = '#7cdcf5';
    ctx.fillRect(x, y + size - bank - foam, size, foam);
  }
  if (!neighbors.right) {
    ctx.fillStyle = '#efe0b4';
    ctx.fillRect(x + size - bank, y, bank, size);
    ctx.fillStyle = '#7cdcf5';
    ctx.fillRect(x + size - bank - foam, y, foam, size);
  }

  ctx.restore();
}

/* ============================================================================
 * 9. SNOW — Exclusive Pure Crisp Ice-White + Clean Pale Sky-Blue Drift Curves
 * ============================================================================ */
function bakeSnowTile(variant: number): HTMLCanvasElement {
  const S = TILE_TEX_SIZE;
  const { canvas, ctx } = createOffscreen(S, S);
  const rand = makeRng(8329 + variant * 149);

  // Pure crisp ice-white cel base
  ctx.fillStyle = variant % 2 === 0 ? '#ffffff' : '#f5faff';
  ctx.fillRect(0, 0, S, S);

  // Clean stylized pale sky-blue sculpted drift curves (no muddy noise!)
  ctx.strokeStyle = '#c4e0f9';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  for (let i = 0; i < 2; i++) {
    const sy = 16 + i * 30 + (rand() - 0.5) * 6;
    ctx.beginPath();
    ctx.moveTo(6, sy);
    ctx.bezierCurveTo(22, sy - 6, 42, sy + 6, S - 6, sy - 2);
    ctx.stroke();

    // Crisp bright white crest right above the sky-blue drift shadow
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(6, sy - 3);
    ctx.bezierCurveTo(22, sy - 9, 42, sy + 3, S - 6, sy - 5);
    ctx.stroke();
    ctx.strokeStyle = '#c4e0f9';
    ctx.lineWidth = 4;
  }

  return canvas;
}

/** Draws pure crisp ice-white Snow + tiny 4-point frost sparkle glints. */
export function drawSnowHD(
  ctx: CanvasRenderingContext2D,
  atlas: TileTextureAtlas,
  x: number,
  y: number,
  size: number,
  timeSec: number,
  col: number,
  row: number,
  assets?: HDAssetStore,
): void {
  const hdSnow = assets?.getVariant('snow', col * 7 + row * 11) ?? null;
  ctx.drawImage(hdSnow ?? atlas.getSnow(col, row), x, y, size, size);

  const sparkle = Math.sin(timeSec * 2.8 + col * 2.3 + row * 1.7);
  if (sparkle > 0.78) {
    const sx = x + size * (0.22 + hash2D(col, row, 55) * 0.56);
    const sy = y + size * (0.22 + hash2D(col, row, 56) * 0.56);
    const r = size * 0.09 * ((sparkle - 0.78) / 0.22);
    ctx.fillStyle = 'rgba(186, 230, 253, 0.9)';
    ctx.beginPath();
    ctx.moveTo(sx, sy - r);
    ctx.lineTo(sx + r * 0.35, sy - r * 0.35);
    ctx.lineTo(sx + r, sy);
    ctx.lineTo(sx + r * 0.35, sy + r * 0.35);
    ctx.lineTo(sx, sy + r);
    ctx.lineTo(sx - r * 0.35, sy + r * 0.35);
    ctx.lineTo(sx - r, sy);
    ctx.lineTo(sx - r * 0.35, sy - r * 0.35);
    ctx.closePath();
    ctx.fill();
  }
}

/* ============================================================================
 * 10. BASE EAGLE HQ (128x128) — Royal White-Marble & Gold Pedestal
 *     + Crimson Velvet Emblem Base + Gleaming Cel-Shaded Golden Eagle
 * ============================================================================ */
function bakeEagleBase(alive: boolean): HTMLCanvasElement {
  const S = BASE_TEX_SIZE;
  const { canvas, ctx } = createOffscreen(S, S);
  const cx = S * 0.5;
  const cy = S * 0.5;

  if (!alive) {
    // Clean cracked white-marble rubble + scorched golden eagle wing fragments
    ctx.fillStyle = '#c8c0b4';
    traceRoundedRect(ctx, 4, 4, S - 8, S - 8, 8);
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.stroke();

    // Inner blasted dark crater
    ctx.fillStyle = '#47423e';
    ctx.beginPath();
    ctx.arc(cx, cy, 44, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Clean cel-shaded cracked marble slabs
    const slabs: Array<[number, number, number, number, number]> = [
      [28, 30, 22, 14, 0.25],
      [96, 28, 22, 15, -0.3],
      [26, 94, 24, 15, -0.2],
      [94, 92, 24, 16, 0.35],
    ];
    for (const [rx, ry, rw, rh, rot] of slabs) {
      ctx.save();
      ctx.translate(rx, ry);
      ctx.rotate(rot);
      ctx.fillStyle = '#f1ede4';
      ctx.fillRect(-rw * 0.5, -rh * 0.5, rw, rh);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.strokeRect(-rw * 0.5, -rh * 0.5, rw, rh);
      ctx.restore();
    }

    // Broken scorched golden wing fragments
    ctx.save();
    ctx.translate(45, 58);
    ctx.rotate(-0.42);
    ctx.fillStyle = '#eab308';
    ctx.fillRect(-15, -5, 30, 10);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.strokeRect(-15, -5, 30, 10);
    ctx.restore();

    ctx.save();
    ctx.translate(84, 70);
    ctx.rotate(0.5);
    ctx.fillStyle = '#d97706';
    ctx.fillRect(-14, -4.5, 28, 9);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.strokeRect(-14, -4.5, 28, 9);
    ctx.restore();

    return canvas;
  }

  // Royal White-Marble & Gold Pedestal Baseplate
  ctx.fillStyle = '#f8f6f0';
  traceRoundedRect(ctx, 2, 2, S - 4, S - 4, 8);
  ctx.fill();

  // Cel shadow bevel on marble pedestal
  ctx.fillStyle = '#d6d1c4';
  ctx.fillRect(6, S - 12, S - 12, 8);
  ctx.fillRect(S - 12, 6, 8, S - 12);

  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.2;
  traceRoundedRect(ctx, 2, 2, S - 4, S - 4, 8);
  ctx.stroke();

  // Royal Gold corner ornaments
  for (const [hx, hy] of [
    [8, 8],
    [S - 20, 8],
    [8, S - 20],
    [S - 20, S - 20],
  ]) {
    ctx.fillStyle = '#f59e0b';
    traceRoundedRect(ctx, hx, hy, 12, 12, 3);
    ctx.fill();
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(hx + 2, hy + 2, 5, 4);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.8;
    traceRoundedRect(ctx, hx, hy, 12, 12, 3);
    ctx.stroke();
  }

  // Raised Royal White-Marble Octagonal Plinth
  ctx.fillStyle = '#ffffff';
  traceOctagon(ctx, cx, cy, 56);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6;
  ctx.stroke();

  // Rich Crimson Velvet Inner Shield Crest
  ctx.fillStyle = '#b91c1c';
  traceOctagon(ctx, cx, cy, 47);
  ctx.fill();
  ctx.fillStyle = '#dc2626';
  traceOctagon(ctx, cx - 2, cy - 2, 41);
  ctx.fill();

  // Gleaming Gold Ring Border
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 3.2;
  traceOctagon(ctx, cx, cy, 45);
  ctx.stroke();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.8;
  traceOctagon(ctx, cx, cy, 47);
  ctx.stroke();

  // Crisp shadow behind Eagle
  ctx.save();
  ctx.translate(2.5, 3.2);
  traceEagleSilhouette(ctx, cx, cy);
  ctx.fillStyle = 'rgba(69, 10, 10, 0.45)';
  ctx.fill();
  ctx.restore();

  // Gleaming Cel-Shaded Sculpted Golden Spread-Wing Eagle!
  const goldGrad = ctx.createLinearGradient(cx, cy - 34, cx, cy + 34);
  goldGrad.addColorStop(0, '#fef9c3');
  goldGrad.addColorStop(0.32, '#facc15');
  goldGrad.addColorStop(0.7, '#eab308');
  goldGrad.addColorStop(1, '#ca8a04');
  traceEagleSilhouette(ctx, cx, cy);
  ctx.fillStyle = goldGrad;
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  ctx.stroke();

  // Crisp cel-shaded wing feather lines
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  for (const dir of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(cx + dir * 11, cy - 11);
    ctx.lineTo(cx + dir * 34, cy - 18);
    ctx.moveTo(cx + dir * 11, cy - 1);
    ctx.lineTo(cx + dir * 31, cy - 6);
    ctx.moveTo(cx + dir * 11, cy + 8);
    ctx.lineTo(cx + dir * 25, cy + 5);
    ctx.stroke();
  }

  // Gleaming diamond chest jewel
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(cx, cy - 8);
  ctx.lineTo(cx + 8, cy + 2);
  ctx.lineTo(cx, cy + 14);
  ctx.lineTo(cx - 8, cy + 2);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.8;
  ctx.stroke();

  // Eagle eyes
  ctx.fillStyle = INK;
  ctx.fillRect(cx - 5, cy - 23, 2.8, 2.8);
  ctx.fillRect(cx + 2.2, cy - 23, 2.8, 2.8);

  return canvas;
}

function traceOctagon(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
): void {
  const c = r * 0.42;
  ctx.beginPath();
  ctx.moveTo(cx - c, cy - r);
  ctx.lineTo(cx + c, cy - r);
  ctx.lineTo(cx + r, cy - c);
  ctx.lineTo(cx + r, cy + c);
  ctx.lineTo(cx + c, cy + r);
  ctx.lineTo(cx - c, cy + r);
  ctx.lineTo(cx - r, cy + c);
  ctx.lineTo(cx - r, cy - c);
  ctx.closePath();
}

function traceEagleSilhouette(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
): void {
  ctx.beginPath();
  ctx.moveTo(cx, cy - 33);
  ctx.lineTo(cx + 8, cy - 27);
  ctx.lineTo(cx + 7, cy - 17);
  ctx.lineTo(cx + 40, cy - 24);
  ctx.lineTo(cx + 37, cy - 13);
  ctx.lineTo(cx + 31, cy - 10);
  ctx.lineTo(cx + 35, cy - 3);
  ctx.lineTo(cx + 27, cy + 1);
  ctx.lineTo(cx + 30, cy + 8);
  ctx.lineTo(cx + 15, cy + 13);
  ctx.lineTo(cx + 11, cy + 20);
  ctx.lineTo(cx + 16, cy + 31);
  ctx.lineTo(cx + 6, cy + 29);
  ctx.lineTo(cx, cy + 35);
  ctx.lineTo(cx - 6, cy + 29);
  ctx.lineTo(cx - 16, cy + 31);
  ctx.lineTo(cx - 11, cy + 20);
  ctx.lineTo(cx - 15, cy + 13);
  ctx.lineTo(cx - 30, cy + 8);
  ctx.lineTo(cx - 27, cy + 1);
  ctx.lineTo(cx - 35, cy - 3);
  ctx.lineTo(cx - 31, cy - 10);
  ctx.lineTo(cx - 37, cy - 13);
  ctx.lineTo(cx - 40, cy - 24);
  ctx.lineTo(cx - 7, cy - 17);
  ctx.lineTo(cx - 8, cy - 27);
  ctx.closePath();
}

/** Draws Royal Eagle HQ + pulsing emerald beacon (alive) or smoldering embers (dead). */
export function drawBaseEagleHD(
  ctx: CanvasRenderingContext2D,
  atlas: TileTextureAtlas,
  x: number,
  y: number,
  size: number,
  alive: boolean,
  timeSec: number,
  underAttack: boolean,
  assets?: HDAssetStore,
): void {
  const hdEagle = assets?.get(alive ? 'eagle_alive' : 'eagle_destroyed') ?? null;
  ctx.drawImage(
    hdEagle ?? (alive ? atlas.eagleAlive : atlas.eagleDestroyed),
    x,
    y,
    size,
    size,
  );

  if (alive) {
    const pulse = 0.6 + 0.4 * Math.sin(timeSec * (underAttack ? 16 : 3.4));
    const bx = x + size * 0.5;
    const by = y + size * 0.9;
    const br = size * 0.07;

    const beaconGrad = ctx.createRadialGradient(bx, by, 0.5, bx, by, br * 2.5);
    if (underAttack) {
      beaconGrad.addColorStop(0, `rgba(239, 68, 68, ${(0.95 * pulse).toFixed(2)})`);
      beaconGrad.addColorStop(1, 'rgba(239, 68, 68, 0)');
    } else {
      beaconGrad.addColorStop(0, `rgba(16, 185, 129, ${(0.92 * pulse).toFixed(2)})`);
      beaconGrad.addColorStop(1, 'rgba(16, 185, 129, 0)');
    }
    ctx.fillStyle = beaconGrad;
    ctx.beginPath();
    ctx.arc(bx, by, br * 2.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = underAttack ? '#fca5a5' : '#6ee7b7';
    ctx.strokeStyle = INK;
    ctx.lineWidth = Math.max(0.8, size * 0.025);
    ctx.beginPath();
    ctx.arc(bx, by, br * 0.78, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    if (underAttack && Math.sin(timeSec * 16) > 0) {
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = Math.max(1.8, size * 0.06);
      ctx.strokeRect(x + 1, y + 1, size - 2, size - 2);
    }
  } else {
    const glow = 0.45 + 0.55 * Math.sin(timeSec * 4.2);
    const ex = x + size * 0.48;
    const ey = y + size * 0.52;
    const g = ctx.createRadialGradient(ex, ey, 1, ex, ey, size * 0.24);
    g.addColorStop(0, `rgba(249, 115, 22, ${(0.45 * glow).toFixed(2)})`);
    g.addColorStop(1, 'rgba(220, 38, 38, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(ex, ey, size * 0.24, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** Optional M2-ready stylized cel-shaded fire overlay for burning cells. */
export function drawBurningOverlayHD(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  timeSec: number,
  col: number,
  row: number,
): void {
  const t = timeSec * 10 + col * 1.7 + row * 2.3;
  const cx = x + size * 0.5;
  const cy = y + size * 0.55;
  const flicker = 0.84 + 0.16 * Math.sin(t);

  const glow = ctx.createRadialGradient(cx, cy, size * 0.05, cx, cy, size * 0.58 * flicker);
  glow.addColorStop(0, 'rgba(255, 251, 204, 0.96)');
  glow.addColorStop(0.42, 'rgba(249, 115, 22, 0.86)');
  glow.addColorStop(0.76, 'rgba(220, 38, 38, 0.58)');
  glow.addColorStop(1, 'rgba(220, 38, 38, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.58 * flicker, 0, Math.PI * 2);
  ctx.fill();
}
