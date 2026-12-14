/**
 * High-resolution (64x64 px per half-tile, 128x128 px for Eagle HQ, 96x96 px overhanging canopy)
 * procedural offscreen Canvas 2D military texture atlas for Tank 2004 Remake.
 *
 * Inspired by classic 2004 PC top-down military strategy / arcade tank aesthetics:
 * muted tactical earth tones, 2.5D northwest sun / southeast shadow lighting,
 * brushed gunmetal steel, organic multi-layered woodland canopies, and neighbor-aware shorelines.
 */

export const TILE_TEX_SIZE = 64;
export const BASE_TEX_SIZE = 128;
export const FOREST_TEX_SIZE = 96; // 64px core + 16px organic overhang per side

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

export interface RiverNeighbors {
  top: boolean;
  right: boolean;
  bottom: boolean;
  left: boolean;
}

/**
 * Pre-baked HD offscreen texture atlas for all 7 terrains, scorched forest, and Eagle HQ.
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
    const stage = (Math.max(1, Math.min(3, Math.round(hp))) as 1 | 2 | 3);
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
 * 1. GROUND — Tactical compacted olive-earth & sandstone soil
 * ============================================================================ */
function bakeGroundTile(variant: number): HTMLCanvasElement {
  const S = TILE_TEX_SIZE;
  const { canvas, ctx } = createOffscreen(S, S);
  const rand = makeRng(1001 + variant * 137);

  // Warm muted military compacted earth base
  const baseGrad = ctx.createLinearGradient(0, 0, S, S);
  baseGrad.addColorStop(0, '#31352c');
  baseGrad.addColorStop(0.5, '#2d3129');
  baseGrad.addColorStop(1, '#292d25');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, S, S);

  // Soft organic soil patches (sandstone dust & darker damp earth)
  for (let i = 0; i < 8; i++) {
    const cx = rand() * S;
    const cy = rand() * S;
    const r = 10 + rand() * 18;
    const warm = rand() > 0.48;
    const grad = ctx.createRadialGradient(cx, cy, 1, cx, cy, r);
    grad.addColorStop(
      0,
      warm ? 'rgba(92, 86, 66, 0.22)' : 'rgba(26, 30, 23, 0.24)',
    );
    grad.addColorStop(1, 'rgba(45, 49, 41, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Fine compacted gravel & soil grit
  for (let i = 0; i < 90; i++) {
    const x = rand() * S;
    const y = rand() * S;
    const sz = 0.8 + rand() * 1.6;
    const light = rand() > 0.52;
    ctx.fillStyle = light
      ? `rgba(142, 138, 114, ${(0.08 + rand() * 0.1).toFixed(2)})`
      : `rgba(18, 21, 16, ${(0.12 + rand() * 0.14).toFixed(2)})`;
    ctx.fillRect(x, y, sz, sz);
  }

  // Tiny scattered weathered pebbles with micro shadow/highlight
  for (let i = 0; i < 4; i++) {
    const px = 4 + rand() * (S - 8);
    const py = 4 + rand() * (S - 8);
    const pr = 1.2 + rand() * 1.4;
    ctx.fillStyle = 'rgba(15, 17, 13, 0.38)';
    ctx.beginPath();
    ctx.ellipse(px + 1, py + 1.1, pr, pr * 0.75, 0.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#5a5c4e';
    ctx.beginPath();
    ctx.ellipse(px, py, pr, pr * 0.72, 0.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(188, 185, 162, 0.35)';
    ctx.fillRect(px - pr * 0.4, py - pr * 0.4, pr * 0.7, pr * 0.5);
  }

  return canvas;
}

/* ============================================================================
 * 2. NORMAL BRICK — Warm terracotta masonry with realistic mortar bevels
 * ============================================================================ */
function bakeNormalBrickTile(variant: number): HTMLCanvasElement {
  const S = TILE_TEX_SIZE;
  const { canvas, ctx } = createOffscreen(S, S);
  const rand = makeRng(2021 + variant * 97);

  // Recessed warm cement mortar bed
  ctx.fillStyle = '#4f463e';
  ctx.fillRect(0, 0, S, S);

  // Subtle mortar texture
  for (let i = 0; i < 45; i++) {
    ctx.fillStyle =
      rand() > 0.5 ? 'rgba(140, 128, 115, 0.2)' : 'rgba(30, 24, 20, 0.25)';
    ctx.fillRect(rand() * S, rand() * S, 2, 2);
  }

  const stagger = variant >= 2;
  const mortar = 4;
  const rowH = (S - mortar * 2) / 2; // 28px per brick course

  const courses: Array<{ y: number; splits: number[] }> = [
    { y: 1, splits: stagger ? [0, 16, 48, 64] : [0, 32, 64] },
    { y: 1 + rowH + mortar, splits: stagger ? [0, 32, 64] : [0, 16, 48, 64] },
  ];

  const palettes: Array<[string, string, string]> = [
    ['#c96743', '#a64729', '#6e2714'],
    ['#be5d3b', '#983d22', '#642311'],
    ['#d0704b', '#ae4e2e', '#742b17'],
  ];

  for (const course of courses) {
    for (let i = 0; i < course.splits.length - 1; i++) {
      const x0 = course.splits[i];
      const x1 = course.splits[i + 1];
      const bx = x0 === 0 ? 1 : x0 + 2;
      const bw = x1 - bx - (x1 === S ? 1 : 2);
      if (bw <= 2) continue;

      const [hi, mid, lo] = palettes[Math.floor(rand() * palettes.length)];
      drawDetailedBrickBlock(ctx, bx, course.y, bw, rowH, hi, mid, lo, rand);
    }
  }

  // Top-left subtle overall block illumination and bottom-right outer edge depth
  ctx.fillStyle = 'rgba(255, 224, 196, 0.12)';
  ctx.fillRect(0, 0, S, 2);
  ctx.fillRect(0, 0, 2, S);
  ctx.fillStyle = 'rgba(20, 10, 6, 0.34)';
  ctx.fillRect(0, S - 2, S, 2);
  ctx.fillRect(S - 2, 0, 2, S);

  return canvas;
}

function drawDetailedBrickBlock(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  hi: string,
  mid: string,
  lo: string,
  rand: () => number,
): void {
  // Mortar drop shadow underneath brick
  ctx.fillStyle = 'rgba(24, 14, 10, 0.45)';
  ctx.fillRect(x + 1, y + 2, w, h);

  // Brick main body gradient (northwest lit)
  const grad = ctx.createLinearGradient(x, y, x, y + h);
  grad.addColorStop(0, hi);
  grad.addColorStop(0.24, mid);
  grad.addColorStop(0.82, mid);
  grad.addColorStop(1, lo);
  ctx.fillStyle = grad;
  ctx.fillRect(x, y, w, h);

  // Crisp top & left sun bevel
  ctx.fillStyle = 'rgba(255, 218, 185, 0.32)';
  ctx.fillRect(x, y, w, 2);
  ctx.fillRect(x, y, 2, h - 1);

  // Bottom & right shadow bevel
  ctx.fillStyle = 'rgba(42, 12, 5, 0.45)';
  ctx.fillRect(x, y + h - 2, w, 2);
  ctx.fillRect(x + w - 2, y + 1, 2, h - 1);

  // Clay pores & baked terracotta texture flecks
  const flecks = Math.max(4, Math.floor(w * 0.4));
  for (let k = 0; k < flecks; k++) {
    const fx = x + 2 + rand() * Math.max(1, w - 5);
    const fy = y + 2 + rand() * Math.max(1, h - 5);
    ctx.fillStyle =
      rand() > 0.55
        ? 'rgba(255, 200, 165, 0.16)'
        : 'rgba(54, 18, 9, 0.22)';
    ctx.fillRect(fx, fy, 1.5 + rand() * 2, 1.2 + rand() * 1.4);
  }
}

/* ============================================================================
 * 3. REINFORCED BRICK (3 HP) — Armored slate-crimson masonry + corner brackets
 *    HP 3 = intact, HP 2 = cracked & chipped, HP 1 = fractured with rebar
 * ============================================================================ */
function bakeReinforcedBrickTile(hp: 1 | 2 | 3, variant: number): HTMLCanvasElement {
  const S = TILE_TEX_SIZE;
  const { canvas, ctx } = createOffscreen(S, S);
  const rand = makeRng(3100 + hp * 503 + variant * 67);

  // Heavy dark iron-cement mortar
  ctx.fillStyle = '#25262a';
  ctx.fillRect(0, 0, S, S);

  const mortar = 4;
  const rowH = (S - mortar * 2) / 2;
  const stagger = variant === 1;

  const courses: Array<{ y: number; splits: number[] }> = [
    { y: 1, splits: stagger ? [0, 20, 48, 64] : [0, 32, 64] },
    { y: 1 + rowH + mortar, splits: stagger ? [0, 32, 64] : [0, 20, 48, 64] },
  ];

  // Darker fortified slate-umber brick palette (unmistakably heavier than normal brick)
  const hi = hp === 1 ? '#704943' : '#7d5048';
  const mid = hp === 1 ? '#523430' : '#5e3c37';
  const lo = '#331e1c';

  for (const course of courses) {
    for (let i = 0; i < course.splits.length - 1; i++) {
      const x0 = course.splits[i];
      const x1 = course.splits[i + 1];
      const bx = x0 === 0 ? 1 : x0 + 2;
      const bw = x1 - bx - (x1 === S ? 1 : 2);
      if (bw <= 2) continue;
      drawDetailedBrickBlock(ctx, bx, course.y, bw, rowH, hi, mid, lo, rand);
    }
  }

  // Horizontal steel reinforcement band across mid-seam
  const bandGrad = ctx.createLinearGradient(0, 28, 0, 36);
  bandGrad.addColorStop(0, '#727c88');
  bandGrad.addColorStop(0.5, '#4b535d');
  bandGrad.addColorStop(1, '#2b3036');
  ctx.fillStyle = bandGrad;
  ctx.fillRect(0, 29, S, 6);

  // Bolted gunmetal corner reinforcement brackets
  const corners: Array<[number, number]> = [
    [0, 0],
    [S - 13, 0],
    [0, S - 13],
    [S - 13, S - 13],
  ];
  for (const [cx, cy] of corners) {
    ctx.fillStyle = '#3b424c';
    ctx.fillRect(cx, cy, 13, 13);
    ctx.fillStyle = '#6c7785';
    ctx.fillRect(cx + 1, cy + 1, 11, 2);
    ctx.fillRect(cx + 1, cy + 1, 2, 11);
    ctx.fillStyle = '#1f242b';
    ctx.fillRect(cx + 1, cy + 11, 11, 2);
    ctx.fillRect(cx + 11, cy + 1, 2, 11);

    // Bolt head
    ctx.fillStyle = '#1c2026';
    ctx.beginPath();
    ctx.arc(cx + 6.5, cy + 6.5, 2.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#9aa6b4';
    ctx.beginPath();
    ctx.arc(cx + 6.1, cy + 6.1, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }

  // Mid-band rivets
  for (const rx of [16, 32, 48]) {
    ctx.fillStyle = '#20252b';
    ctx.beginPath();
    ctx.arc(rx, 32, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#a4b0be';
    ctx.beginPath();
    ctx.arc(rx - 0.5, 31.5, 1.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Progressive battle damage stages!
  if (hp <= 2) {
    // Stage 2 (HP = 2): Distinct diagonal fracture fissure + chipped concrete lip
    drawCrackPath(
      ctx,
      [
        [14, 6],
        [20, 17],
        [28, 24],
        [33, 33],
        [40, 41],
        [47, 50],
        [52, 59],
      ],
      2.6,
    );
    drawCrackPath(
      ctx,
      [
        [28, 24],
        [21, 31],
        [15, 39],
      ],
      1.8,
    );

    // Chipped dust impact scar
    ctx.fillStyle = 'rgba(20, 12, 11, 0.72)';
    ctx.beginPath();
    ctx.arc(32, 31, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(212, 180, 165, 0.5)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  if (hp === 1) {
    // Stage 3 (HP = 1): Severe structural fracturing, broken cavity & exposed iron rebar!
    // Deep central blasted cavity
    ctx.fillStyle = '#150d0c';
    ctx.beginPath();
    ctx.moveTo(22, 19);
    ctx.lineTo(39, 17);
    ctx.lineTo(46, 30);
    ctx.lineTo(41, 45);
    ctx.lineTo(24, 44);
    ctx.lineTo(17, 32);
    ctx.closePath();
    ctx.fill();

    // Exposed twisted dark metallic rebar bars inside the blasted cavity
    ctx.strokeStyle = '#6d7886';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(20, 26);
    ctx.lineTo(44, 24);
    ctx.moveTo(22, 37);
    ctx.lineTo(42, 39);
    ctx.moveTo(31, 18);
    ctx.lineTo(30, 45);
    ctx.stroke();

    ctx.strokeStyle = '#b4c0ce';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(20, 25.3);
    ctx.lineTo(44, 23.3);
    ctx.moveTo(22, 36.3);
    ctx.lineTo(42, 38.3);
    ctx.stroke();

    // Secondary spiderweb cracks radiating to corners
    drawCrackPath(
      ctx,
      [
        [51, 9],
        [44, 16],
        [37, 23],
      ],
      2.4,
    );
    drawCrackPath(
      ctx,
      [
        [24, 42],
        [15, 49],
        [8, 57],
      ],
      2.4,
    );
    drawCrackPath(
      ctx,
      [
        [44, 33],
        [54, 37],
        [62, 35],
      ],
      2.0,
    );

    // Chipped corner chunk missing
    ctx.fillStyle = '#120b0a';
    ctx.beginPath();
    ctx.moveTo(S, 0);
    ctx.lineTo(S - 11, 0);
    ctx.lineTo(S - 6, 8);
    ctx.lineTo(S, 11);
    ctx.closePath();
    ctx.fill();
  }

  return canvas;
}

function drawCrackPath(
  ctx: CanvasRenderingContext2D,
  pts: Array<[number, number]>,
  width: number,
): void {
  if (pts.length < 2) return;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Bright chipped edge highlight offset slightly
  ctx.strokeStyle = 'rgba(222, 190, 175, 0.55)';
  ctx.lineWidth = width + 1.2;
  ctx.beginPath();
  ctx.moveTo(pts[0][0] + 1, pts[0][1] + 0.8);
  for (let i = 1; i < pts.length; i++) {
    ctx.lineTo(pts[i][0] + 1, pts[i][1] + 0.8);
  }
  ctx.stroke();

  // Deep dark crack fissure
  ctx.strokeStyle = '#120a0a';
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
 * 4. STEEL WALL — Brushed gunmetal armor plate, specular bevel, 4 rivets
 * ============================================================================ */
function bakeSteelTile(variant: number): HTMLCanvasElement {
  const S = TILE_TEX_SIZE;
  const { canvas, ctx } = createOffscreen(S, S);
  const rand = makeRng(4200 + variant * 89);

  // Outer gunmetal armor slab gradient
  const base = ctx.createLinearGradient(0, 0, S, S);
  base.addColorStop(0, '#909ca8');
  base.addColorStop(0.45, '#687380');
  base.addColorStop(1, '#444d57');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, S, S);

  // Sharp machined outer chamfer bevel
  ctx.fillStyle = '#c8d2dc';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(S, 0);
  ctx.lineTo(S - 5, 5);
  ctx.lineTo(5, 5);
  ctx.lineTo(5, S - 5);
  ctx.lineTo(0, S);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#2a3139';
  ctx.beginPath();
  ctx.moveTo(S, S);
  ctx.lineTo(0, S);
  ctx.lineTo(5, S - 5);
  ctx.lineTo(S - 5, S - 5);
  ctx.lineTo(S - 5, 5);
  ctx.lineTo(S, 0);
  ctx.closePath();
  ctx.fill();

  // Recessed inner armor plate
  const inner = ctx.createLinearGradient(10, 10, S - 10, S - 10);
  inner.addColorStop(0, '#85929f');
  inner.addColorStop(0.4, '#6e7a87');
  inner.addColorStop(1, '#525c67');
  ctx.fillStyle = inner;
  ctx.fillRect(10, 10, S - 20, S - 20);

  // Inner plate bevel frame
  ctx.strokeStyle = '#333b44';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(10.5, 10.5, S - 21, S - 21);

  // Subtle brushed metal diagonal specular sheen
  ctx.save();
  ctx.beginPath();
  ctx.rect(11, 11, S - 22, S - 22);
  ctx.clip();

  const sheen = ctx.createLinearGradient(10, 10, 48, 48);
  sheen.addColorStop(0, 'rgba(235, 243, 250, 0.34)');
  sheen.addColorStop(0.35, 'rgba(235, 243, 250, 0.06)');
  sheen.addColorStop(0.5, 'rgba(255, 255, 255, 0.22)');
  sheen.addColorStop(0.65, 'rgba(235, 243, 250, 0)');
  ctx.fillStyle = sheen;
  ctx.fillRect(11, 11, S - 22, S - 22);

  // Subtle industrial cross-hatch / diamond tread pattern
  ctx.strokeStyle = 'rgba(30, 36, 42, 0.22)';
  ctx.lineWidth = 1;
  for (let d = -S; d < S * 2; d += 8) {
    ctx.beginPath();
    ctx.moveTo(d, 11);
    ctx.lineTo(d + 22, 33);
    ctx.moveTo(d, 33);
    ctx.lineTo(d + 22, 55);
    ctx.stroke();
  }

  // Fine horizontal brushed grain
  for (let i = 0; i < 24; i++) {
    ctx.fillStyle =
      rand() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(15,20,25,0.08)';
    ctx.fillRect(12 + rand() * 34, 12 + rand() * 38, 6 + rand() * 10, 1);
  }
  ctx.restore();

  // 4 countersunk corner rivets
  const rivets: Array<[number, number]> = [
    [11, 11],
    [S - 11, 11],
    [11, S - 11],
    [S - 11, S - 11],
  ];
  for (const [rx, ry] of rivets) {
    ctx.fillStyle = '#222830';
    ctx.beginPath();
    ctx.arc(rx, ry, 3.6, 0, Math.PI * 2);
    ctx.fill();

    const rGrad = ctx.createRadialGradient(rx - 1, ry - 1, 0.4, rx, ry, 3);
    rGrad.addColorStop(0, '#e2e9f0');
    rGrad.addColorStop(0.55, '#8c99a7');
    rGrad.addColorStop(1, '#3d4650');
    ctx.fillStyle = rGrad;
    ctx.beginPath();
    ctx.arc(rx, ry, 2.7, 0, Math.PI * 2);
    ctx.fill();
  }

  return canvas;
}

/* ============================================================================
 * 5. ENERGY WALL — Obsidian-steel conduit housing + live pulsing cyan plasma
 * ============================================================================ */
function bakeEnergyHousingTile(): HTMLCanvasElement {
  const S = TILE_TEX_SIZE;
  const { canvas, ctx } = createOffscreen(S, S);

  // Dark obsidian-steel emitter chassis
  const bg = ctx.createLinearGradient(0, 0, S, S);
  bg.addColorStop(0, '#222836');
  bg.addColorStop(0.5, '#151924');
  bg.addColorStop(1, '#0e111a');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, S, S);

  // Armored outer perimeter bevel
  ctx.strokeStyle = '#3b465c';
  ctx.lineWidth = 3;
  ctx.strokeRect(1.5, 1.5, S - 3, S - 3);

  // Deep plasma chamber recess
  ctx.fillStyle = '#091420';
  ctx.fillRect(8, 8, S - 16, S - 16);

  // Heavy corner emitter clamps
  const clamps: Array<[number, number]> = [
    [0, 0],
    [S - 15, 0],
    [0, S - 15],
    [S - 15, S - 15],
  ];
  for (const [cx, cy] of clamps) {
    const cg = ctx.createLinearGradient(cx, cy, cx + 15, cy + 15);
    cg.addColorStop(0, '#5a6880');
    cg.addColorStop(1, '#262d3d');
    ctx.fillStyle = cg;
    ctx.fillRect(cx, cy, 15, 15);

    ctx.fillStyle = '#0ea5e9';
    ctx.fillRect(cx + 5, cy + 5, 5, 5);
    ctx.fillStyle = '#bae6fd';
    ctx.fillRect(cx + 6, cy + 6, 3, 3);
  }

  // Subtle horizontal emitter fins
  ctx.fillStyle = '#283244';
  ctx.fillRect(10, 20, S - 20, 3);
  ctx.fillRect(10, S - 23, S - 20, 3);

  return canvas;
}

/** Draws Energy Wall housing + animated cyan/azure plasma barrier bars with soft bloom. */
export function drawEnergyWallHD(
  ctx: CanvasRenderingContext2D,
  atlas: TileTextureAtlas,
  x: number,
  y: number,
  size: number,
  timeSec: number,
  col: number,
  row: number,
): void {
  ctx.drawImage(atlas.energyHousing, x, y, size, size);

  const pulse = 0.5 + 0.5 * Math.sin(timeSec * 3.8 + (col + row) * 0.55);
  const cx = x + size * 0.5;
  const cy = y + size * 0.5;

  // Soft azure plasma bloom inside chamber
  const glow = ctx.createRadialGradient(cx, cy, size * 0.05, cx, cy, size * 0.44);
  glow.addColorStop(0, `rgba(186, 240, 255, ${(0.58 + pulse * 0.3).toFixed(2)})`);
  glow.addColorStop(0.5, `rgba(14, 165, 233, ${(0.34 + pulse * 0.24).toFixed(2)})`);
  glow.addColorStop(1, 'rgba(14, 165, 233, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(x + size * 0.1, y + size * 0.1, size * 0.8, size * 0.8);

  // Twin parallel horizontal plasma barrier conduits
  const barAlpha = (0.72 + pulse * 0.26).toFixed(2);
  ctx.fillStyle = `rgba(56, 189, 248, ${barAlpha})`;
  ctx.fillRect(x + size * 0.16, y + size * 0.35, size * 0.68, size * 0.1);
  ctx.fillRect(x + size * 0.16, y + size * 0.55, size * 0.68, size * 0.1);

  // Hot white-cyan core filaments
  ctx.fillStyle = `rgba(224, 248, 255, ${(0.75 + pulse * 0.25).toFixed(2)})`;
  ctx.fillRect(x + size * 0.2, y + size * 0.38, size * 0.6, size * 0.04);
  ctx.fillRect(x + size * 0.2, y + size * 0.58, size * 0.6, size * 0.04);

  // Subtle traveling energy pulse node
  const travel = ((timeSec * 1.4 + col * 0.23 + row * 0.17) % 1 + 1) % 1;
  const nx = x + size * (0.2 + travel * 0.6);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.82)';
  ctx.beginPath();
  ctx.arc(nx, cy, size * 0.08, 0, Math.PI * 2);
  ctx.fill();
}

/* ============================================================================
 * 6. DENSE FOREST — Organic overhanging overhead pine & broadleaf canopies
 * ============================================================================ */
function bakeForestGroundShadow(variant: number): HTMLCanvasElement {
  const S = FOREST_TEX_SIZE;
  const { canvas, ctx } = createOffscreen(S, S);
  const rand = makeRng(5100 + variant * 131);

  // Soft dappled woodland shadow on the earth underneath treetops (offset slightly SE)
  for (let i = 0; i < 4; i++) {
    const cx = S * 0.5 + (rand() - 0.5) * 36 + 5;
    const cy = S * 0.5 + (rand() - 0.5) * 36 + 6;
    const r = 18 + rand() * 12;
    const g = ctx.createRadialGradient(cx, cy, 2, cx, cy, r);
    g.addColorStop(0, 'rgba(8, 16, 10, 0.52)');
    g.addColorStop(0.7, 'rgba(10, 18, 12, 0.25)');
    g.addColorStop(1, 'rgba(10, 18, 12, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  return canvas;
}

function bakeForestCanopyTile(variant: number): HTMLCanvasElement {
  const S = FOREST_TEX_SIZE;
  const { canvas, ctx } = createOffscreen(S, S);
  const rand = makeRng(5500 + variant * 211);

  // 4 overlapping organic overhead treetops clustered inside the 64px core with soft overhang
  const trees: Array<{ x: number; y: number; r: number; pine: boolean }> = [
    { x: 34 + (rand() - 0.5) * 10, y: 34 + (rand() - 0.5) * 10, r: 22 + rand() * 5, pine: rand() > 0.45 },
    { x: 62 + (rand() - 0.5) * 10, y: 36 + (rand() - 0.5) * 10, r: 20 + rand() * 5, pine: rand() > 0.45 },
    { x: 36 + (rand() - 0.5) * 10, y: 62 + (rand() - 0.5) * 10, r: 21 + rand() * 5, pine: rand() > 0.45 },
    { x: 60 + (rand() - 0.5) * 10, y: 60 + (rand() - 0.5) * 10, r: 22 + rand() * 5, pine: rand() > 0.45 },
    { x: 48 + (rand() - 0.5) * 8, y: 48 + (rand() - 0.5) * 8, r: 23 + rand() * 4, pine: rand() > 0.5 },
  ];

  // Deep under-canopy shade volume
  for (const t of trees) {
    drawOrganicFoliageBlob(ctx, t.x + 2, t.y + 3, t.r, t.pine ? 9 : 7, '#122616', rand);
  }

  // Mid woodland green foliage layer
  for (const t of trees) {
    const shade = t.pine ? '#1e4226' : '#254f2b';
    drawOrganicFoliageBlob(ctx, t.x, t.y, t.r * 0.92, t.pine ? 9 : 7, shade, rand);
  }

  // Upper leafy crown clusters (shifted slightly NW toward sun)
  for (const t of trees) {
    const mid = t.pine ? '#2c5c33' : '#366b38';
    drawOrganicFoliageBlob(ctx, t.x - 1.5, t.y - 1.8, t.r * 0.72, t.pine ? 8 : 6, mid, rand);

    // Sunlit northwest leaf highlights
    const hi = t.pine ? '#467d44' : '#568d49';
    drawOrganicFoliageBlob(ctx, t.x - 3.2, t.y - 3.5, t.r * 0.44, 6, hi, rand);

    // Subtle crisp bright crown tips
    ctx.fillStyle = 'rgba(138, 184, 102, 0.48)';
    for (let k = 0; k < 5; k++) {
      const a = -Math.PI * 0.95 + rand() * Math.PI * 0.8;
      const dist = rand() * t.r * 0.45;
      ctx.beginPath();
      ctx.arc(
        t.x - 2 + Math.cos(a) * dist,
        t.y - 2 + Math.sin(a) * dist,
        1.4 + rand() * 1.6,
        0,
        Math.PI * 2,
      );
      ctx.fill();
    }
  }

  return canvas;
}

function drawOrganicFoliageBlob(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  lobes: number,
  color: string,
  rand: () => number,
): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  const steps = lobes * 2;
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    const isPeak = i % 2 === 0;
    const jitter = 0.88 + rand() * 0.24;
    const r = radius * (isPeak ? 1.0 : 0.78) * jitter;
    const px = cx + Math.cos(a) * r;
    const py = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
}

/* ============================================================================
 * 7. SCORCHED FOREST (M2-ready) — Charred ash patch + thin dead dark stumps
 * ============================================================================ */
function bakeScorchedForestTile(variant: number): HTMLCanvasElement {
  const S = TILE_TEX_SIZE;
  const { canvas, ctx } = createOffscreen(S, S);
  const rand = makeRng(6100 + variant * 173);

  // Soft radial soot & charcoal ash patch blended over earth
  const soot = ctx.createRadialGradient(S * 0.5, S * 0.5, 4, S * 0.5, S * 0.5, S * 0.52);
  soot.addColorStop(0, 'rgba(20, 18, 17, 0.84)');
  soot.addColorStop(0.68, 'rgba(30, 26, 24, 0.62)');
  soot.addColorStop(1, 'rgba(35, 32, 28, 0)');
  ctx.fillStyle = soot;
  ctx.fillRect(0, 0, S, S);

  // Pale ash dust flecks
  for (let i = 0; i < 24; i++) {
    ctx.fillStyle = `rgba(116, 108, 102, ${(0.14 + rand() * 0.16).toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(8 + rand() * (S - 16), 8 + rand() * (S - 16), 1 + rand() * 2, 0, Math.PI * 2);
    ctx.fill();
  }

  // 2–3 thin blackened dead tree stumps with jagged burnt limbs (very low occlusion)
  const stumps: Array<[number, number]> = [
    [18 + rand() * 10, 20 + rand() * 10],
    [40 + rand() * 10, 38 + rand() * 10],
  ];

  for (const [sx, sy] of stumps) {
    // Ground shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
    ctx.beginPath();
    ctx.ellipse(sx + 3, sy + 3, 5, 3, 0.3, 0, Math.PI * 2);
    ctx.fill();

    // Jagged dead branches
    ctx.strokeStyle = '#25211f';
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    for (let b = 0; b < 3; b++) {
      const a = rand() * Math.PI * 2;
      const len = 7 + rand() * 6;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + Math.cos(a) * len, sy + Math.sin(a) * len);
      ctx.stroke();
    }

    // Charred stump core
    ctx.fillStyle = '#1b1716';
    ctx.beginPath();
    ctx.arc(sx, sy, 3.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#4c433e';
    ctx.beginPath();
    ctx.arc(sx - 0.6, sy - 0.6, 1.5, 0, Math.PI * 2);
    ctx.fill();
  }

  return canvas;
}

/* ============================================================================
 * 8. RIVER — Deep military teal-blue water + neighbor-aware shoreline banks
 * ============================================================================ */
function bakeRiverBaseTile(variant: number): HTMLCanvasElement {
  const S = TILE_TEX_SIZE;
  const { canvas, ctx } = createOffscreen(S, S);
  const rand = makeRng(7200 + variant * 113);

  // Rich deep military teal-blue water
  const grad = ctx.createLinearGradient(0, 0, 0, S);
  grad.addColorStop(0, '#17475b');
  grad.addColorStop(0.5, '#1b5269');
  grad.addColorStop(1, '#154255');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, S, S);

  // Subtle submerged depth currents
  for (let i = 0; i < 6; i++) {
    const cx = rand() * S;
    const cy = rand() * S;
    const rx = 14 + rand() * 14;
    const ry = 6 + rand() * 8;
    ctx.fillStyle =
      rand() > 0.5 ? 'rgba(13, 40, 54, 0.24)' : 'rgba(48, 124, 148, 0.16)';
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  return canvas;
}

/** Draws HD River tile with neighbor-aware earthen shoreline banks & animated ripples. */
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
): void {
  ctx.drawImage(atlas.getRiverBase(col, row), x, y, size + 0.35, size + 0.35);

  // Smooth animated flowing specular ripples
  const flow = ((timeSec * 8 + col * 5 + row * 7) % size + size) % size;
  const wLen = size * 0.48;

  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, size, size);
  ctx.clip();

  // Gentle flowing wave streaks
  ctx.strokeStyle = 'rgba(136, 206, 224, 0.28)';
  ctx.lineWidth = Math.max(1, size * 0.065);
  ctx.lineCap = 'round';

  const drawWaveLine = (wx: number, wy: number, len: number) => {
    ctx.beginPath();
    ctx.moveTo(x + wx, y + wy);
    ctx.quadraticCurveTo(x + wx + len * 0.5, y + wy - size * 0.05, x + wx + len, y + wy);
    ctx.stroke();
  };

  drawWaveLine(flow - size * 0.3, size * 0.28, wLen);
  drawWaveLine(flow - size * 0.3 - size, size * 0.28, wLen);
  drawWaveLine(((flow + size * 0.5) % size) - size * 0.2, size * 0.72, wLen * 0.9);
  drawWaveLine(((flow + size * 0.5) % size) - size * 1.2, size * 0.72, wLen * 0.9);

  // Subtle twinkling specular water glint
  const glint = Math.sin(timeSec * 2.9 + col * 1.8 + row * 2.4);
  if (glint > 0.72) {
    const gx = x + size * (0.25 + hash2D(col, row, 41) * 0.5);
    const gy = y + size * (0.25 + hash2D(col, row, 42) * 0.5);
    ctx.fillStyle = `rgba(218, 246, 255, ${((glint - 0.72) * 2.2).toFixed(2)})`;
    ctx.fillRect(gx - size * 0.08, gy, size * 0.16, Math.max(1, size * 0.05));
  }

  // Neighbor-aware earthen shoreline banks & turquoise shallows
  const bank = size * 0.16;
  const shallow = size * 0.28;

  if (!neighbors.top) {
    const g = ctx.createLinearGradient(x, y, x, y + shallow);
    g.addColorStop(0, '#464436');
    g.addColorStop(0.32, '#2d3b38');
    g.addColorStop(0.55, 'rgba(66, 148, 166, 0.42)');
    g.addColorStop(1, 'rgba(27, 82, 105, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(x, y, size, shallow);
    // Bank drop shadow onto water (sun from NW)
    ctx.fillStyle = 'rgba(7, 19, 27, 0.34)';
    ctx.fillRect(x, y + bank * 0.5, size, bank * 0.55);
  }
  if (!neighbors.left) {
    const g = ctx.createLinearGradient(x, y, x + shallow, y);
    g.addColorStop(0, '#464436');
    g.addColorStop(0.32, '#2d3b38');
    g.addColorStop(0.55, 'rgba(66, 148, 166, 0.42)');
    g.addColorStop(1, 'rgba(27, 82, 105, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(x, y, shallow, size);
    ctx.fillStyle = 'rgba(7, 19, 27, 0.3)';
    ctx.fillRect(x + bank * 0.5, y, bank * 0.55, size);
  }
  if (!neighbors.bottom) {
    const g = ctx.createLinearGradient(x, y + size, x, y + size - shallow);
    g.addColorStop(0, '#5a5646');
    g.addColorStop(0.32, '#3a4a47');
    g.addColorStop(0.6, 'rgba(92, 174, 190, 0.34)');
    g.addColorStop(1, 'rgba(27, 82, 105, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(x, y + size - shallow, size, shallow);
  }
  if (!neighbors.right) {
    const g = ctx.createLinearGradient(x + size, y, x + size - shallow, y);
    g.addColorStop(0, '#5a5646');
    g.addColorStop(0.32, '#3a4a47');
    g.addColorStop(0.6, 'rgba(92, 174, 190, 0.34)');
    g.addColorStop(1, 'rgba(27, 82, 105, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(x + size - shallow, y, shallow, size);
  }

  ctx.restore();
}

/* ============================================================================
 * 9. SNOW — Wind-sculpted glacial snowdrifts with soft blue hollows
 * ============================================================================ */
function bakeSnowTile(variant: number): HTMLCanvasElement {
  const S = TILE_TEX_SIZE;
  const { canvas, ctx } = createOffscreen(S, S);
  const rand = makeRng(8300 + variant * 149);

  // Soft glacial snowfield base
  const grad = ctx.createLinearGradient(0, 0, S, S);
  grad.addColorStop(0, '#e3edf5');
  grad.addColorStop(0.5, '#d6e3ee');
  grad.addColorStop(1, '#c5d7e7');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, S, S);

  // Soft wind-hollow cool blue troughs
  for (let i = 0; i < 4; i++) {
    const cx = rand() * S;
    const cy = rand() * S;
    const rx = 14 + rand() * 16;
    const ry = 6 + rand() * 7;
    const g = ctx.createRadialGradient(cx, cy, 1, cx, cy, rx);
    g.addColorStop(0, 'rgba(136, 166, 196, 0.34)');
    g.addColorStop(1, 'rgba(197, 215, 231, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, -0.25, 0, Math.PI * 2);
    ctx.fill();
  }

  // Sculpted sunlit white snowdrift crests
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.78)';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  for (let i = 0; i < 2; i++) {
    const sy = 14 + i * 30 + (rand() - 0.5) * 8;
    ctx.beginPath();
    ctx.moveTo(4, sy);
    ctx.bezierCurveTo(22, sy - 6, 42, sy + 5, S - 4, sy - 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(148, 178, 206, 0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(6, sy + 3);
    ctx.bezierCurveTo(22, sy - 3, 42, sy + 8, S - 4, sy + 1);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.78)';
    ctx.lineWidth = 3;
  }

  // Subtle crystalline frost powder
  for (let i = 0; i < 32; i++) {
    ctx.fillStyle =
      rand() > 0.35 ? 'rgba(255, 255, 255, 0.65)' : 'rgba(140, 170, 200, 0.32)';
    ctx.fillRect(rand() * S, rand() * S, 1.5, 1.5);
  }

  return canvas;
}

/** Draws HD Snow tile + subtle crystalline frost twinkle. */
export function drawSnowHD(
  ctx: CanvasRenderingContext2D,
  atlas: TileTextureAtlas,
  x: number,
  y: number,
  size: number,
  timeSec: number,
  col: number,
  row: number,
): void {
  ctx.drawImage(atlas.getSnow(col, row), x, y, size, size);

  const sparkle = Math.sin(timeSec * 2.6 + col * 2.3 + row * 1.7);
  if (sparkle > 0.8) {
    const sx = x + size * (0.2 + hash2D(col, row, 55) * 0.6);
    const sy = y + size * (0.2 + hash2D(col, row, 56) * 0.6);
    const a = ((sparkle - 0.8) * 4.5).toFixed(2);
    ctx.fillStyle = `rgba(255, 255, 255, ${a})`;
    ctx.fillRect(sx - size * 0.06, sy, size * 0.12, Math.max(1, size * 0.04));
    ctx.fillRect(sx, sy - size * 0.06, Math.max(1, size * 0.04), size * 0.12);
  }
}

/* ============================================================================
 * 10. BASE EAGLE HQ (128x128) — Sculpted metallic gold & bronze emblem
 * ============================================================================ */
function bakeEagleBase(alive: boolean): HTMLCanvasElement {
  const S = BASE_TEX_SIZE;
  const { canvas, ctx } = createOffscreen(S, S);
  const cx = S * 0.5;
  const cy = S * 0.5;

  if (!alive) {
    // Blasted dark concrete command pad & charred crater
    const pad = ctx.createRadialGradient(cx, cy, 8, cx, cy, S * 0.5);
    pad.addColorStop(0, '#120f0e');
    pad.addColorStop(0.55, '#25201e');
    pad.addColorStop(0.85, '#3b3732');
    pad.addColorStop(1, '#262420');
    ctx.fillStyle = pad;
    ctx.fillRect(4, 4, S - 8, S - 8);

    // Cracked octagonal rim remnants
    ctx.strokeStyle = '#524b44';
    ctx.lineWidth = 4;
    traceOctagon(ctx, cx, cy, 56);
    ctx.stroke();

    // Jagged rubble slabs
    const slabs: Array<[number, number, number, number, number, string]> = [
      [24, 28, 22, 14, 0.25, '#46413d'],
      [82, 24, 24, 16, -0.3, '#3b3633'],
      [22, 86, 26, 16, -0.2, '#4c4641'],
      [80, 82, 24, 18, 0.35, '#3e3834'],
      [48, 56, 20, 14, 0.12, '#332e2b'],
    ];
    for (const [rx, ry, rw, rh, rot, col] of slabs) {
      ctx.save();
      ctx.translate(rx, ry);
      ctx.rotate(rot);
      ctx.fillStyle = col;
      ctx.fillRect(-rw * 0.5, -rh * 0.5, rw, rh);
      ctx.strokeStyle = '#1c1817';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(-rw * 0.5, -rh * 0.5, rw, rh);
      ctx.restore();
    }

    // Broken metallic gold-bronze eagle wing fragments
    ctx.save();
    ctx.translate(42, 58);
    ctx.rotate(-0.45);
    ctx.fillStyle = '#926722';
    ctx.fillRect(-14, -5, 28, 10);
    ctx.fillStyle = '#cfa244';
    ctx.fillRect(-12, -4, 18, 4);
    ctx.restore();

    ctx.save();
    ctx.translate(84, 68);
    ctx.rotate(0.55);
    ctx.fillStyle = '#855a1c';
    ctx.fillRect(-13, -4, 26, 9);
    ctx.fillStyle = '#bd9038';
    ctx.fillRect(-10, -3, 14, 3);
    ctx.restore();

    return canvas;
  }

  // Fortified armored baseplate
  const baseGrad = ctx.createLinearGradient(0, 0, S, S);
  baseGrad.addColorStop(0, '#5a636e');
  baseGrad.addColorStop(0.5, '#383f47');
  baseGrad.addColorStop(1, '#20252b');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(2, 2, S - 4, S - 4);

  // Subtle corner hazard bolts
  ctx.fillStyle = '#c99632';
  for (const [hx, hy] of [
    [8, 8],
    [S - 18, 8],
    [8, S - 18],
    [S - 18, S - 18],
  ]) {
    ctx.fillRect(hx, hy, 10, 10);
    ctx.fillStyle = '#242930';
    ctx.fillRect(hx + 2, hy + 2, 6, 6);
    ctx.fillStyle = '#c99632';
  }

  // Raised octagonal steel command pedestal
  const octGrad = ctx.createLinearGradient(12, 12, S - 12, S - 12);
  octGrad.addColorStop(0, '#788492');
  octGrad.addColorStop(0.5, '#4c5662');
  octGrad.addColorStop(1, '#2b323a');
  ctx.fillStyle = octGrad;
  traceOctagon(ctx, cx, cy, 56);
  ctx.fill();
  ctx.strokeStyle = '#9aa7b6';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Deep crimson-burgundy armored crest shield
  const crestGrad = ctx.createRadialGradient(cx - 10, cy - 12, 6, cx, cy, 48);
  crestGrad.addColorStop(0, '#a62835');
  crestGrad.addColorStop(0.65, '#781822');
  crestGrad.addColorStop(1, '#490c13');
  ctx.fillStyle = crestGrad;
  traceOctagon(ctx, cx, cy, 46);
  ctx.fill();

  // Gold metallic inner trim border
  ctx.strokeStyle = '#d4a138';
  ctx.lineWidth = 2.5;
  traceOctagon(ctx, cx, cy, 44);
  ctx.stroke();

  // Eagle drop shadow on crest
  ctx.save();
  ctx.translate(2.5, 3.5);
  traceEagleSilhouette(ctx, cx, cy);
  ctx.fillStyle = 'rgba(20, 4, 6, 0.6)';
  ctx.fill();
  ctx.restore();

  // Sculpted metallic gold & bronze Eagle emblem
  const goldGrad = ctx.createLinearGradient(cx, cy - 34, cx, cy + 34);
  goldGrad.addColorStop(0, '#fff3b8');
  goldGrad.addColorStop(0.28, '#e8b948');
  goldGrad.addColorStop(0.62, '#bd8320');
  goldGrad.addColorStop(1, '#855312');
  traceEagleSilhouette(ctx, cx, cy);
  ctx.fillStyle = goldGrad;
  ctx.fill();
  ctx.strokeStyle = '#5c3608';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Feather tier highlights on both wings
  ctx.strokeStyle = 'rgba(255, 245, 195, 0.65)';
  ctx.lineWidth = 2;
  for (const dir of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(cx + dir * 10, cy - 10);
    ctx.lineTo(cx + dir * 35, cy - 18);
    ctx.moveTo(cx + dir * 10, cy - 1);
    ctx.lineTo(cx + dir * 32, cy - 6);
    ctx.moveTo(cx + dir * 10, cy + 8);
    ctx.lineTo(cx + dir * 26, cy + 5);
    ctx.stroke();
  }

  // Central bronze-gold chest star / shield
  ctx.fillStyle = '#fff0a8';
  ctx.beginPath();
  ctx.moveTo(cx, cy - 8);
  ctx.lineTo(cx + 8, cy + 2);
  ctx.lineTo(cx, cy + 14);
  ctx.lineTo(cx - 8, cy + 2);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#7c4d0f';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // Sharp eagle eyes & beak accent
  ctx.fillStyle = '#3d1c05';
  ctx.fillRect(cx - 5, cy - 23, 2.5, 2.5);
  ctx.fillRect(cx + 2.5, cy - 23, 2.5, 2.5);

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
  // Head & crown
  ctx.moveTo(cx, cy - 33);
  ctx.lineTo(cx + 8, cy - 27);
  ctx.lineTo(cx + 7, cy - 17);
  // Right outspread multi-tiered wing
  ctx.lineTo(cx + 40, cy - 24);
  ctx.lineTo(cx + 37, cy - 13);
  ctx.lineTo(cx + 31, cy - 10);
  ctx.lineTo(cx + 35, cy - 3);
  ctx.lineTo(cx + 27, cy + 1);
  ctx.lineTo(cx + 30, cy + 8);
  ctx.lineTo(cx + 15, cy + 13);
  // Right body & tail feathers
  ctx.lineTo(cx + 11, cy + 20);
  ctx.lineTo(cx + 16, cy + 31);
  ctx.lineTo(cx + 6, cy + 29);
  ctx.lineTo(cx, cy + 35);
  ctx.lineTo(cx - 6, cy + 29);
  ctx.lineTo(cx - 16, cy + 31);
  ctx.lineTo(cx - 11, cy + 20);
  // Left outspread multi-tiered wing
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

/** Draws Base Eagle HQ + animated status beacon (alive) or smoldering embers (dead). */
export function drawBaseEagleHD(
  ctx: CanvasRenderingContext2D,
  atlas: TileTextureAtlas,
  x: number,
  y: number,
  size: number,
  alive: boolean,
  timeSec: number,
  underAttack: boolean,
): void {
  ctx.drawImage(alive ? atlas.eagleAlive : atlas.eagleDestroyed, x, y, size, size);

  if (alive) {
    // Subtle status beacon at bottom rim (calm emerald normally, urgent crimson flash when under attack)
    const pulse = 0.55 + 0.45 * Math.sin(timeSec * (underAttack ? 16 : 3.2));
    const bx = x + size * 0.5;
    const by = y + size * 0.9;
    const br = size * 0.065;

    const beaconGrad = ctx.createRadialGradient(bx, by, 0.5, bx, by, br * 2.6);
    if (underAttack) {
      beaconGrad.addColorStop(0, `rgba(255, 110, 110, ${(0.85 * pulse).toFixed(2)})`);
      beaconGrad.addColorStop(1, 'rgba(239, 68, 68, 0)');
    } else {
      beaconGrad.addColorStop(0, `rgba(110, 231, 183, ${(0.75 * pulse).toFixed(2)})`);
      beaconGrad.addColorStop(1, 'rgba(16, 185, 129, 0)');
    }
    ctx.fillStyle = beaconGrad;
    ctx.beginPath();
    ctx.arc(bx, by, br * 2.6, 0, Math.PI * 2);
    ctx.fill();

    if (underAttack && Math.sin(timeSec * 16) > 0) {
      ctx.strokeStyle = 'rgba(239, 68, 68, 0.72)';
      ctx.lineWidth = Math.max(1.5, size * 0.05);
      ctx.strokeRect(x + 1, y + 1, size - 2, size - 2);
    }
  } else {
    // Faint glowing ember coals & drifting smoke wisp on destroyed HQ
    const glow = 0.45 + 0.55 * Math.sin(timeSec * 4.2);
    const ex = x + size * 0.48;
    const ey = y + size * 0.52;
    const g = ctx.createRadialGradient(ex, ey, 1, ex, ey, size * 0.24);
    g.addColorStop(0, `rgba(249, 115, 22, ${(0.35 * glow).toFixed(2)})`);
    g.addColorStop(1, 'rgba(220, 38, 38, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(ex, ey, size * 0.24, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** Optional M2-ready realistic flickering fire & smoke overlay for burning cells. */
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
  const flicker = 0.8 + 0.2 * Math.sin(t);

  const glow = ctx.createRadialGradient(cx, cy, size * 0.05, cx, cy, size * 0.6 * flicker);
  glow.addColorStop(0, 'rgba(255, 245, 180, 0.92)');
  glow.addColorStop(0.38, 'rgba(249, 115, 22, 0.78)');
  glow.addColorStop(0.72, 'rgba(185, 28, 28, 0.48)');
  glow.addColorStop(1, 'rgba(185, 28, 28, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.6 * flicker, 0, Math.PI * 2);
  ctx.fill();
}
