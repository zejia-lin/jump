/**
 * Procedural pixel/geometric Canvas 2D sprite renderer for all 7 Tank 2004 terrains,
 * scorched forest (M2-ready), and the Eagle Headquarters base.
 * Zero external image assets; draws with crisp integer-aligned pixel blocks.
 */

export interface TileSpriteOptions {
  col: number;
  row: number;
  timeSec: number;
  hp?: number;
  maxHp?: number;
}

/** Deterministic fast hash in [0, 1) for organic per-tile variation. */
function hash2D(col: number, row: number, salt = 0): number {
  let n = Math.imul(col + 37, 374761393) + Math.imul(row + 17, 668265263) + Math.imul(salt + 1, 1442695041);
  n = (n ^ (n >>> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

/** Helper to draw a pixel-grid rectangle scaled from a 16x16 logical grid to `size`. */
function pxRect(
  ctx: CanvasRenderingContext2D,
  ox: number,
  oy: number,
  size: number,
  gx: number,
  gy: number,
  gw: number,
  gh: number,
  grid = 16,
): void {
  const s = size / grid;
  ctx.fillRect(
    Math.round(ox + gx * s),
    Math.round(oy + gy * s),
    Math.max(1, Math.round(gw * s)),
    Math.max(1, Math.round(gh * s)),
  );
}

/** Battlefield bare ground (subtle dark tactical surface with faint seam). */
export function drawGroundTile(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  col: number,
  row: number,
): void {
  const alt = (col + row) & 1;
  ctx.fillStyle = alt ? '#13171e' : '#151a22';
  ctx.fillRect(x, y, size, size);

  // Faint full-tile (32px) tactical grid hairline every 2 sub-tiles
  ctx.fillStyle = 'rgba(255, 255, 255, 0.025)';
  if ((col & 1) === 0) {
    ctx.fillRect(x, y, 1, size);
  }
  if ((row & 1) === 0) {
    ctx.fillRect(x, y, size, 1);
  }

  // Subtle surface speckle
  const h = hash2D(col, row, 1);
  if (h > 0.72) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.035)';
    const sx = Math.floor(hash2D(col, row, 2) * 12) + 2;
    const sy = Math.floor(hash2D(col, row, 3) * 12) + 2;
    pxRect(ctx, x, y, size, sx, sy, 2, 1);
  }
}

/** Terrain 1: Normal Brick (1 HP, half-tile 16x16, classic warm terracotta mortar). */
export function drawNormalBrick(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  col: number,
  row: number,
): void {
  // Mortar bed
  ctx.fillStyle = '#6f655c';
  ctx.fillRect(x, y, size, size);

  // Subtle mortar highlight
  ctx.fillStyle = '#8b8075';
  pxRect(ctx, x, y, size, 0, 7, 16, 1);
  pxRect(ctx, x, y, size, 0, 15, 16, 1);

  const stagger = (row & 1) === 1;

  // Row 0 bricks (y: 0..6)
  const r0Splits = stagger ? [0, 4, 12, 16] : [0, 8, 16];
  drawBrickRow(ctx, x, y, size, 0, 7, r0Splits, '#b94824', '#d86239', '#7d2a12', col, row, 0);

  // Row 1 bricks (y: 8..14)
  const r1Splits = stagger ? [0, 8, 16] : [0, 4, 12, 16];
  drawBrickRow(ctx, x, y, size, 8, 7, r1Splits, '#ae3f1e', '#ce5730', '#73240e', col, row, 1);
}

function drawBrickRow(
  ctx: CanvasRenderingContext2D,
  ox: number,
  oy: number,
  size: number,
  gy: number,
  gh: number,
  splits: number[],
  base: string,
  highlight: string,
  shadow: string,
  col: number,
  row: number,
  band: number,
): void {
  for (let i = 0; i < splits.length - 1; i++) {
    const x0 = splits[i];
    const x1 = splits[i + 1];
    const bx = x0 === 0 ? 0 : x0 + 1;
    const bw = x1 - bx - (x1 === 16 ? 1 : 0);
    if (bw <= 0) continue;

    // Slight natural brick tone variation
    const tone = hash2D(col * 3 + i, row * 2 + band, 11);
    ctx.fillStyle = tone > 0.65 ? highlight : base;
    pxRect(ctx, ox, oy, size, bx, gy, bw, gh);

    // Top-left bevel highlight
    ctx.fillStyle = highlight;
    pxRect(ctx, ox, oy, size, bx, gy, bw, 1);
    pxRect(ctx, ox, oy, size, bx, gy, 1, gh - 1);

    // Bottom-right bevel shadow
    ctx.fillStyle = shadow;
    pxRect(ctx, ox, oy, size, bx, gy + gh - 1, bw, 1);
    pxRect(ctx, ox, oy, size, bx + bw - 1, gy + 1, 1, gh - 1);
  }
}

/**
 * Terrain 2: Reinforced Brick (3 HP, half-tile 16x16).
 * Darker armored masonry with metallic corner reinforcements and
 * 3 unmistakable damage crack stages (hp = 3 intact, hp = 2 cracked, hp = 1 fractured).
 */
export function drawReinforcedBrick(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  col: number,
  row: number,
  hp = 3,
): void {
  const clampedHp = Math.max(1, Math.min(3, Math.round(hp)));

  // Dark reinforced mortar
  ctx.fillStyle = '#332a2c';
  ctx.fillRect(x, y, size, size);

  // Heavy dark crimson-umber masonry blocks
  const stagger = (row & 1) === 1;
  const r0Splits = stagger ? [0, 5, 13, 16] : [0, 8, 16];
  const r1Splits = stagger ? [0, 8, 16] : [0, 5, 13, 16];

  const base = clampedHp === 1 ? '#5e2d29' : '#6c342e';
  const hi = clampedHp === 1 ? '#7c3f39' : '#8a483f';
  const lo = '#3f1a18';

  drawBrickRow(ctx, x, y, size, 0, 7, r0Splits, base, hi, lo, col, row, 2);
  drawBrickRow(ctx, x, y, size, 8, 7, r1Splits, base, hi, lo, col, row, 3);

  // Armored iron frame / corner studs to distinguish immediately from Normal Brick
  ctx.fillStyle = '#525b68';
  pxRect(ctx, x, y, size, 0, 0, 3, 2);
  pxRect(ctx, x, y, size, 13, 0, 3, 2);
  pxRect(ctx, x, y, size, 0, 14, 3, 2);
  pxRect(ctx, x, y, size, 13, 14, 3, 2);

  ctx.fillStyle = '#9aa5b4';
  pxRect(ctx, x, y, size, 1, 0, 1, 1);
  pxRect(ctx, x, y, size, 14, 0, 1, 1);
  pxRect(ctx, x, y, size, 1, 14, 1, 1);
  pxRect(ctx, x, y, size, 14, 14, 1, 1);

  // Subtle metallic horizontal reinforcement band
  ctx.fillStyle = 'rgba(148, 163, 184, 0.28)';
  pxRect(ctx, x, y, size, 0, 7, 16, 1);

  if (clampedHp <= 2) {
    // Stage 2 (HP = 2): Distinct jagged diagonal fracture crack + chipped edge
    ctx.fillStyle = '#140c0d';
    const crackA: Array<[number, number, number, number]> = [
      [3, 1, 1, 2],
      [4, 3, 2, 1],
      [6, 4, 1, 2],
      [7, 6, 2, 1],
      [8, 7, 1, 2],
      [9, 9, 2, 1],
      [11, 10, 1, 2],
      [12, 12, 2, 1],
    ];
    for (const [gx, gy, gw, gh] of crackA) {
      pxRect(ctx, x, y, size, gx, gy, gw, gh);
    }

    // Light fracture rim for crisp readability at a distance
    ctx.fillStyle = '#c49686';
    pxRect(ctx, x, y, size, 4, 2, 1, 1);
    pxRect(ctx, x, y, size, 7, 5, 1, 1);
    pxRect(ctx, x, y, size, 10, 8, 1, 1);
    pxRect(ctx, x, y, size, 12, 11, 1, 1);
  }

  if (clampedHp === 1) {
    // Stage 3 (HP = 1): Severe spiderweb cracks, missing corner chunks & exposed inner cavity
    ctx.fillStyle = '#110809';
    const crackB: Array<[number, number, number, number]> = [
      [12, 1, 2, 2],
      [10, 3, 2, 1],
      [9, 4, 1, 2],
      [7, 6, 2, 2],
      [5, 8, 2, 1],
      [4, 9, 1, 2],
      [2, 11, 2, 2],
      [1, 13, 2, 2],
      // Extra central pit & chipped top-left / bottom-right corners
      [6, 7, 3, 2],
      [0, 0, 2, 2],
      [14, 13, 2, 3],
    ];
    for (const [gx, gy, gw, gh] of crackB) {
      pxRect(ctx, x, y, size, gx, gy, gw, gh);
    }

    // Bright exposed rubble highlights so critical HP=1 pops visually
    ctx.fillStyle = '#e2b5a2';
    pxRect(ctx, x, y, size, 11, 2, 1, 1);
    pxRect(ctx, x, y, size, 5, 7, 1, 1);
    pxRect(ctx, x, y, size, 8, 8, 1, 1);
    pxRect(ctx, x, y, size, 3, 10, 1, 1);
    pxRect(ctx, x, y, size, 13, 12, 1, 1);
  }
}

/** Terrain 3: Steel Wall (immune to all primary weapon levels; metallic riveted plate). */
export function drawSteelWall(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
): void {
  // Base steel slab
  ctx.fillStyle = '#7e8b9a';
  ctx.fillRect(x, y, size, size);

  // Outer 3D bevel: top/left specular, bottom/right shadow
  ctx.fillStyle = '#d3dce6';
  pxRect(ctx, x, y, size, 0, 0, 16, 2);
  pxRect(ctx, x, y, size, 0, 0, 2, 16);

  ctx.fillStyle = '#3f4954';
  pxRect(ctx, x, y, size, 0, 14, 16, 2);
  pxRect(ctx, x, y, size, 14, 0, 2, 16);

  // Inner embossed armor plate
  ctx.fillStyle = '#9aa7b6';
  pxRect(ctx, x, y, size, 3, 3, 10, 10);

  // Inner specular diagonal sheen
  ctx.fillStyle = '#e2ebf3';
  pxRect(ctx, x, y, size, 4, 4, 5, 2);
  pxRect(ctx, x, y, size, 4, 6, 3, 2);
  pxRect(ctx, x, y, size, 4, 8, 1, 2);

  // Inner lower shadow
  ctx.fillStyle = '#5c6876';
  pxRect(ctx, x, y, size, 4, 12, 9, 1);
  pxRect(ctx, x, y, size, 12, 4, 1, 9);

  // 4 corner bolts / rivets
  const rivets: Array<[number, number]> = [
    [2, 2],
    [12, 2],
    [2, 12],
    [12, 12],
  ];
  for (const [rx, ry] of rivets) {
    ctx.fillStyle = '#2d353e';
    pxRect(ctx, x, y, size, rx, ry, 2, 2);
    ctx.fillStyle = '#f1f5f9';
    pxRect(ctx, x, y, size, rx, ry, 1, 1);
  }
}

/**
 * Terrain 4: Energy Wall (100% indestructible sci-fi cyan/violet glowing barrier).
 * Animated pulse and flowing energy core make it unmistakable from Steel.
 */
export function drawEnergyWall(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  timeSec: number,
  col: number,
  row: number,
): void {
  const pulse = 0.5 + 0.5 * Math.sin(timeSec * 4.2 + (col + row) * 0.65);

  // Deep obsidian-violet base frame
  ctx.fillStyle = '#130d2b';
  ctx.fillRect(x, y, size, size);

  // Violet emitter frame border
  ctx.fillStyle = '#5b21b6';
  pxRect(ctx, x, y, size, 0, 0, 16, 2);
  pxRect(ctx, x, y, size, 0, 14, 16, 2);
  pxRect(ctx, x, y, size, 0, 0, 2, 16);
  pxRect(ctx, x, y, size, 14, 0, 2, 16);

  // Corner emitters (bright violet-magenta caps)
  ctx.fillStyle = '#a78bfa';
  pxRect(ctx, x, y, size, 0, 0, 3, 3);
  pxRect(ctx, x, y, size, 13, 0, 3, 3);
  pxRect(ctx, x, y, size, 0, 13, 3, 3);
  pxRect(ctx, x, y, size, 13, 13, 3, 3);

  // Glowing cyan energy field core
  ctx.fillStyle = `rgba(6, 182, 212, ${(0.55 + pulse * 0.35).toFixed(2)})`;
  pxRect(ctx, x, y, size, 2, 2, 12, 12);

  // Inner bright cyan energy bars
  ctx.fillStyle = `rgba(34, 211, 238, ${(0.72 + pulse * 0.28).toFixed(2)})`;
  pxRect(ctx, x, y, size, 3, 4, 10, 8);
  pxRect(ctx, x, y, size, 4, 3, 8, 10);

  // Animated traveling scanline across the energy field
  const scanRow = 3 + (Math.floor(timeSec * 10 + col + row) % 10);
  ctx.fillStyle = 'rgba(207, 250, 254, 0.85)';
  pxRect(ctx, x, y, size, 3, scanRow, 10, 1);

  // Center diamond plasma core
  ctx.fillStyle = pulse > 0.45 ? '#ecfeff' : '#a5f3fc';
  pxRect(ctx, x, y, size, 7, 5, 2, 6);
  pxRect(ctx, x, y, size, 5, 7, 6, 2);
  ctx.fillStyle = '#ffffff';
  pxRect(ctx, x, y, size, 7, 7, 2, 2);
}

/**
 * Terrain 5: Dense Forest / Grass (drawn OVER tanks so tanks visibly hide beneath it).
 * Layered emerald leafy clusters with tiny natural edge gaps.
 */
export function drawForestCanopy(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  col: number,
  row: number,
  timeSec: number,
): void {
  // Subtle breeze sway (max 0.5px visual feel via occasional leaf shimmer)
  const h1 = hash2D(col, row, 21);
  const h2 = hash2D(col, row, 22);
  const ox = h1 > 0.5 ? 1 : 0;
  const oy = h2 > 0.5 ? 1 : 0;

  // Deep shadow under-canopy (slightly transparent at very corners for natural tile blend)
  ctx.fillStyle = 'rgba(13, 46, 23, 0.94)';
  pxRect(ctx, x, y, size, 1, 0, 14, 16);
  pxRect(ctx, x, y, size, 0, 1, 16, 14);

  // Mid-tone foliage clusters
  ctx.fillStyle = '#1b5e2b';
  pxRect(ctx, x, y, size, 1, 1, 6, 6);
  pxRect(ctx, x, y, size, 8, 1, 7, 6);
  pxRect(ctx, x, y, size, 1, 8, 7, 7);
  pxRect(ctx, x, y, size, 9, 8, 6, 7);

  // Lush leafy crowns
  ctx.fillStyle = '#2b823c';
  pxRect(ctx, x, y, size, 2 + ox, 1, 5, 4);
  pxRect(ctx, x, y, size, 9, 2 + oy, 5, 4);
  pxRect(ctx, x, y, size, 2, 9 + oy, 5, 5);
  pxRect(ctx, x, y, size, 8 + ox, 9, 5, 4);
  pxRect(ctx, x, y, size, 5, 5, 6, 6);

  // Bright sunlit leaf tops
  const shimmer = Math.sin(timeSec * 1.8 + col * 0.9 + row * 1.1) > 0.65;
  ctx.fillStyle = shimmer ? '#65cc55' : '#4ca948';
  pxRect(ctx, x, y, size, 3 + ox, 2, 3, 2);
  pxRect(ctx, x, y, size, 10, 3 + oy, 3, 2);
  pxRect(ctx, x, y, size, 6, 6, 3, 2);
  pxRect(ctx, x, y, size, 3, 10 + oy, 3, 2);
  pxRect(ctx, x, y, size, 10, 10, 3, 2);

  // Crisp highlight leaf flecks
  ctx.fillStyle = '#8be068';
  pxRect(ctx, x, y, size, 4 + ox, 2, 1, 1);
  pxRect(ctx, x, y, size, 11, 3 + oy, 1, 1);
  pxRect(ctx, x, y, size, 7, 6, 1, 1);
  pxRect(ctx, x, y, size, 4, 10 + oy, 1, 1);
}

/**
 * Scorched Forest (M2-ready): burnt-out forest with sparse dark charred trunks
 * and very low visual occlusion so tanks driving over it remain clearly visible.
 */
export function drawScorchedForest(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  col: number,
  row: number,
): void {
  // Charred soot ground patch
  ctx.fillStyle = '#1b1817';
  ctx.fillRect(x, y, size, size);

  ctx.fillStyle = '#25201e';
  pxRect(ctx, x, y, size, 2, 2, 12, 12);

  const flip = ((col + row) & 1) === 1;

  // Sparse charred stumps & bare burnt twigs
  ctx.fillStyle = '#38302c';
  pxRect(ctx, x, y, size, flip ? 3 : 4, 4, 2, 5);
  pxRect(ctx, x, y, size, flip ? 11 : 10, 8, 2, 5);

  ctx.fillStyle = '#4e443f';
  pxRect(ctx, x, y, size, flip ? 2 : 3, 3, 3, 1);
  pxRect(ctx, x, y, size, flip ? 5 : 6, 5, 2, 1);
  pxRect(ctx, x, y, size, flip ? 10 : 9, 7, 3, 1);
  pxRect(ctx, x, y, size, flip ? 12 : 11, 9, 2, 1);

  // Subtle ash flecks & cool ember residue
  ctx.fillStyle = '#6b625d';
  pxRect(ctx, x, y, size, flip ? 8 : 6, 11, 2, 1);
  pxRect(ctx, x, y, size, flip ? 7 : 12, 3, 1, 1);
}

/**
 * Terrain 6: River (animated rippling blue water).
 * Tanks cannot cross without Amphibious Gear; bullets fly over.
 */
export function drawRiverTile(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  timeSec: number,
  col: number,
  row: number,
): void {
  // Deep cobalt water base
  ctx.fillStyle = '#0e3f73';
  ctx.fillRect(x, y, size, size);

  // Mid cerulean depth bands
  ctx.fillStyle = '#145594';
  pxRect(ctx, x, y, size, 0, 1, 16, 6);
  pxRect(ctx, x, y, size, 0, 9, 16, 6);

  // Smoothly animated horizontal ripple scroll
  const phase = Math.floor(timeSec * 6 + row * 3 + col * 2);
  const w1 = ((phase) % 16 + 16) % 16;
  const w2 = ((phase + 8) % 16 + 16) % 16;

  // Primary ripples
  ctx.fillStyle = '#247bc2';
  drawWrappedWave(ctx, x, y, size, w1, 3, 7, 2);
  drawWrappedWave(ctx, x, y, size, w2, 11, 7, 2);

  // Bright cyan-white wave crests
  ctx.fillStyle = '#7dd3fc';
  drawWrappedWave(ctx, x, y, size, (w1 + 1) % 16, 3, 4, 1);
  drawWrappedWave(ctx, x, y, size, (w2 + 2) % 16, 11, 4, 1);

  // Occasional water glint
  const glint = Math.sin(timeSec * 3.5 + col * 1.7 + row * 2.3);
  if (glint > 0.78) {
    ctx.fillStyle = '#e0f2fe';
    pxRect(ctx, x, y, size, (w1 + 2) % 14, 7, 2, 1);
  }
}

function drawWrappedWave(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  gx: number,
  gy: number,
  gw: number,
  gh: number,
): void {
  if (gx + gw <= 16) {
    pxRect(ctx, x, y, size, gx, gy, gw, gh);
  } else {
    const first = 16 - gx;
    pxRect(ctx, x, y, size, gx, gy, first, gh);
    pxRect(ctx, x, y, size, 0, gy, gw - first, gh);
  }
}

/**
 * Terrain 7: Snow (crisp icy-white textured ground with subtle frost shimmer).
 * Tanks slide with inertia unless equipped with Snow Treads.
 */
export function drawSnowTile(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  timeSec: number,
  col: number,
  row: number,
): void {
  // Crisp glacial-white snow base
  ctx.fillStyle = '#dcebfa';
  ctx.fillRect(x, y, size, size);

  // Pale ice-blue wind-swept snowdrifts
  ctx.fillStyle = '#bfd9f4';
  const shift = ((col + row * 2) & 1) * 3;
  pxRect(ctx, x, y, size, 1 + shift, 3, 7, 2);
  pxRect(ctx, x, y, size, 6 - shift, 10, 8, 2);

  // Deeper ice shadow creases
  ctx.fillStyle = '#9ac0e8';
  pxRect(ctx, x, y, size, 2 + shift, 5, 5, 1);
  pxRect(ctx, x, y, size, 7 - shift, 12, 6, 1);

  // Crisp snow highlights
  ctx.fillStyle = '#f4f9ff';
  pxRect(ctx, x, y, size, 1 + shift, 2, 6, 1);
  pxRect(ctx, x, y, size, 6 - shift, 9, 7, 1);

  // Subtle twinkling frost crystal shimmer
  const sparkle = Math.sin(timeSec * 2.8 + col * 2.1 + row * 1.4);
  if (sparkle > 0.72) {
    const sx = 2 + Math.floor(hash2D(col, row, 31) * 11);
    const sy = 2 + Math.floor(hash2D(col, row, 32) * 11);
    ctx.fillStyle = '#ffffff';
    pxRect(ctx, x, y, size, sx, sy, 2, 1);
    pxRect(ctx, x, y, size, sx, sy - 1, 1, 3);
  }
}

/** Optional M2-ready flickering fire overlay for burning forest/ground tiles. */
export function drawBurningOverlay(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  timeSec: number,
  col: number,
  row: number,
): void {
  const t = timeSec * 12 + col * 1.7 + row * 2.9;
  const hA = 5 + Math.floor((0.5 + 0.5 * Math.sin(t)) * 5);
  const hB = 4 + Math.floor((0.5 + 0.5 * Math.cos(t * 1.3)) * 6);

  ctx.fillStyle = 'rgba(220, 38, 38, 0.72)';
  pxRect(ctx, x, y, size, 1, 16 - hA, 6, hA);
  pxRect(ctx, x, y, size, 8, 16 - hB, 7, hB);

  ctx.fillStyle = 'rgba(249, 115, 22, 0.85)';
  pxRect(ctx, x, y, size, 2, 16 - Math.max(2, hA - 2), 4, Math.max(2, hA - 2));
  pxRect(ctx, x, y, size, 9, 16 - Math.max(2, hB - 2), 5, Math.max(2, hB - 2));

  ctx.fillStyle = 'rgba(254, 240, 138, 0.92)';
  pxRect(ctx, x, y, size, 3, 13, 2, 3);
  pxRect(ctx, x, y, size, 10, 13, 3, 3);
}

/**
 * Headquarters Eagle Base (full tile 32x32 = 2x2 half-tiles).
 * Alive: distinctive golden & crimson armored emblem.
 * Destroyed: smoldering dark rubble crater with shattered wing fragments.
 */
export function drawBaseEagle(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  alive: boolean,
  timeSec: number,
  underAttack = false,
): void {
  const G = 32;

  if (!alive) {
    // Destroyed rubble crater
    ctx.fillStyle = '#181414';
    ctx.fillRect(x, y, size, size);

    // Scorched dark stone rim
    ctx.fillStyle = '#2e2726';
    pxRect(ctx, x, y, size, 2, 2, 28, 28, G);
    ctx.fillStyle = '#1c1717';
    pxRect(ctx, x, y, size, 6, 6, 20, 20, G);

    // Broken concrete & masonry chunks
    ctx.fillStyle = '#4a403d';
    pxRect(ctx, x, y, size, 3, 5, 5, 4, G);
    pxRect(ctx, x, y, size, 23, 4, 6, 5, G);
    pxRect(ctx, x, y, size, 5, 22, 6, 5, G);
    pxRect(ctx, x, y, size, 20, 21, 7, 6, G);
    pxRect(ctx, x, y, size, 13, 14, 6, 5, G);

    // Shattered golden eagle wing & crest fragments
    ctx.fillStyle = '#926312';
    pxRect(ctx, x, y, size, 7, 11, 5, 3, G);
    pxRect(ctx, x, y, size, 19, 16, 5, 3, G);
    ctx.fillStyle = '#c28b22';
    pxRect(ctx, x, y, size, 8, 11, 2, 2, G);
    pxRect(ctx, x, y, size, 20, 16, 2, 1, G);

    // Faint glowing embers
    const ember = 0.4 + 0.6 * Math.sin(timeSec * 5.2);
    ctx.fillStyle = `rgba(239, 68, 68, ${(0.35 * ember).toFixed(2)})`;
    pxRect(ctx, x, y, size, 12, 15, 2, 2, G);
    pxRect(ctx, x, y, size, 17, 12, 2, 2, G);
    return;
  }

  // Alive Headquarters Pedestal
  ctx.fillStyle = '#1e2430';
  ctx.fillRect(x, y, size, size);

  // Armored metallic frame with beveled rim
  ctx.fillStyle = '#475569';
  pxRect(ctx, x, y, size, 1, 1, 30, 30, G);
  ctx.fillStyle = '#94a3b8';
  pxRect(ctx, x, y, size, 1, 1, 30, 2, G);
  pxRect(ctx, x, y, size, 1, 1, 2, 30, G);
  ctx.fillStyle = '#1e293b';
  pxRect(ctx, x, y, size, 1, 29, 30, 2, G);
  pxRect(ctx, x, y, size, 29, 1, 2, 30, G);

  // Deep crimson heraldic crest shield backdrop
  const alertPulse = underAttack && Math.sin(timeSec * 18) > 0;
  ctx.fillStyle = alertPulse ? '#ef4444' : '#881337';
  pxRect(ctx, x, y, size, 3, 3, 26, 26, G);
  ctx.fillStyle = alertPulse ? '#f87171' : '#be123c';
  pxRect(ctx, x, y, size, 5, 5, 22, 22, G);

  // Golden Eagle shadow silhouette
  ctx.fillStyle = '#92400e';
  pxRect(ctx, x, y, size, 6, 10, 20, 13, G);

  // Eagle outspread wings (symmetric crisp pixel art)
  ctx.fillStyle = '#f59e0b';
  // Upper wing sweep
  pxRect(ctx, x, y, size, 4, 8, 9, 4, G);
  pxRect(ctx, x, y, size, 19, 8, 9, 4, G);
  // Mid wing feathers
  pxRect(ctx, x, y, size, 5, 12, 8, 4, G);
  pxRect(ctx, x, y, size, 19, 12, 8, 4, G);
  // Lower wing tips
  pxRect(ctx, x, y, size, 7, 16, 6, 3, G);
  pxRect(ctx, x, y, size, 19, 16, 6, 3, G);

  // Eagle torso & tail feathers
  pxRect(ctx, x, y, size, 12, 10, 8, 12, G);
  pxRect(ctx, x, y, size, 10, 22, 12, 3, G);
  pxRect(ctx, x, y, size, 12, 25, 8, 2, G);

  // Eagle head & crown
  ctx.fillStyle = '#fbbf24';
  pxRect(ctx, x, y, size, 13, 5, 6, 6, G);
  // Wing top highlights
  pxRect(ctx, x, y, size, 5, 8, 7, 2, G);
  pxRect(ctx, x, y, size, 20, 8, 7, 2, G);
  pxRect(ctx, x, y, size, 6, 12, 6, 2, G);
  pxRect(ctx, x, y, size, 20, 12, 6, 2, G);

  // Bright gold chest star & beak highlight
  const gleam = 0.5 + 0.5 * Math.sin(timeSec * 3.0);
  ctx.fillStyle = gleam > 0.5 ? '#fef08a' : '#fde047';
  pxRect(ctx, x, y, size, 14, 13, 4, 4, G);
  pxRect(ctx, x, y, size, 15, 11, 2, 8, G);
  pxRect(ctx, x, y, size, 15, 6, 2, 2, G);

  // Sharp eyes / beak detail
  ctx.fillStyle = '#451a03';
  pxRect(ctx, x, y, size, 14, 7, 1, 1, G);
  pxRect(ctx, x, y, size, 17, 7, 1, 1, G);
  ctx.fillStyle = '#ea580c';
  pxRect(ctx, x, y, size, 15, 8, 2, 2, G);
}
