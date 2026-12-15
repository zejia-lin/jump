import { ALL_EQUIPMENT_TYPES } from '../../entities/Pickup.ts';
import type { EnemyType, EquipmentType } from '../../types.ts';
import type { EnemyWaveEntry, GridPoint } from '../levels.ts';

export const GRAND_COLS = 64; // 32 full tiles (1024 logical px)
export const GRAND_ROWS = 42; // 21 full tiles (672 logical px)

export const STANDARD_BASE: GridPoint = { col: 30, row: 40 };

export const STANDARD_PLAYER_SPAWNS: Record<1 | 2, GridPoint> = {
  1: { col: 26, row: 40 },
  2: { col: 34, row: 40 },
};

export const STANDARD_ENEMY_SPAWNS: readonly GridPoint[] = [
  { col: 0, row: 0 },
  { col: 30, row: 0 },
  { col: 62, row: 0 },
  { col: 0, row: 8 },
  { col: 62, row: 8 },
];

export const ALL_ENEMY_CLASSES: readonly EnemyType[] = [
  'STANDARD',
  'RAPID',
  'ASSAULT',
  'FLAME',
  'DEMOLITION',
  'ARMOR_PIERCING',
  'MINELAYER',
];

export interface StageWaveOptions {
  /** Fraction of enemies (0..1) equipped with AMPHIBIOUS gear (for water-heavy stages). */
  amphibiousRatio?: number;
  /** Every Nth enemy is a red-flashing elite guaranteed to drop equipment. Defaults to 4. */
  eliteEvery?: number;
}

export interface ConnectivityOptions {
  /** Whether RIVER ('W') cells count as traversable (e.g., stages granting AMPHIBIOUS). */
  amphibious?: boolean;
  /** Set of tile characters traversable by a 2x2 tank (including breakable walls). */
  passableChars?: string;
}

export interface ConnectivityResult {
  allReachable: boolean;
  unreachableTargets: GridPoint[];
}

export interface MazeCoord {
  mx: number;
  my: number;
}

export interface MazeWallEdge {
  mx1: number;
  my1: number;
  mx2: number;
  my2: number;
}

export interface TankMazeOptions {
  /** Deterministic seed for mulberry32 PRNG. */
  seed: number;
  /**
   * Wall tile char or callback `(col, row, rng) => char`.
   * Evaluated per aligned 2x2 wall block by default (or per cell if `perCellWall` is true).
   */
  wallChar: string | ((col: number, row: number, rng: () => number) => string);
  /**
   * Floor tile char or callback `(col, row, rng) => char` for carved 2x2 corridors.
   * Defaults to `'.'`.
   */
  floorChar?:
    | string
    | ((col: number, row: number, rng: () => number) => string);
  /**
   * Probability [0..1] of continuing straight during recursive backtracker carving.
   * Defaults to `0.42`.
   */
  straightBias?: number;
  /**
   * Fraction [0..1] of dead-ends knocked open into tactical loops (braiding).
   * Never touches HQ walls or 1P/2P flank walls. Defaults to `0.18`.
   */
  braidRatio?: number;
  /**
   * Optional fraction [0..1] of remaining closed interior walls to open as extra tactical
   * cross-bridges (e.g., for non-destructible water mazes). Refuses to isolate any 2x2 corner
   * pillar (never opens all 4 walls around a pillar) so passages stay strictly 1-tank-wide.
   * Defaults to `0` (disabled; consumes zero PRNG draws when 0).
   */
  extraLoopRatio?: number;
  /**
   * Optional maximum number of consecutive closed wall segments along any horizontal or vertical
   * maze divider before forcing a 2x2 bridge crossing (e.g., `2` or `3` for water mazes).
   * Respects `closedWalls`, HQ walls, and pillar non-isolation. Defaults to `0` (disabled).
   */
  maxWallRun?: number;
  /**
   * Optional maze lattice cells `{ mx, my }` (`mx: 0..15`, `my: 0..10`) excluded from carving
   * (e.g. to preserve a central citadel). HQ `{ mx: 7, my: 10 }` is always excluded.
   */
  blockedCells?: readonly MazeCoord[];
  /**
   * Optional edges between adjacent maze cells forced to stay closed (walls),
   * useful for anchoring guaranteed steel bars or symmetry dividers.
   */
  closedWalls?: readonly MazeWallEdge[];
  /**
   * Optional edges between adjacent maze cells forced open (corridors),
   * useful for ringing a central citadel with clean 2x2 tank passages.
   */
  openWalls?: readonly MazeWallEdge[];
  /**
   * Optional extra left-edge `my` rows (beyond `my=0` and `my=2` for spawns) where `col 0..1`
   * opens as a 2x2 alcove into `mx=0`. Defaults to 3 deterministic balanced rows.
   */
  leftEdgeAlcoveRows?: readonly number[];
  /** If true, evaluates `wallChar` per individual half-tile instead of per 2x2 block. Defaults to false. */
  perCellWall?: boolean;
  /** Enemy spawns guaranteed to stay clear & connected. Defaults to `STANDARD_ENEMY_SPAWNS`. */
  enemySpawns?: readonly GridPoint[];
}

