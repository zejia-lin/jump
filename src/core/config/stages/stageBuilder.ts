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
