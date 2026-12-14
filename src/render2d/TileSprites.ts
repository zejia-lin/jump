/**
 * High-resolution (64x64 px per half-tile, 128x128 px for Eagle HQ, 96x96 px overhanging canopy)
 * procedural offscreen Canvas 2D SUNLIT DAYLIGHT military texture atlas for Tank 2004 Remake.
 *
 * Crisp daytime palette inspired by Advance Wars / sunny Red Alert 2 / classic PC Tank 2004:
 * warm sunlit meadow ground, terracotta brickwork with cream mortar, sunlit limestone-concrete
 * reinforced walls, bright brushed silver steel, crystal sky-blue energy barriers, lush emerald
 * overhanging canopies, sparkling azure rivers with sandy banks, and pure sunlit snow.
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
 * Pre-baked HD offscreen daylight texture atlas for all 7 terrains, scorched forest, and Eagle HQ.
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
 * 1. GROUND — Bright, sunny daytime meadow grassland & soft warm earth
 * ============================================================================ */
function bakeGroundTile(variant: number): HTMLCanvasElement {
  const S = TILE_TEX_SIZE;
  const { canvas, ctx } = createOffscreen(S, S);
  const rand = makeRng(1011 + variant * 137);

  // Airy sunlit meadow sage-green base
  const baseGrad = ctx.createLinearGradient(0, 0, S, S);
  baseGrad.addColorStop(0, '#c1d49c');
  baseGrad.addColorStop(0.5, '#b6ca90');
  baseGrad.addColorStop(1, '#acc286');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, S, S);

  // Soft sunlit warm grass & light sandstone soil dappling
  for (let i = 0; i < 7; i++) {
    const cx = rand() * S;
    const cy = rand() * S;
    const r = 12 + rand() * 18;
    const sunlit = rand() > 0.44;
    const grad = ctx.createRadialGradient(cx, cy, 1, cx, cy, r);
    grad.addColorStop(
      0,
      sunlit ? 'rgba(224, 236, 182, 0.34)' : 'rgba(138, 166, 102, 0.24)',
    );
    grad.addColorStop(1, 'rgba(182, 202, 144, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Delicate organic grass tufts (subtle, clean, low-noise)
  ctx.lineCap = 'round';
  for (let i = 0; i < 10; i++) {
    const gx = 5 + rand() * (S - 10);
    const gy = 6 + rand() * (S - 10);
    ctx.strokeStyle =
      rand() > 0.45 ? 'rgba(116, 148, 82, 0.42)' : 'rgba(222, 238, 178, 0.45)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(gx, gy);
    ctx.lineTo(gx - 1.5, gy - 3.5);
    ctx.moveTo(gx, gy);
    ctx.lineTo(gx + 1.8, gy - 3.2);
    ctx.stroke();
  }

  // Subtle sunlit warm earth pebbles
  for (let i = 0; i < 3; i++) {
    const px = 6 + rand() * (S - 12);
    const py = 6 + rand() * (S - 12);
    const pr = 1.1 + rand() * 1.1;
    ctx.fillStyle = 'rgba(72, 92, 58, 0.22)';
    ctx.beginPath();
    ctx.ellipse(px + 0.8, py + 0.9, pr, pr * 0.72, 0.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#d8d4b8';
    ctx.beginPath();
    ctx.ellipse(px, py, pr, pr * 0.7, 0.2, 0, Math.PI * 2);
    ctx.fill();
  }

  return canvas;
}

/* ============================================================================
 * 2. NORMAL BRICK — Bright sunlit terracotta-orange masonry & cream mortar
 * ============================================================================ */
function bakeNormalBrickTile(variant: number): HTMLCanvasElement {
  const S = TILE_TEX_SIZE;
  const { canvas, ctx } = createOffscreen(S, S);
  const rand = makeRng(2029 + variant * 97);

  // Bright warm cream-sandstone mortar bed
  ctx.fillStyle = '#ece1cc';
  ctx.fillRect(0, 0, S, S);

  // Subtle mortar grain
  for (let i = 0; i < 36; i++) {
    ctx.fillStyle =
      rand() > 0.5 ? 'rgba(255, 252, 244, 0.45)' : 'rgba(165, 146, 122, 0.26)';
    ctx.fillRect(rand() * S, rand() * S, 2, 2);
  }

  const stagger = variant >= 2;
  const mortar = 4;
  const rowH = (S - mortar * 2) / 2;

  const courses: Array<{ y: number; splits: number[] }> = [
    { y: 1, splits: stagger ? [0, 16, 48, 64] : [0, 32, 64] },
    { y: 1 + rowH + mortar, splits: stagger ? [0, 32, 64] : [0, 16, 48, 64] },
  ];

  const palettes: Array<[string, string, string]> = [
    ['#f0945c', '#d96b38', '#a1431b'],
    ['#e8864f', '#cf5f2e', '#963b16'],
    ['#f59c66', '#e0743f', '#a84920'],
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

  // Crisp sunlit top-left rim and soft bottom-right edge definition
  ctx.fillStyle = 'rgba(255, 244, 224, 0.34)';
  ctx.fillRect(0, 0, S, 2);
  ctx.fillRect(0, 0, 2, S);
  ctx.fillStyle = 'rgba(92, 38, 16, 0.32)';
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
  // Subtle mortar lip shadow
  ctx.fillStyle = 'rgba(110, 62, 34, 0.3)';
  ctx.fillRect(x + 1, y + 1.5, w, h);

  // Sunlit terracotta gradient
  const grad = ctx.createLinearGradient(x, y, x, y + h);
  grad.addColorStop(0, hi);
  grad.addColorStop(0.25, mid);
  grad.addColorStop(0.84, mid);
  grad.addColorStop(1, lo);
  ctx.fillStyle = grad;
  ctx.fillRect(x, y, w, h);

  // Bright top/left bevel highlight
  ctx.fillStyle = 'rgba(255, 240, 218, 0.42)';
  ctx.fillRect(x, y, w, 2);
  ctx.fillRect(x, y, 2, h - 1);

  // Bottom/right bevel shade
  ctx.fillStyle = 'rgba(94, 34, 12, 0.36)';
  ctx.fillRect(x, y + h - 2, w, 2);
  ctx.fillRect(x + w - 2, y + 1, 2, h - 1);

  // Fine baked clay texture flecks
  const flecks = Math.max(4, Math.floor(w * 0.35));
  for (let k = 0; k < flecks; k++) {
    const fx = x + 2 + rand() * Math.max(1, w - 5);
    const fy = y + 2 + rand() * Math.max(1, h - 5);
    ctx.fillStyle =
      rand() > 0.52
        ? 'rgba(255, 232, 206, 0.24)'
        : 'rgba(105, 42, 18, 0.16)';
    ctx.fillRect(fx, fy, 1.5 + rand() * 1.8, 1.2 + rand() * 1.3);
  }
}

/* ============================================================================
 * 3. REINFORCED BRICK (3 HP) — Sunlit limestone/concrete armor blocks + silver brackets
 *    HP 3 = intact, HP 2 = crisp dark cracks, HP 1 = fractured cavity + steel rebar
 * ============================================================================ */
function bakeReinforcedBrickTile(hp: 1 | 2 | 3, variant: number): HTMLCanvasElement {
  const S = TILE_TEX_SIZE;
  const { canvas, ctx } = createOffscreen(S, S);
  const rand = makeRng(3119 + hp * 503 + variant * 67);

  // Clean sunlit light-concrete mortar
  ctx.fillStyle = '#d3dce4';
  ctx.fillRect(0, 0, S, S);

  const mortar = 4;
  const rowH = (S - mortar * 2) / 2;
  const stagger = variant === 1;

  const courses: Array<{ y: number; splits: number[] }> = [
    { y: 1, splits: stagger ? [0, 20, 48, 64] : [0, 32, 64] },
    { y: 1 + rowH + mortar, splits: stagger ? [0, 32, 64] : [0, 20, 48, 64] },
  ];

  // Clean sunlit limestone / armored concrete palette (clearly distinct from orange brick & bright steel)
  const hi = hp === 1 ? '#b7c0c9' : '#c6d0d9';
  const mid = hp === 1 ? '#939ea9' : '#a1acb7';
  const lo = '#6c7783';

  for (const course of courses) {
    for (let i = 0; i < course.splits.length - 1; i++) {
      const x0 = course.splits[i];
      const x1 = course.splits[i + 1];
      const bx = x0 === 0 ? 1 : x0 + 2;
      const bw = x1 - bx - (x1 === S ? 1 : 2);
      if (bw <= 2) continue;
      drawConcreteBlock(ctx, bx, course.y, bw, rowH, hi, mid, lo, rand);
    }
  }

  // Brushed silver horizontal reinforcement strap
  const bandGrad = ctx.createLinearGradient(0, 29, 0, 35);
  bandGrad.addColorStop(0, '#eef4f9');
  bandGrad.addColorStop(0.5, '#bcc8d4');
  bandGrad.addColorStop(1, '#7c8996');
  ctx.fillStyle = bandGrad;
  ctx.fillRect(0, 29, S, 6);

  // Bright silver bolted corner brackets
  const corners: Array<[number, number]> = [
    [0, 0],
    [S - 13, 0],
    [0, S - 13],
    [S - 13, S - 13],
  ];
  for (const [cx, cy] of corners) {
    ctx.fillStyle = '#c5d0db';
    ctx.fillRect(cx, cy, 13, 13);
    ctx.fillStyle = '#f1f6fa';
    ctx.fillRect(cx + 1, cy + 1, 11, 2);
    ctx.fillRect(cx + 1, cy + 1, 2, 11);
    ctx.fillStyle = '#697684';
    ctx.fillRect(cx + 1, cy + 11, 11, 2);
    ctx.fillRect(cx + 11, cy + 1, 2, 11);

    // Countersunk bolt head
    ctx.fillStyle = '#475361';
    ctx.beginPath();
    ctx.arc(cx + 6.5, cy + 6.5, 2.7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e5edf4';
    ctx.beginPath();
    ctx.arc(cx + 6, cy + 6, 1.6, 0, Math.PI * 2);
    ctx.fill();
  }

  // Mid-strap rivets
  for (const rx of [16, 32, 48]) {
    ctx.fillStyle = '#4d5966';
    ctx.beginPath();
    ctx.arc(rx, 32, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(rx - 0.5, 31.5, 1.1, 0, Math.PI * 2);
    ctx.fill();
  }

  // Crisp outer perimeter frame
  ctx.strokeStyle = 'rgba(72, 84, 98, 0.45)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(0.75, 0.75, S - 1.5, S - 1.5);

  // Progressive battle damage stages!
  if (hp <= 2) {
    // Stage 2 (HP = 2): Unmistakable crisp dark diagonal fracture fissures + chalky lip
    drawCrackPath(
      ctx,
      [
        [13, 6],
        [20, 17],
        [28, 24],
        [33, 33],
        [41, 41],
        [47, 50],
        [53, 59],
      ],
      2.8,
    );
    drawCrackPath(
      ctx,
      [
        [28, 24],
        [20, 32],
        [14, 40],
      ],
      2.0,
    );

    ctx.fillStyle = '#2d353e';
    ctx.beginPath();
    ctx.arc(32, 31, 4.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.lineWidth = 1.1;
    ctx.stroke();
  }

  if (hp === 1) {
    // Stage 3 (HP = 1): Shattered concrete cavity revealing exposed dark steel rebar!
    ctx.fillStyle = '#2a313a';
    ctx.beginPath();
    ctx.moveTo(21, 18);
    ctx.lineTo(40, 16);
    ctx.lineTo(47, 30);
    ctx.lineTo(42, 46);
    ctx.lineTo(23, 45);
    ctx.lineTo(16, 32);
    ctx.closePath();
    ctx.fill();

    // Exposed structural steel rebar bars inside the blasted opening
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(19, 25);
    ctx.lineTo(45, 23);
    ctx.moveTo(21, 37);
    ctx.lineTo(43, 39);
    ctx.moveTo(31, 17);
    ctx.lineTo(30, 46);
    ctx.stroke();

    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(19, 24.2);
    ctx.lineTo(45, 22.2);
    ctx.moveTo(21, 36.2);
    ctx.lineTo(43, 38.2);
    ctx.stroke();

    // Branching spiderweb cracks
    drawCrackPath(
      ctx,
      [
        [52, 8],
        [44, 16],
        [37, 23],
      ],
      2.5,
    );
    drawCrackPath(
      ctx,
      [
        [24, 42],
        [15, 49],
        [7, 57],
      ],
      2.5,
    );
    drawCrackPath(
      ctx,
      [
        [45, 33],
        [55, 37],
        [62, 35],
      ],
      2.1,
    );

    // Chipped corner missing chunk
    ctx.fillStyle = '#333b44';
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

function drawConcreteBlock(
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
  const grad = ctx.createLinearGradient(x, y, x, y + h);
  grad.addColorStop(0, hi);
  grad.addColorStop(0.24, mid);
  grad.addColorStop(0.84, mid);
  grad.addColorStop(1, lo);
  ctx.fillStyle = grad;
  ctx.fillRect(x, y, w, h);

  ctx.fillStyle = 'rgba(255, 255, 255, 0.42)';
  ctx.fillRect(x, y, w, 2);
  ctx.fillRect(x, y, 2, h - 1);

  ctx.fillStyle = 'rgba(54, 64, 76, 0.34)';
  ctx.fillRect(x, y + h - 2, w, 2);
  ctx.fillRect(x + w - 2, y + 1, 2, h - 1);

  for (let k = 0; k < 6; k++) {
    const fx = x + 2 + rand() * Math.max(1, w - 5);
    const fy = y + 2 + rand() * Math.max(1, h - 5);
    ctx.fillStyle =
      rand() > 0.5 ? 'rgba(255,255,255,0.22)' : 'rgba(65, 76, 88, 0.16)';
    ctx.fillRect(fx, fy, 2, 1.5);
  }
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

  // Crisp bright chalk highlight edge
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
  ctx.lineWidth = width + 1.3;
  ctx.beginPath();
  ctx.moveTo(pts[0][0] + 1, pts[0][1] + 0.9);
  for (let i = 1; i < pts.length; i++) {
    ctx.lineTo(pts[i][0] + 1, pts[i][1] + 0.9);
  }
  ctx.stroke();

  // Deep dark fissure
  ctx.strokeStyle = '#1f262e';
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
 * 4. STEEL WALL — Bright brushed silver-aluminum armor plate & dark-steel rivets
 * ============================================================================ */
function bakeSteelTile(variant: number): HTMLCanvasElement {
  const S = TILE_TEX_SIZE;
  const { canvas, ctx } = createOffscreen(S, S);
  const rand = makeRng(4211 + variant * 89);

  // Gleaming brushed silver-aluminum plate
  const base = ctx.createLinearGradient(0, 0, S, S);
  base.addColorStop(0, '#eef3f8');
  base.addColorStop(0.45, '#d1dbe5');
  base.addColorStop(1, '#9fadb9');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, S, S);

  // Sharp sunlit top-left chamfer & crisp steel bottom-right bevel
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(S, 0);
  ctx.lineTo(S - 5, 5);
  ctx.lineTo(5, 5);
  ctx.lineTo(5, S - 5);
  ctx.lineTo(0, S);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#6f7e8d';
  ctx.beginPath();
  ctx.moveTo(S, S);
  ctx.lineTo(0, S);
  ctx.lineTo(5, S - 5);
  ctx.lineTo(S - 5, S - 5);
  ctx.lineTo(S - 5, 5);
  ctx.lineTo(S, 0);
  ctx.closePath();
  ctx.fill();

  // Embossed inner brushed plate
  const inner = ctx.createLinearGradient(10, 10, S - 10, S - 10);
  inner.addColorStop(0, '#e3ebf2');
  inner.addColorStop(0.5, '#cbd6e0');
  inner.addColorStop(1, '#aebbc8');
  ctx.fillStyle = inner;
  ctx.fillRect(10, 10, S - 20, S - 20);

  ctx.strokeStyle = '#7c8b99';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(10.5, 10.5, S - 21, S - 21);

  // Diagonal crisp white specular reflection
  ctx.save();
  ctx.beginPath();
  ctx.rect(11, 11, S - 22, S - 22);
  ctx.clip();

  const sheen = ctx.createLinearGradient(10, 10, 48, 48);
  sheen.addColorStop(0, 'rgba(255, 255, 255, 0.72)');
  sheen.addColorStop(0.32, 'rgba(255, 255, 255, 0.12)');
  sheen.addColorStop(0.5, 'rgba(255, 255, 255, 0.55)');
  sheen.addColorStop(0.68, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = sheen;
  ctx.fillRect(11, 11, S - 22, S - 22);

  // Clean subtle industrial tread cross-hatch
  ctx.strokeStyle = 'rgba(72, 86, 100, 0.16)';
  ctx.lineWidth = 1;
  for (let d = -S; d < S * 2; d += 9) {
    ctx.beginPath();
    ctx.moveTo(d, 11);
    ctx.lineTo(d + 22, 33);
    ctx.moveTo(d, 33);
    ctx.lineTo(d + 22, 55);
    ctx.stroke();
  }

  for (let i = 0; i < 18; i++) {
    ctx.fillStyle =
      rand() > 0.5 ? 'rgba(255,255,255,0.22)' : 'rgba(84,98,112,0.1)';
    ctx.fillRect(12 + rand() * 34, 12 + rand() * 38, 6 + rand() * 10, 1);
  }
  ctx.restore();

  // Neat dark-steel countersunk rivets at 4 corners
  const rivets: Array<[number, number]> = [
    [11, 11],
    [S - 11, 11],
    [11, S - 11],
    [S - 11, S - 11],
  ];
  for (const [rx, ry] of rivets) {
    ctx.fillStyle = '#3f4c58';
    ctx.beginPath();
    ctx.arc(rx, ry, 3.6, 0, Math.PI * 2);
    ctx.fill();

    const rGrad = ctx.createRadialGradient(rx - 1, ry - 1, 0.4, rx, ry, 2.8);
    rGrad.addColorStop(0, '#ffffff');
    rGrad.addColorStop(0.55, '#a8b6c4');
    rGrad.addColorStop(1, '#4f5d6b');
    ctx.fillStyle = rGrad;
    ctx.beginPath();
    ctx.arc(rx, ry, 2.6, 0, Math.PI * 2);
    ctx.fill();
  }

  // Crisp subtle outer seam so steel plates read cleanly on snow too
  ctx.strokeStyle = 'rgba(71, 85, 100, 0.5)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(0.75, 0.75, S - 1.5, S - 1.5);

  return canvas;
}

/* ============================================================================
 * 5. ENERGY WALL — Clean silver-titanium emitter + luminous sky-blue plasma
 * ============================================================================ */
function bakeEnergyHousingTile(): HTMLCanvasElement {
  const S = TILE_TEX_SIZE;
  const { canvas, ctx } = createOffscreen(S, S);

  // Clean sunlit silver-titanium emitter housing
  const bg = ctx.createLinearGradient(0, 0, S, S);
  bg.addColorStop(0, '#e3edf7');
  bg.addColorStop(0.5, '#bfd1e2');
  bg.addColorStop(1, '#8ea4ba');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, S, S);

  // Bright metallic outer rim
  ctx.strokeStyle = '#5c748c';
  ctx.lineWidth = 2.4;
  ctx.strokeRect(1.2, 1.2, S - 2.4, S - 2.4);

  // Cool crystal sky-blue emitter well
  const well = ctx.createLinearGradient(8, 8, S - 8, S - 8);
  well.addColorStop(0, '#0284c7');
  well.addColorStop(0.5, '#0ea5e9');
  well.addColorStop(1, '#0369a1');
  ctx.fillStyle = well;
  ctx.fillRect(8, 8, S - 16, S - 16);

  // Sculpted silver-titanium corner emitter clamps
  const clamps: Array<[number, number]> = [
    [0, 0],
    [S - 15, 0],
    [0, S - 15],
    [S - 15, S - 15],
  ];
  for (const [cx, cy] of clamps) {
    const cg = ctx.createLinearGradient(cx, cy, cx + 15, cy + 15);
    cg.addColorStop(0, '#ffffff');
    cg.addColorStop(0.5, '#cddbe8');
    cg.addColorStop(1, '#7a90a6');
    ctx.fillStyle = cg;
    ctx.fillRect(cx, cy, 15, 15);
    ctx.strokeStyle = '#5c748c';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(cx + 0.6, cy + 0.6, 13.8, 13.8);

    // Glowing aqua node in each corner clamp
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(cx + 5, cy + 5, 5, 5);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(cx + 6.2, cy + 6.2, 2.6, 2.6);
  }

  return canvas;
}

/** Draws sunlit silver-titanium Energy Wall + animated luminous sky-blue crystal barrier. */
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

  // Bright aqua-white crystal glow
  const glow = ctx.createRadialGradient(cx, cy, size * 0.04, cx, cy, size * 0.44);
  glow.addColorStop(0, `rgba(255, 255, 255, ${(0.78 + pulse * 0.22).toFixed(2)})`);
  glow.addColorStop(0.45, `rgba(125, 211, 252, ${(0.62 + pulse * 0.28).toFixed(2)})`);
  glow.addColorStop(1, 'rgba(56, 189, 248, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(x + size * 0.12, y + size * 0.12, size * 0.76, size * 0.76);

  // Twin luminous sky-blue/white plasma barrier bars
  ctx.fillStyle = `rgba(186, 238, 255, ${(0.82 + pulse * 0.18).toFixed(2)})`;
  ctx.fillRect(x + size * 0.16, y + size * 0.34, size * 0.68, size * 0.11);
  ctx.fillRect(x + size * 0.16, y + size * 0.55, size * 0.68, size * 0.11);

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(x + size * 0.2, y + size * 0.37, size * 0.6, size * 0.045);
  ctx.fillRect(x + size * 0.2, y + size * 0.58, size * 0.6, size * 0.045);

  // Traveling sparkling photon bead
  const travel = ((timeSec * 1.4 + col * 0.23 + row * 0.17) % 1 + 1) % 1;
  const nx = x + size * (0.2 + travel * 0.6);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(nx, cy, size * 0.09, 0, Math.PI * 2);
  ctx.fill();
}

/* ============================================================================
 * 6. DENSE FOREST — Lush sunlit emerald & spring-green organic overhead canopies
 * ============================================================================ */
function bakeForestGroundShadow(variant: number): HTMLCanvasElement {
  const S = FOREST_TEX_SIZE;
  const { canvas, ctx } = createOffscreen(S, S);
  const rand = makeRng(5111 + variant * 131);

  // Soft airy cool-tinted daylight canopy shadow onto sunny meadow
  for (let i = 0; i < 4; i++) {
    const cx = S * 0.5 + (rand() - 0.5) * 34 + 5;
    const cy = S * 0.5 + (rand() - 0.5) * 34 + 6;
    const r = 18 + rand() * 12;
    const g = ctx.createRadialGradient(cx, cy, 2, cx, cy, r);
    g.addColorStop(0, 'rgba(26, 54, 34, 0.3)');
    g.addColorStop(0.7, 'rgba(26, 54, 34, 0.14)');
    g.addColorStop(1, 'rgba(26, 54, 34, 0)');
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
  const rand = makeRng(5521 + variant * 211);

  const trees: Array<{ x: number; y: number; r: number; pine: boolean }> = [
    { x: 34 + (rand() - 0.5) * 10, y: 34 + (rand() - 0.5) * 10, r: 22 + rand() * 5, pine: rand() > 0.45 },
    { x: 62 + (rand() - 0.5) * 10, y: 36 + (rand() - 0.5) * 10, r: 20 + rand() * 5, pine: rand() > 0.45 },
    { x: 36 + (rand() - 0.5) * 10, y: 62 + (rand() - 0.5) * 10, r: 21 + rand() * 5, pine: rand() > 0.45 },
    { x: 60 + (rand() - 0.5) * 10, y: 60 + (rand() - 0.5) * 10, r: 22 + rand() * 5, pine: rand() > 0.45 },
    { x: 48 + (rand() - 0.5) * 8, y: 48 + (rand() - 0.5) * 8, r: 23 + rand() * 4, pine: rand() > 0.5 },
  ];

  // Rich shaded emerald under-canopy volume
  for (const t of trees) {
    drawOrganicFoliageBlob(ctx, t.x + 2, t.y + 3, t.r, t.pine ? 9 : 7, '#1d5e31', rand);
  }

  // Vibrant sunlit emerald base foliage
  for (const t of trees) {
    const shade = t.pine ? '#2c8244' : '#33934b';
    drawOrganicFoliageBlob(ctx, t.x, t.y, t.r * 0.92, t.pine ? 9 : 7, shade, rand);
  }

  // Fresh spring-green mid crowns (shifted NW toward sun)
  for (const t of trees) {
    const mid = t.pine ? '#42a354' : '#4db45b';
    drawOrganicFoliageBlob(ctx, t.x - 1.5, t.y - 1.8, t.r * 0.72, t.pine ? 8 : 6, mid, rand);

    // Bright sunlit lime-emerald crown tips
    const hi = t.pine ? '#68c764' : '#78d46c';
    drawOrganicFoliageBlob(ctx, t.x - 3.2, t.y - 3.5, t.r * 0.44, 6, hi, rand);

    // Crisp sun-sparkled leaf clusters
    ctx.fillStyle = 'rgba(196, 242, 146, 0.65)';
    for (let k = 0; k < 5; k++) {
      const a = -Math.PI * 0.95 + rand() * Math.PI * 0.8;
      const dist = rand() * t.r * 0.44;
      ctx.beginPath();
      ctx.arc(
        t.x - 2.2 + Math.cos(a) * dist,
        t.y - 2.2 + Math.sin(a) * dist,
        1.5 + rand() * 1.6,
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
 * 7. SCORCHED FOREST (M2-ready) — Warm ash-tan ground + charred brown-gray twigs
 * ============================================================================ */
function bakeScorchedForestTile(variant: number): HTMLCanvasElement {
  const S = TILE_TEX_SIZE;
  const { canvas, ctx } = createOffscreen(S, S);
  const rand = makeRng(6113 + variant * 173);

  // Warm daylight ash-tan scorched earth blend (cleanly readable without looking gloomy)
  const soot = ctx.createRadialGradient(S * 0.5, S * 0.5, 4, S * 0.5, S * 0.5, S * 0.52);
  soot.addColorStop(0, 'rgba(118, 106, 94, 0.76)');
  soot.addColorStop(0.66, 'rgba(146, 134, 118, 0.48)');
  soot.addColorStop(1, 'rgba(160, 148, 130, 0)');
  ctx.fillStyle = soot;
  ctx.fillRect(0, 0, S, S);

  // Pale ash dust flecks
  for (let i = 0; i < 20; i++) {
    ctx.fillStyle = `rgba(218, 212, 202, ${(0.28 + rand() * 0.24).toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(8 + rand() * (S - 16), 8 + rand() * (S - 16), 1 + rand() * 1.8, 0, Math.PI * 2);
    ctx.fill();
  }

  // Thin crisp charred brown-gray dead stumps & branches (completely transparent)
  const stumps: Array<[number, number]> = [
    [18 + rand() * 10, 20 + rand() * 10],
    [40 + rand() * 10, 38 + rand() * 10],
  ];

  for (const [sx, sy] of stumps) {
    ctx.fillStyle = 'rgba(42, 38, 34, 0.24)';
    ctx.beginPath();
    ctx.ellipse(sx + 2.5, sy + 2.5, 4.8, 2.8, 0.3, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#574c44';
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

    ctx.fillStyle = '#433a34';
    ctx.beginPath();
    ctx.arc(sx, sy, 3.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#8a7d72';
    ctx.beginPath();
    ctx.arc(sx - 0.6, sy - 0.6, 1.5, 0, Math.PI * 2);
    ctx.fill();
  }

  return canvas;
}

/* ============================================================================
 * 8. RIVER — Sparkling bright azure water + warm sandy shorelines & turquoise rims
 * ============================================================================ */
function bakeRiverBaseTile(variant: number): HTMLCanvasElement {
  const S = TILE_TEX_SIZE;
  const { canvas, ctx } = createOffscreen(S, S);
  const rand = makeRng(7211 + variant * 113);

  // Sparkling bright sunlit cerulean/azure river water
  const grad = ctx.createLinearGradient(0, 0, 0, S);
  grad.addColorStop(0, '#30a4dc');
  grad.addColorStop(0.5, '#42b5ea');
  grad.addColorStop(1, '#2b9ad2');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, S, S);

  // Soft sunlit underwater caustic currents
  for (let i = 0; i < 6; i++) {
    const cx = rand() * S;
    const cy = rand() * S;
    const rx = 14 + rand() * 14;
    const ry = 6 + rand() * 8;
    ctx.fillStyle =
      rand() > 0.45 ? 'rgba(130, 224, 255, 0.24)' : 'rgba(20, 118, 174, 0.16)';
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  return canvas;
}

/** Draws sparkling daylight River with warm sandy shorelines, turquoise shallows & white glints. */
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

  const flow = ((timeSec * 8.5 + col * 5 + row * 7) % size + size) % size;
  const wLen = size * 0.48;

  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, size, size);
  ctx.clip();

  // Bright sunlit white-aqua wave ripples
  ctx.strokeStyle = 'rgba(235, 250, 255, 0.52)';
  ctx.lineWidth = Math.max(1, size * 0.068);
  ctx.lineCap = 'round';

  const drawWaveLine = (wx: number, wy: number, len: number) => {
    ctx.beginPath();
    ctx.moveTo(x + wx, y + wy);
    ctx.quadraticCurveTo(x + wx + len * 0.5, y + wy - size * 0.055, x + wx + len, y + wy);
    ctx.stroke();
  };

  drawWaveLine(flow - size * 0.3, size * 0.28, wLen);
  drawWaveLine(flow - size * 0.3 - size, size * 0.28, wLen);
  drawWaveLine(((flow + size * 0.5) % size) - size * 0.2, size * 0.72, wLen * 0.9);
  drawWaveLine(((flow + size * 0.5) % size) - size * 1.2, size * 0.72, wLen * 0.9);

  // Sparkling sunlight glints on the water surface
  const glint = Math.sin(timeSec * 3.1 + col * 1.8 + row * 2.4);
  if (glint > 0.68) {
    const gx = x + size * (0.22 + hash2D(col, row, 41) * 0.56);
    const gy = y + size * (0.22 + hash2D(col, row, 42) * 0.56);
    ctx.fillStyle = `rgba(255, 255, 255, ${((glint - 0.68) * 2.8).toFixed(2)})`;
    ctx.fillRect(gx - size * 0.1, gy, size * 0.2, Math.max(1, size * 0.055));
  }

  // Warm sandy shorelines & luminous shallow turquoise rims
  const shallow = size * 0.3;

  if (!neighbors.top) {
    const g = ctx.createLinearGradient(x, y, x, y + shallow);
    g.addColorStop(0, '#dfd2a9');
    g.addColorStop(0.28, '#c9ba8e');
    g.addColorStop(0.55, 'rgba(118, 224, 236, 0.58)');
    g.addColorStop(1, 'rgba(66, 181, 234, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(x, y, size, shallow);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.42)';
    ctx.fillRect(x, y + shallow * 0.34, size, Math.max(0.8, size * 0.04));
  }
  if (!neighbors.left) {
    const g = ctx.createLinearGradient(x, y, x + shallow, y);
    g.addColorStop(0, '#dfd2a9');
    g.addColorStop(0.28, '#c9ba8e');
    g.addColorStop(0.55, 'rgba(118, 224, 236, 0.58)');
    g.addColorStop(1, 'rgba(66, 181, 234, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(x, y, shallow, size);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.42)';
    ctx.fillRect(x + shallow * 0.34, y, Math.max(0.8, size * 0.04), size);
  }
  if (!neighbors.bottom) {
    const g = ctx.createLinearGradient(x, y + size, x, y + size - shallow);
    g.addColorStop(0, '#e8dcb6');
    g.addColorStop(0.28, '#d4c69c');
    g.addColorStop(0.58, 'rgba(118, 224, 236, 0.52)');
    g.addColorStop(1, 'rgba(66, 181, 234, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(x, y + size - shallow, size, shallow);
  }
  if (!neighbors.right) {
    const g = ctx.createLinearGradient(x + size, y, x + size - shallow, y);
    g.addColorStop(0, '#e8dcb6');
    g.addColorStop(0.28, '#d4c69c');
    g.addColorStop(0.58, 'rgba(118, 224, 236, 0.52)');
    g.addColorStop(1, 'rgba(66, 181, 234, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(x + size - shallow, y, shallow, size);
  }

  ctx.restore();
}

/* ============================================================================
 * 9. SNOW — Crisp bright sunlit snow with soft sky-blue sculpted drift shadows
 * ============================================================================ */
function bakeSnowTile(variant: number): HTMLCanvasElement {
  const S = TILE_TEX_SIZE;
  const { canvas, ctx } = createOffscreen(S, S);
  const rand = makeRng(8317 + variant * 149);

  // Pure bright sunlit snow base
  const grad = ctx.createLinearGradient(0, 0, S, S);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(0.5, '#f2f8fc');
  grad.addColorStop(1, '#e6f1fa');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, S, S);

  // Soft sky-blue sculpted snowdrift hollows
  for (let i = 0; i < 4; i++) {
    const cx = rand() * S;
    const cy = rand() * S;
    const rx = 14 + rand() * 16;
    const ry = 6 + rand() * 7;
    const g = ctx.createRadialGradient(cx, cy, 1, cx, cy, rx);
    g.addColorStop(0, 'rgba(182, 212, 238, 0.45)');
    g.addColorStop(1, 'rgba(230, 241, 250, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, -0.25, 0, Math.PI * 2);
    ctx.fill();
  }

  // Sculpted pure-white sunlit drift ridges with soft sky-blue underside
  ctx.lineCap = 'round';
  for (let i = 0; i < 2; i++) {
    const sy = 15 + i * 30 + (rand() - 0.5) * 8;
    ctx.strokeStyle = 'rgba(176, 208, 234, 0.5)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(6, sy + 2.5);
    ctx.bezierCurveTo(22, sy - 3.5, 42, sy + 7.5, S - 4, sy + 0.5);
    ctx.stroke();

    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(4, sy);
    ctx.bezierCurveTo(22, sy - 6, 42, sy + 5, S - 4, sy - 2);
    ctx.stroke();
  }

  // Subtle crystalline powder flecks
  for (let i = 0; i < 26; i++) {
    ctx.fillStyle =
      rand() > 0.3 ? 'rgba(255, 255, 255, 0.9)' : 'rgba(168, 202, 232, 0.36)';
    ctx.fillRect(rand() * S, rand() * S, 1.5, 1.5);
  }

  return canvas;
}

/** Draws bright sunlit Snow tile + subtle sparkling frost crystal twinkle. */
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
  if (sparkle > 0.78) {
    const sx = x + size * (0.2 + hash2D(col, row, 55) * 0.6);
    const sy = y + size * (0.2 + hash2D(col, row, 56) * 0.6);
    const a = ((sparkle - 0.78) * 4.2).toFixed(2);
    ctx.fillStyle = `rgba(125, 200, 255, ${a})`;
    ctx.fillRect(sx - size * 0.07, sy, size * 0.14, Math.max(1, size * 0.04));
    ctx.fillRect(sx, sy - size * 0.07, Math.max(1, size * 0.04), size * 0.14);
  }
}

/* ============================================================================
 * 10. BASE EAGLE HQ (128x128) — Gleaming gold Eagle on ivory-stone & silver pad
 * ============================================================================ */
function bakeEagleBase(alive: boolean): HTMLCanvasElement {
  const S = BASE_TEX_SIZE;
  const { canvas, ctx } = createOffscreen(S, S);
  const cx = S * 0.5;
  const cy = S * 0.5;

  if (!alive) {
    // Daylight cracked concrete rubble crater & warm scorch
    const pad = ctx.createRadialGradient(cx, cy, 8, cx, cy, S * 0.5);
    pad.addColorStop(0, '#443d38');
    pad.addColorStop(0.55, '#6e655e');
    pad.addColorStop(0.84, '#a6a096');
    pad.addColorStop(1, '#8c887d');
    ctx.fillStyle = pad;
    ctx.fillRect(4, 4, S - 8, S - 8);

    ctx.strokeStyle = '#756f68';
    ctx.lineWidth = 4;
    traceOctagon(ctx, cx, cy, 56);
    ctx.stroke();

    // Shattered light-stone rubble slabs
    const slabs: Array<[number, number, number, number, number, string]> = [
      [24, 28, 22, 14, 0.25, '#c2bdb4'],
      [82, 24, 24, 16, -0.3, '#aba69e'],
      [22, 86, 26, 16, -0.2, '#b8b2a8'],
      [80, 82, 24, 18, 0.35, '#9e9990'],
      [48, 56, 20, 14, 0.12, '#7d7770'],
    ];
    for (const [rx, ry, rw, rh, rot, col] of slabs) {
      ctx.save();
      ctx.translate(rx, ry);
      ctx.rotate(rot);
      ctx.fillStyle = col;
      ctx.fillRect(-rw * 0.5, -rh * 0.5, rw, rh);
      ctx.strokeStyle = '#4f4a45';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(-rw * 0.5, -rh * 0.5, rw, rh);
      ctx.restore();
    }

    // Broken gleaming gold wing fragments
    ctx.save();
    ctx.translate(42, 58);
    ctx.rotate(-0.45);
    ctx.fillStyle = '#b57e1c';
    ctx.fillRect(-14, -5, 28, 10);
    ctx.fillStyle = '#f2c444';
    ctx.fillRect(-12, -4, 18, 4);
    ctx.restore();

    ctx.save();
    ctx.translate(84, 68);
    ctx.rotate(0.55);
    ctx.fillStyle = '#a36e16';
    ctx.fillRect(-13, -4, 26, 9);
    ctx.fillStyle = '#e6b83e';
    ctx.fillRect(-10, -3, 14, 3);
    ctx.restore();

    return canvas;
  }

  // Clean sunlit ivory-stone & silver baseplate
  const baseGrad = ctx.createLinearGradient(0, 0, S, S);
  baseGrad.addColorStop(0, '#f3f6f8');
  baseGrad.addColorStop(0.5, '#d5dee6');
  baseGrad.addColorStop(1, '#9caab8');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(2, 2, S - 4, S - 4);
  ctx.strokeStyle = '#627282';
  ctx.lineWidth = 2;
  ctx.strokeRect(2, 2, S - 4, S - 4);

  // Brass corner mounting clamps
  for (const [hx, hy] of [
    [7, 7],
    [S - 17, 7],
    [7, S - 17],
    [S - 17, S - 17],
  ]) {
    ctx.fillStyle = '#d99b26';
    ctx.fillRect(hx, hy, 10, 10);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(hx + 2.5, hy + 2.5, 5, 5);
  }

  // Raised brushed-silver & ivory octagonal command pedestal
  const octGrad = ctx.createLinearGradient(12, 12, S - 12, S - 12);
  octGrad.addColorStop(0, '#ffffff');
  octGrad.addColorStop(0.5, '#d9e2ea');
  octGrad.addColorStop(1, '#8c9cab');
  ctx.fillStyle = octGrad;
  traceOctagon(ctx, cx, cy, 56);
  ctx.fill();
  ctx.strokeStyle = '#5c6b7a';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Rich royal-crimson heraldic inner crest shield (gives high contrast to gold eagle)
  const crestGrad = ctx.createRadialGradient(cx - 10, cy - 12, 6, cx, cy, 48);
  crestGrad.addColorStop(0, '#d63040');
  crestGrad.addColorStop(0.65, '#a81d2c');
  crestGrad.addColorStop(1, '#75121d');
  ctx.fillStyle = crestGrad;
  traceOctagon(ctx, cx, cy, 46);
  ctx.fill();

  // Sunlit gold inner ring trim
  ctx.strokeStyle = '#f5ca4c';
  ctx.lineWidth = 2.6;
  traceOctagon(ctx, cx, cy, 44);
  ctx.stroke();

  // Eagle drop shadow on crest
  ctx.save();
  ctx.translate(2.5, 3.2);
  traceEagleSilhouette(ctx, cx, cy);
  ctx.fillStyle = 'rgba(65, 10, 16, 0.45)';
  ctx.fill();
  ctx.restore();

  // Gleaming sunlit gold & brass sculpted Eagle emblem
  const goldGrad = ctx.createLinearGradient(cx, cy - 34, cx, cy + 34);
  goldGrad.addColorStop(0, '#fff9cc');
  goldGrad.addColorStop(0.28, '#fad152');
  goldGrad.addColorStop(0.64, '#d9991e');
  goldGrad.addColorStop(1, '#a1680c');
  traceEagleSilhouette(ctx, cx, cy);
  ctx.fillStyle = goldGrad;
  ctx.fill();
  ctx.strokeStyle = '#6e4306';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Crisp sunlit wing feather highlights
  ctx.strokeStyle = 'rgba(255, 250, 212, 0.78)';
  ctx.lineWidth = 2.1;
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

  // Gleaming chest diamond crest
  ctx.fillStyle = '#fff9cc';
  ctx.beginPath();
  ctx.moveTo(cx, cy - 8);
  ctx.lineTo(cx + 8, cy + 2);
  ctx.lineTo(cx, cy + 14);
  ctx.lineTo(cx - 8, cy + 2);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#8a550b';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // Sharp eagle eyes
  ctx.fillStyle = '#472204';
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

/** Draws sunlit Eagle HQ + bright emerald status beacon (alive) or smoldering embers (dead). */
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
    const pulse = 0.6 + 0.4 * Math.sin(timeSec * (underAttack ? 16 : 3.2));
    const bx = x + size * 0.5;
    const by = y + size * 0.9;
    const br = size * 0.068;

    const beaconGrad = ctx.createRadialGradient(bx, by, 0.5, bx, by, br * 2.5);
    if (underAttack) {
      beaconGrad.addColorStop(0, `rgba(239, 68, 68, ${(0.95 * pulse).toFixed(2)})`);
      beaconGrad.addColorStop(1, 'rgba(239, 68, 68, 0)');
    } else {
      beaconGrad.addColorStop(0, `rgba(16, 185, 129, ${(0.9 * pulse).toFixed(2)})`);
      beaconGrad.addColorStop(1, 'rgba(16, 185, 129, 0)');
    }
    ctx.fillStyle = beaconGrad;
    ctx.beginPath();
    ctx.arc(bx, by, br * 2.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = underAttack ? '#fca5a5' : '#a7f3d0';
    ctx.beginPath();
    ctx.arc(bx, by, br * 0.72, 0, Math.PI * 2);
    ctx.fill();

    if (underAttack && Math.sin(timeSec * 16) > 0) {
      ctx.strokeStyle = 'rgba(220, 38, 38, 0.85)';
      ctx.lineWidth = Math.max(1.5, size * 0.055);
      ctx.strokeRect(x + 1, y + 1, size - 2, size - 2);
    }
  } else {
    const glow = 0.45 + 0.55 * Math.sin(timeSec * 4.2);
    const ex = x + size * 0.48;
    const ey = y + size * 0.52;
    const g = ctx.createRadialGradient(ex, ey, 1, ex, ey, size * 0.24);
    g.addColorStop(0, `rgba(249, 115, 22, ${(0.42 * glow).toFixed(2)})`);
    g.addColorStop(1, 'rgba(220, 38, 38, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(ex, ey, size * 0.24, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** Optional M2-ready realistic flickering fire overlay for burning cells. */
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
  const flicker = 0.82 + 0.18 * Math.sin(t);

  const glow = ctx.createRadialGradient(cx, cy, size * 0.05, cx, cy, size * 0.6 * flicker);
  glow.addColorStop(0, 'rgba(255, 248, 196, 0.95)');
  glow.addColorStop(0.38, 'rgba(249, 115, 22, 0.82)');
  glow.addColorStop(0.72, 'rgba(220, 38, 38, 0.52)');
  glow.addColorStop(1, 'rgba(220, 38, 38, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.6 * flicker, 0, Math.PI * 2);
  ctx.fill();
}