/** Deterministic mulberry32 PRNG returning floats in [0, 1). */
export function createSeededRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * GDD v1.3 exact 7-class armor & speed tiers:
 * - STANDARD: 0 armor, 1.00x speed
 * - RAPID: 1 armor, 1.42x speed
 * - ASSAULT: 2 armor, 1.20x speed
 * - MINELAYER: 2 armor, 0.95x speed
 * - FLAME: 3 armor, 0.76x speed
 * - DEMOLITION: 4 armor, 0.62x speed
 * - ARMOR_PIERCING: 5 armor (full 5 bars), 0.50x speed (slowest)
 */
export function getDefaultEnemyStats(enemyType: EnemyType): {
  shield: number;
  speedLevel: number;
  primaryLevel: number;
} {
  switch (enemyType) {
    case 'STANDARD':
      return { shield: 0, speedLevel: 0, primaryLevel: 0 };
    case 'RAPID':
      return { shield: 1, speedLevel: 0, primaryLevel: 1 };
    case 'ASSAULT':
      return { shield: 2, speedLevel: 0, primaryLevel: 2 };
    case 'MINELAYER':
      return { shield: 2, speedLevel: 0, primaryLevel: 0 };
    case 'FLAME':
      return { shield: 3, speedLevel: 0, primaryLevel: 0 };
    case 'DEMOLITION':
      return { shield: 4, speedLevel: 0, primaryLevel: 0 };
    case 'ARMOR_PIERCING':
      return { shield: 5, speedLevel: 0, primaryLevel: 2 };
  }
}

/**
 * Builds an enemy wave with vivid 6-color paint cycling (`seen % 6`), guaranteed opening diversity
 * (all 7 classes showcased in the opening 9 enemies whenever count >= 7), red-flashing elites,
 * and optional AMPHIBIOUS gear weighting for naval/canal stages.
 */
export function makeStageWave(
  count: number,
  roster: readonly EnemyType[] = ALL_ENEMY_CLASSES,
  opts: StageWaveOptions = {},
): EnemyWaveEntry[] {
  const effectiveRoster = roster.length > 0 ? roster : ALL_ENEMY_CLASSES;
  const amphibiousRatio = Math.max(0, Math.min(1, opts.amphibiousRatio ?? 0));
  const eliteEvery = Math.max(2, opts.eliteEvery ?? 4);

  // Build opening sequence so the first 9 enemies always showcase all 7 enemy classes
  // while preserving the stage's preferred themed roster order first.
  const opening: EnemyType[] = [];
  const included = new Set<EnemyType>();
  for (const enemyType of effectiveRoster) {
    if (!included.has(enemyType)) {
      included.add(enemyType);
      opening.push(enemyType);
    }
  }
  for (const enemyType of ALL_ENEMY_CLASSES) {
    if (!included.has(enemyType)) {
      included.add(enemyType);
      opening.push(enemyType);
    }
  }
  // Pad opening to 9 using the stage's themed roster head
  let padIdx = 0;
  while (opening.length < 9) {
    opening.push(effectiveRoster[padIdx % effectiveRoster.length]);
    padIdx++;
  }

  const classCounts: Record<EnemyType, number> = {
    STANDARD: 0,
    RAPID: 0,
    ASSAULT: 0,
    FLAME: 0,
    DEMOLITION: 0,
    ARMOR_PIERCING: 0,
    MINELAYER: 0,
  };

  let eliteEquipmentIdx = 0;
  let regularEquipmentIdx = 0;
  let amphibiousAccumulator = 0;

  const wave: EnemyWaveEntry[] = [];
  for (let i = 0; i < count; i++) {
    const enemyType =
      i < opening.length
        ? opening[i]
        : effectiveRoster[(i - opening.length) % effectiveRoster.length];
    const base = getDefaultEnemyStats(enemyType);
    const seen = classCounts[enemyType]++;

    const isElite = (i + 1) % eliteEvery === 0;
    amphibiousAccumulator += amphibiousRatio;
    const assignAmphibious = amphibiousAccumulator >= 1 - 1e-9;
    if (assignAmphibious) {
      amphibiousAccumulator -= 1;
    }

    let equipment: EquipmentType | null = null;
    if (assignAmphibious) {
      equipment = 'AMPHIBIOUS';
    } else if (isElite) {
      equipment =
        ALL_EQUIPMENT_TYPES[eliteEquipmentIdx++ % ALL_EQUIPMENT_TYPES.length];
    } else if (i % 4 === 1) {
      equipment =
        ALL_EQUIPMENT_TYPES[regularEquipmentIdx++ % ALL_EQUIPMENT_TYPES.length];
    }

    wave.push({
      enemyType,
      shield: base.shield,
      speedLevel: base.speedLevel,
      primaryLevel: base.primaryLevel,
      colorVariant: seen % 6,
      isElite,
      equipment,
    });
  }

  return wave;
}

/**
 * Reusable 64x42 half-tile battlefield map builder for the 51-stage campaign.
 */
export class StageBuilder {
  readonly cols: number;
  readonly rows: number;
  private readonly buf: string[][];

  constructor(cols = GRAND_COLS, rows = GRAND_ROWS, fillChar = '.') {
    this.cols = cols;
    this.rows = rows;
    this.buf = Array.from({ length: rows }, () =>
      Array.from({ length: cols }, () => fillChar),
    );
  }

  inBounds(col: number, row: number): boolean {
    return col >= 0 && col < this.cols && row >= 0 && row < this.rows;
  }

  getCell(col: number, row: number): string {
    if (!this.inBounds(col, row)) return '';
    return this.buf[row][col];
  }

  setCell(col: number, row: number, ch: string): this {
    if (this.inBounds(col, row)) {
      this.buf[row][col] = ch;
    }
    return this;
  }

  fill(col: number, row: number, w: number, h: number, ch: string): this {
    for (let r = row; r < row + h; r++) {
      if (r < 0 || r >= this.rows) continue;
      for (let c = col; c < col + w; c++) {
        if (c < 0 || c >= this.cols) continue;
        this.buf[r][c] = ch;
      }
    }
    return this;
  }

  /** Paints a rectangle and its horizontal mirror across the playfield. */
  fillMirror(col: number, row: number, w: number, h: number, ch: string): this {
    this.fill(col, row, w, h, ch);
    this.fill(this.cols - col - w, row, w, h, ch);
    return this;
  }

  /** Paints a classic Tank 2004 red-brick-wrapped grey reinforced block (outer skin + inner core). */
  fillLayered(
    col: number,
    row: number,
    w: number,
    h: number,
    outer = 'B',
    inner = 'R',
  ): this {
    this.fill(col, row, w, h, outer);
    if (w >= 4 && h >= 3) {
      this.fill(col + 1, row + 1, w - 2, h - 2, inner);
    } else if (w >= 4 && h === 2) {
      this.fill(col + 1, row, w - 2, 1, inner);
    } else if (w === 3 && h >= 3) {
      this.fill(col + 1, row + 1, 1, h - 2, inner);
    }
    return this;
  }

  /** Paints a layered block and its horizontal mirror across the playfield. */
  fillLayeredMirror(
    col: number,
    row: number,
    w: number,
    h: number,
    outer = 'B',
    inner = 'R',
  ): this {
    this.fillLayered(col, row, w, h, outer, inner);
    this.fillLayered(this.cols - col - w, row, w, h, outer, inner);
    return this;
  }

  clear(col: number, row: number, w: number, h: number): this {
    return this.fill(col, row, w, h, '.');
  }

  clearMirror(col: number, row: number, w: number, h: number): this {
    return this.fillMirror(col, row, w, h, '.');
  }

  /** Draws a line segment between (c0, r0) and (c1, r1) using Bresenham stepping with optional square brush thickness. */
  drawLine(
    c0: number,
    r0: number,
    c1: number,
    r1: number,
    ch: string,
    thickness = 1,
  ): this {
    let x0 = Math.round(c0);
    let y0 = Math.round(r0);
    const x1 = Math.round(c1);
    const y1 = Math.round(r1);
    const dx = Math.abs(x1 - x0);
    const dy = Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1;
    const sy = y0 < y1 ? 1 : -1;
    let err = dx - dy;

    const half = Math.floor((thickness - 1) / 2);
    while (true) {
      if (thickness <= 1) {
        this.setCell(x0, y0, ch);
      } else {
        this.fill(x0 - half, y0 - half, thickness, thickness, ch);
      }
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 > -dy) {
        err -= dy;
        x0 += sx;
      }
      if (e2 < dx) {
        err += dx;
        y0 += sy;
      }
    }
    return this;
  }

  /** Draws a filled circle or hollow ring centered at (cx, cy). */
  drawCircle(
    cx: number,
    cy: number,
    radius: number,
    ch: string,
    filled = true,
    thickness = 1.5,
  ): this {
    const rMin = Math.max(0, Math.floor(cy - radius - 1));
    const rMax = Math.min(this.rows - 1, Math.ceil(cy + radius + 1));
    const cMin = Math.max(0, Math.floor(cx - radius - 1));
    const cMax = Math.min(this.cols - 1, Math.ceil(cx + radius + 1));
    const innerRadius = Math.max(0, radius - thickness);

    for (let r = rMin; r <= rMax; r++) {
      for (let c = cMin; c <= cMax; c++) {
        const dist = Math.hypot(c - cx, r - cy);
        if (filled) {
          if (dist <= radius) {
            this.buf[r][c] = ch;
          }
        } else if (dist <= radius && dist >= innerRadius) {
          this.buf[r][c] = ch;
        }
      }
    }
    return this;
  }

  /**
   * Stamps an ASCII art pattern at (col, row).
   * Space (' ') is treated as transparent by default; all other characters overwrite the grid.
   */
  stampPattern(
    col: number,
    row: number,
    asciiLines: readonly string[],
    transparentChar = ' ',
  ): this {
    for (let dy = 0; dy < asciiLines.length; dy++) {
      const line = asciiLines[dy];
      const r = row + dy;
      if (r < 0 || r >= this.rows) continue;
      for (let dx = 0; dx < line.length; dx++) {
        const ch = line[dx];
        if (ch === transparentChar) continue;
        const c = col + dx;
        if (c < 0 || c >= this.cols) continue;
        this.buf[r][c] = ch;
      }
    }
    return this;
  }

  /**
   * Places the 2x2 Golden Eagle HQ with authentic fortified Tank 2004 defense:
   * - Immediate inner ring: ALL 3HP Grey Reinforced Brick ('R')
   * - Reinforced top roof cap (row - 2): Grey Reinforced corners + Steel center plates ('R S S R')
   * - Clear maneuvering apron around 1P/2P spawns and HQ.
   */
  placeBaseHQ(
    baseCol = STANDARD_BASE.col,
    baseRow = STANDARD_BASE.row,
  ): this {
    // Clear apron around HQ and 1P/2P spawns (without clobbering forward walls above baseRow - 3)
    this.clear(baseCol - 5, baseRow - 2, 12, 4);
    this.clear(baseCol - 5, baseRow - 3, 12, 1);

    // Inner grey reinforced brick ring ('R', 3HP) on top, left, right
    this.fill(baseCol - 1, baseRow - 1, 4, 1, 'R');
    this.fill(baseCol - 1, baseRow, 1, 2, 'R');
    this.fill(baseCol + 2, baseRow, 1, 2, 'R');

    // Top roof cap ('R S S R') directly above the inner grey wall
    this.fill(baseCol - 1, baseRow - 2, 1, 1, 'R');
    this.fill(baseCol, baseRow - 2, 2, 1, 'S');
    this.fill(baseCol + 2, baseRow - 2, 1, 1, 'R');

    // 2x2 Golden Eagle headquarters
    this.fill(baseCol, baseRow, 2, 2, 'Q');
    return this;
  }

  /** Places a fortified forward screen above the standard HQ apron (rows baseRow-6 .. baseRow-5). */
  placeForwardHQDefense(
    baseCol = STANDARD_BASE.col,
    baseRow = STANDARD_BASE.row,
  ): this {
    this.fill(baseCol - 4, baseRow - 6, 12, 2, 'B');
    this.fill(baseCol - 2, baseRow - 6, 8, 2, 'R');
    this.fill(baseCol, baseRow - 6, 4, 1, 'S');
    return this;
  }

  clearSpawns(points: readonly GridPoint[]): this {
    for (const p of points) {
      this.clear(p.col, p.row, 2, 2);
    }
    return this;
  }

  /**
   * Carves a true 1-tank-wide (2 half-tile corridors, 2 half-tile walls) deterministic seeded
   * labyrinth on the exact 64x42 lattice:
   * - 16 corridor columns: `col = 2 + mx * 4` (`mx = 0..15`, hitting 1P=26, HQ=30, 2P=34, right=62)
   * - 11 corridor rows: `row = my * 4` (`my = 0..10`, hitting top=0, flank=8, above-HQ=36, base=40)
   * Guarantees zero-break open-corridor reachability from 1P/2P spawns to all enemy spawns,
   * crisp 2-tile flanking walls (`col 24..25`, `col 36..37`) beside 1P/2P, and fortified `R`+`RSSR` HQ.
   */
  carveTankMaze(opts: TankMazeOptions): this {
    const MAZE_COLS = 16;
    const MAZE_ROWS = 11;
    const rng = createSeededRng(opts.seed);
    const straightBias = Math.max(0, Math.min(1, opts.straightBias ?? 0.42));
    const braidRatio = Math.max(0, Math.min(1, opts.braidRatio ?? 0.18));
    const extraLoopRatio = Math.max(0, Math.min(1, opts.extraLoopRatio ?? 0));
    const maxWallRun = Math.max(0, Math.floor(opts.maxWallRun ?? 0));
    const enemySpawns = opts.enemySpawns ?? STANDARD_ENEMY_SPAWNS;

    const wallSpec = opts.wallChar;
    const wallFn =
      typeof wallSpec === 'function' ? wallSpec : () => wallSpec;
    const floorSpec = opts.floorChar ?? '.';
    const floorFn =
      typeof floorSpec === 'function' ? floorSpec : () => floorSpec;

    const cellCol = (mx: number) => 2 + mx * 4;
    const cellRow = (my: number) => my * 4;
    const coordKey = (mx: number, my: number) => `${mx},${my}`;
    const edgeKey = (ax: number, ay: number, bx: number, by: number) =>
      ax < bx || (ax === bx && ay < by)
        ? `${ax},${ay}-${bx},${by}`
        : `${bx},${by}-${ax},${ay}`;

    // 1. Fill entire 64x42 playfield with walls (2x2 block aligned by default)
    if (opts.perCellWall) {
      for (let r = 0; r < this.rows; r++) {
        for (let c = 0; c < this.cols; c++) {
          this.buf[r][c] = wallFn(c, r, rng);
        }
      }
    } else {
      for (let br = 0; br < this.rows; br += 2) {
        for (let bc = 0; bc < this.cols; bc += 2) {
          const ch = wallFn(bc, br, rng);
          this.fill(bc, br, 2, 2, ch);
        }
      }
    }

    // Helper to paint a 2x2 floor block using floorFn
    const paintFloor2x2 = (col: number, row: number) => {
      const ch = floorFn(col, row, rng);
      this.fill(col, row, 2, 2, ch);
    };

    // 2. Determine blocked cells & forced-closed edges
    const protectedCells = new Set<string>([
      coordKey(6, 10), // 1P
      coordKey(8, 10), // 2P
      coordKey(6, 9), // above 1P
      coordKey(7, 9), // above HQ
      coordKey(8, 9), // above 2P
      coordKey(0, 0),
      coordKey(7, 0),
      coordKey(15, 0),
      coordKey(0, 2),
      coordKey(15, 2),
    ]);
    for (const sp of enemySpawns) {
      const my = Math.floor(sp.row / 4);
      const mx = sp.col === 0 ? 0 : Math.floor((sp.col - 2) / 4);
      if (mx >= 0 && mx < MAZE_COLS && my >= 0 && my < MAZE_ROWS) {
        protectedCells.add(coordKey(mx, my));
      }
    }

    const blocked = new Set<string>([coordKey(7, 10)]); // HQ cell ALWAYS excluded
    for (const bc of opts.blockedCells ?? []) {
      const k = coordKey(bc.mx, bc.my);
      if (!protectedCells.has(k)) {
        blocked.add(k);
      }
    }

    const closedEdges = new Set<string>([
      // Keep col 24..25 & col 36..37 crisp flanking walls around 1P/2P spawns
      edgeKey(5, 10, 6, 10),
      edgeKey(8, 10, 9, 10),
    ]);
    for (const cw of opts.closedWalls ?? []) {
      closedEdges.add(edgeKey(cw.mx1, cw.my1, cw.mx2, cw.my2));
    }

    const visited = Array.from({ length: MAZE_ROWS }, () =>
      Array.from({ length: MAZE_COLS }, () => false),
    );
    const openEdges = new Set<string>();

    const carveCell = (mx: number, my: number) => {
      visited[my][mx] = true;
      paintFloor2x2(cellCol(mx), cellRow(my));
    };

    const carveEdge = (mx1: number, my1: number, mx2: number, my2: number) => {
      const k = edgeKey(mx1, my1, mx2, my2);
      openEdges.add(k);
      const midCol = (cellCol(mx1) + cellCol(mx2)) / 2;
      const midRow = (cellRow(my1) + cellRow(my2)) / 2;
      paintFloor2x2(midCol, midRow);
    };

    const canTraverse = (mx1: number, my1: number, mx2: number, my2: number) => {
      if (mx2 < 0 || mx2 >= MAZE_COLS || my2 < 0 || my2 >= MAZE_ROWS) {
        return false;
      }
      if (blocked.has(coordKey(mx2, my2))) return false;
      if (closedEdges.has(edgeKey(mx1, my1, mx2, my2))) return false;
      return true;
    };

    // 3. Pre-carve HQ vestibule: 1P (6,10) -> (6,9) <-> (7,9) <-> (8,9) <- 2P (8,10)
    carveCell(6, 10);
    carveCell(8, 10);
    carveCell(6, 9);
    carveCell(7, 9);
    carveCell(8, 9);
    carveEdge(6, 10, 6, 9);
    carveEdge(8, 10, 8, 9);
    carveEdge(6, 9, 7, 9);
    carveEdge(7, 9, 8, 9);

    const dirs: readonly [number, number][] = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ];

    // 4. Iterative Recursive Backtracker with straightBias
    const runBacktracker = (startX: number, startY: number) => {
      const stack: Array<{ mx: number; my: number; dirIdx: number }> = [
        { mx: startX, my: startY, dirIdx: -1 },
      ];
      while (stack.length > 0) {
        const top = stack[stack.length - 1];
        const candidates: Array<{ nx: number; ny: number; d: number }> = [];
        for (let d = 0; d < dirs.length; d++) {
          const nx = top.mx + dirs[d][0];
          const ny = top.my + dirs[d][1];
          if (!canTraverse(top.mx, top.my, nx, ny)) continue;
          if (visited[ny][nx]) continue;
          candidates.push({ nx, ny, d });
        }

        if (candidates.length === 0) {
          stack.pop();
          continue;
        }

        let chosen = candidates[Math.floor(rng() * candidates.length)];
        if (top.dirIdx >= 0 && rng() < straightBias) {
          const straight = candidates.find((c) => c.d === top.dirIdx);
          if (straight) chosen = straight;
        }

        carveCell(chosen.nx, chosen.ny);
        carveEdge(top.mx, top.my, chosen.nx, chosen.ny);
        stack.push({ mx: chosen.nx, my: chosen.ny, dirIdx: chosen.d });
      }
    };

    // Seed stack from all three cells above HQ in deterministic shuffled order
    const seeds: Array<[number, number]> = [
      [7, 9],
      [6, 9],
      [8, 9],
    ];
    for (let i = seeds.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [seeds[i], seeds[j]] = [seeds[j], seeds[i]];
    }
    for (const [sx, sy] of seeds) {
      runBacktracker(sx, sy);
    }

    // Safety pass: connect any isolated non-blocked cells if closedWalls/blockedCells split them
    let progress = true;
    while (progress) {
      progress = false;
      for (let my = 0; my < MAZE_ROWS; my++) {
        for (let mx = 0; mx < MAZE_COLS; mx++) {
          if (visited[my][mx] || blocked.has(coordKey(mx, my))) continue;
          // Find any visited neighbor
          for (const [dx, dy] of dirs) {
            const nx = mx + dx;
            const ny = my + dy;
            if (
              nx >= 0 &&
              nx < MAZE_COLS &&
              ny >= 0 &&
              ny < MAZE_ROWS &&
              visited[ny][nx] &&
              !closedEdges.has(edgeKey(mx, my, nx, ny))
            ) {
              carveCell(mx, my);
              carveEdge(nx, ny, mx, my);
              runBacktracker(mx, my);
              progress = true;
              break;
            }
          }
        }
      }
    }

    // 5. Braiding: knock open a fraction of dead-ends into tactical loops
    const deadEnds: Array<{ mx: number; my: number }> = [];
    for (let my = 0; my < MAZE_ROWS; my++) {
      for (let mx = 0; mx < MAZE_COLS; mx++) {
        if (!visited[my][mx]) continue;
        // Never braid directly from 1P/2P spawn cells or HQ-adjacent cells
        if ((mx === 6 && my === 10) || (mx === 8 && my === 10)) continue;
        let degree = 0;
        for (const [dx, dy] of dirs) {
          const nx = mx + dx;
          const ny = my + dy;
          if (
            nx >= 0 &&
            nx < MAZE_COLS &&
            ny >= 0 &&
            ny < MAZE_ROWS &&
            openEdges.has(edgeKey(mx, my, nx, ny))
          ) {
            degree++;
          }
        }
        if (degree === 1) {
          deadEnds.push({ mx, my });
        }
      }
    }

    for (let i = deadEnds.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [deadEnds[i], deadEnds[j]] = [deadEnds[j], deadEnds[i]];
    }

    for (const de of deadEnds) {
      if (rng() >= braidRatio) continue;
      const wallNeighbors: Array<{ nx: number; ny: number }> = [];
      for (const [dx, dy] of dirs) {
        const nx = de.mx + dx;
        const ny = de.my + dy;
        if (!canTraverse(de.mx, de.my, nx, ny)) continue;
        if (!visited[ny][nx]) continue;
        if (openEdges.has(edgeKey(de.mx, de.my, nx, ny))) continue;
        // Avoid adding extra openings into 1P/2P flank walls
        if ((nx === 6 && ny === 10) || (nx === 8 && ny === 10)) continue;
        wallNeighbors.push({ nx, ny });
      }
      if (wallNeighbors.length > 0) {
        const pick =
          wallNeighbors[Math.floor(rng() * wallNeighbors.length)];
        carveEdge(de.mx, de.my, pick.nx, pick.ny);
      }
    }

    // 5b. Optional high-connectivity passes (maxWallRun + extraLoopRatio) for non-destructible
    //     mazes like water labyrinths. Skipped completely (0 PRNG calls) when both are 0!
    if (maxWallRun > 0 || extraLoopRatio > 0) {
      const countClosedAroundPillar = (px: number, py: number): number => {
        let closed = 0;
        if (!openEdges.has(edgeKey(px, py, px + 1, py))) closed++;
        if (!openEdges.has(edgeKey(px, py + 1, px + 1, py + 1))) closed++;
        if (!openEdges.has(edgeKey(px, py, px, py + 1))) closed++;
        if (!openEdges.has(edgeKey(px + 1, py, px + 1, py + 1))) closed++;
        return closed;
      };

      const wouldIsolatePillar = (
        mx1: number,
        my1: number,
        mx2: number,
        my2: number,
      ): boolean => {
        const pillars: Array<[number, number]> = [];
        if (my1 === my2) {
          const px = Math.min(mx1, mx2);
          if (my1 > 0) pillars.push([px, my1 - 1]);
          if (my1 < MAZE_ROWS - 1) pillars.push([px, my1]);
        } else {
          const py = Math.min(my1, my2);
          if (mx1 > 0) pillars.push([mx1 - 1, py]);
          if (mx1 < MAZE_COLS - 1) pillars.push([mx1, py]);
        }
        for (const [px, py] of pillars) {
          if (countClosedAroundPillar(px, py) <= 1) {
            return true;
          }
        }
        return false;
      };

      const canSafelyOpenBridge = (
        mx1: number,
        my1: number,
        mx2: number,
        my2: number,
      ): boolean => {
        if (!canTraverse(mx1, my1, mx2, my2)) return false;
        if (!visited[my1][mx1] || !visited[my2][mx2]) return false;
        if (openEdges.has(edgeKey(mx1, my1, mx2, my2))) return false;
        // Never punch extra holes into 1P/2P flank pockets or directly adjacent to HQ cell
        if (
          (mx1 === 6 && my1 === 10) ||
          (mx2 === 6 && my2 === 10) ||
          (mx1 === 8 && my1 === 10) ||
          (mx2 === 8 && my2 === 10)
        ) {
          return false;
        }
        if (wouldIsolatePillar(mx1, my1, mx2, my2)) return false;
        return true;
      };

      // Break up long unbroken vertical & horizontal water/wall dividers
      if (maxWallRun > 0) {
        // Horizontal wall dividers (edges between my and my+1, running across mx=0..15)
        for (let my = 0; my < MAZE_ROWS - 1; my++) {
          let run: Array<[number, number, number, number]> = [];
          const flushRun = () => {
            if (run.length > maxWallRun) {
              const step = maxWallRun + 1;
              for (
                let idx = Math.floor(maxWallRun / 2);
                idx < run.length;
                idx += step
              ) {
                // Pick the best index near idx that doesn't isolate a pillar
                const offsets = [0, 1, -1, 2, -2];
                for (const off of offsets) {
                  const j = idx + off;
                  if (j < 0 || j >= run.length) continue;
                  const [a, b, c, d] = run[j];
                  if (canSafelyOpenBridge(a, b, c, d)) {
                    carveEdge(a, b, c, d);
                    break;
                  }
                }
              }
            }
            run = [];
          };
          for (let mx = 0; mx < MAZE_COLS; mx++) {
            if (!openEdges.has(edgeKey(mx, my, mx, my + 1))) {
              run.push([mx, my, mx, my + 1]);
            } else {
              flushRun();
            }
          }
          flushRun();
        }

        // Vertical wall dividers (edges between mx and mx+1, running down my=0..10)
        for (let mx = 0; mx < MAZE_COLS - 1; mx++) {
          let run: Array<[number, number, number, number]> = [];
          const flushRun = () => {
            if (run.length > maxWallRun) {
              const step = maxWallRun + 1;
              for (
                let idx = Math.floor(maxWallRun / 2);
                idx < run.length;
                idx += step
              ) {
                const offsets = [0, 1, -1, 2, -2];
                for (const off of offsets) {
                  const j = idx + off;
                  if (j < 0 || j >= run.length) continue;
                  const [a, b, c, d] = run[j];
                  if (canSafelyOpenBridge(a, b, c, d)) {
                    carveEdge(a, b, c, d);
                    break;
                  }
                }
              }
            }
            run = [];
          };
          for (let my = 0; my < MAZE_ROWS; my++) {
            if (!openEdges.has(edgeKey(mx, my, mx + 1, my))) {
              run.push([mx, my, mx + 1, my]);
            } else {
              flushRun();
            }
          }
          flushRun();
        }
      }

      // Open extra randomized cross-bridge loops without collapsing pillars
      if (extraLoopRatio > 0) {
        const closedList: Array<[number, number, number, number]> = [];
        for (let my = 0; my < MAZE_ROWS; my++) {
          for (let mx = 0; mx < MAZE_COLS; mx++) {
            if (mx + 1 < MAZE_COLS && !openEdges.has(edgeKey(mx, my, mx + 1, my))) {
              closedList.push([mx, my, mx + 1, my]);
            }
            if (my + 1 < MAZE_ROWS && !openEdges.has(edgeKey(mx, my, mx, my + 1))) {
              closedList.push([mx, my, mx, my + 1]);
            }
          }
        }
        for (let i = closedList.length - 1; i > 0; i--) {
          const j = Math.floor(rng() * (i + 1));
          [closedList[i], closedList[j]] = [closedList[j], closedList[i]];
        }
        const targetExtra = Math.round(closedList.length * extraLoopRatio);
        let opened = 0;
        for (const [a, b, c, d] of closedList) {
          if (opened >= targetExtra) break;
          if (canSafelyOpenBridge(a, b, c, d)) {
            carveEdge(a, b, c, d);
            opened++;
          }
        }
      }
    }

    // 6. Optional forced-open edges (e.g. ringing a central citadel with clean 2x2 corridors)
    for (const ow of opts.openWalls ?? []) {
      if (
        ow.mx1 >= 0 &&
        ow.mx1 < MAZE_COLS &&
        ow.my1 >= 0 &&
        ow.my1 < MAZE_ROWS &&
        ow.mx2 >= 0 &&
        ow.mx2 < MAZE_COLS &&
        ow.my2 >= 0 &&
        ow.my2 < MAZE_ROWS &&
        !blocked.has(coordKey(ow.mx1, ow.my1)) &&
        !blocked.has(coordKey(ow.mx2, ow.my2))
      ) {
        carveCell(ow.mx1, ow.my1);
        carveCell(ow.mx2, ow.my2);
        carveEdge(ow.mx1, ow.my1, ow.mx2, ow.my2);
      }
    }

    // 7. Left-edge spawn integration & balanced organic alcoves at col 0..1
    const leftOpenRows = new Set<number>([0, 2]); // (0,0) and (0,8)
    for (const sp of enemySpawns) {
      if (sp.col === 0 && sp.row % 4 === 0) {
        leftOpenRows.add(sp.row / 4);
      }
    }
    const alcoveRows =
      opts.leftEdgeAlcoveRows ??
      [
        4 + Math.floor(rng() * 2), // row 16 or 20
        6 + Math.floor(rng() * 2), // row 24 or 28
        9 + Math.floor(rng() * 2), // row 36 or 40
      ];
    for (const my of alcoveRows) {
      if (my >= 0 && my < MAZE_ROWS && visited[my][0]) {
        leftOpenRows.add(my);
      }
    }
    for (const my of leftOpenRows) {
      if (my >= 0 && my < MAZE_ROWS) {
        paintFloor2x2(0, my * 4);
      }
    }

    // 8. Place fortified HQ strictly inside col 26..35, row 38..41
    //    (preserves crisp col 24..25 & col 36..37 walls flanking 1P/2P spawns!)
    const baseCol = STANDARD_BASE.col;
    const baseRow = STANDARD_BASE.row;
    // Open 1P & 2P exit chutes up into row 36..37
    paintFloor2x2(26, 38);
    paintFloor2x2(34, 38);
    // Clear 1-col breathing gaps beside HQ walls (col 28 & col 33, rows 38..41)
    this.clear(28, 38, 1, 4);
    this.clear(33, 38, 1, 4);
    // Inner grey reinforced brick ring ('R', 3HP)
    this.fill(baseCol - 1, baseRow - 1, 4, 1, 'R');
    this.fill(baseCol - 1, baseRow, 1, 2, 'R');
    this.fill(baseCol + 2, baseRow, 1, 2, 'R');
    // Top roof cap ('R S S R')
    this.fill(baseCol - 1, baseRow - 2, 1, 1, 'R');
    this.fill(baseCol, baseRow - 2, 2, 1, 'S');
    this.fill(baseCol + 2, baseRow - 2, 1, 1, 'R');
    // 2x2 Golden Eagle HQ
    this.fill(baseCol, baseRow, 2, 2, 'Q');

    // Clear 1P, 2P, and all enemy spawn 2x2 pads to EMPTY ('.')
    this.clearSpawns([
      STANDARD_PLAYER_SPAWNS[1],
      STANDARD_PLAYER_SPAWNS[2],
      ...enemySpawns,
    ]);

    return this;
  }

  /** Checks 2x2 tank-footprint BFS connectivity from starts to targets without mutating the map. */
  checkConnectivity(
    starts: readonly GridPoint[],
    targets: readonly GridPoint[],
    opts: ConnectivityOptions = {},
  ): ConnectivityResult {
    const passable = new Set(
      (
        opts.passableChars ??
        (opts.amphibious ? '.FIBRW' : '.FIBR')
      ).split(''),
    );

    const canStand = (c: number, r: number): boolean => {
      if (c < 0 || r < 0 || c + 1 >= this.cols || r + 1 >= this.rows) {
        return false;
      }
      return (
        passable.has(this.buf[r][c]) &&
        passable.has(this.buf[r][c + 1]) &&
        passable.has(this.buf[r + 1][c]) &&
        passable.has(this.buf[r + 1][c + 1])
      );
    };

    const visited = new Uint8Array(this.cols * this.rows);
    const queue: number[] = [];

    for (const s of starts) {
      if (canStand(s.col, s.row)) {
        const idx = s.row * this.cols + s.col;
        if (!visited[idx]) {
          visited[idx] = 1;
          queue.push(idx);
        }
      }
    }

    const dirs = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ] as const;

    let head = 0;
    while (head < queue.length) {
      const curr = queue[head++];
      const c = curr % this.cols;
      const r = Math.floor(curr / this.cols);
      for (const [dc, dr] of dirs) {
        const nc = c + dc;
        const nr = r + dr;
        if (!canStand(nc, nr)) continue;
        const nIdx = nr * this.cols + nc;
        if (!visited[nIdx]) {
          visited[nIdx] = 1;
          queue.push(nIdx);
        }
      }
    }

    const unreachableTargets: GridPoint[] = [];
    for (const t of targets) {
      const idx = t.row * this.cols + t.col;
      if (
        !this.inBounds(t.col, t.row) ||
        !this.inBounds(t.col + 1, t.row + 1) ||
        !visited[idx]
      ) {
        unreachableTargets.push(t);
      }
    }

    return {
      allReachable: unreachableTargets.length === 0,
      unreachableTargets,
    };
  }

  /**
   * Optional sanity helper: checks 2x2 tank-footprint BFS connectivity from `starts` to `targets`.
   * If any target is sealed off by indestructible steel/energy/river barriers, carves a 2-cell-wide
   * breakable brick ('B') breach straight toward the first start point so the stage can never soft-lock.
   */
  ensureConnectivity(
    starts: readonly GridPoint[],
    targets: readonly GridPoint[],
    opts: ConnectivityOptions = {},
  ): this {
    const check = this.checkConnectivity(starts, targets, opts);
    if (check.allReachable || starts.length === 0) {
      return this;
    }

    const anchor = starts[0];
    for (const target of check.unreachableTargets) {
      let c = target.col;
      let r = target.row;
      while (c !== anchor.col || r !== anchor.row) {
        if (Math.abs(anchor.col - c) >= Math.abs(anchor.row - r)) {
          c += anchor.col > c ? 1 : -1;
        } else {
          r += anchor.row > r ? 1 : -1;
        }
        // Only breach indestructible barriers (never overwrite Q or HQ walls)
        for (let dr = 0; dr <= 1; dr++) {
          for (let dc = 0; dc <= 1; dc++) {
            const cc = c + dc;
            const rr = r + dr;
            if (!this.inBounds(cc, rr)) continue;
            const cell = this.buf[rr][cc];
            if (cell === 'S' || cell === 'E' || (!opts.amphibious && cell === 'W')) {
              this.buf[rr][cc] = 'B';
            }
          }
        }
      }
    }
    return this;
  }

  /** Computes the fraction (0..1) of non-empty tiles across the grid. */
  computeCoverage(): number {
    let nonEmpty = 0;
    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        if (this.buf[r][c] !== '.') nonEmpty++;
      }
    }
    return nonEmpty / (this.cols * this.rows);
  }

  build(): readonly string[] {
    return this.buf.map((row) => row.join(''));
  }
}
