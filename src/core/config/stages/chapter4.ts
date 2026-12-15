import { ALL_EQUIPMENT_TYPES } from '../../entities/Pickup.ts';
import type { EnemyType, EquipmentType } from '../../types.ts';
import type {
  EnemyWaveEntry,
  GridPoint,
  InitialPickupSpec,
  LevelDefinition,
} from '../levels.ts';

const GRAND_COLS = 64;
const GRAND_ROWS = 42;

const STANDARD_BASE: GridPoint = { col: 30, row: 40 };
const STANDARD_PLAYER_SPAWNS: Record<1 | 2, GridPoint> = {
  1: { col: 26, row: 40 },
  2: { col: 34, row: 40 },
};

const STANDARD_ENEMY_SPAWNS: readonly GridPoint[] = [
  { col: 0, row: 0 },
  { col: 30, row: 0 },
  { col: 62, row: 0 },
  { col: 0, row: 8 },
  { col: 62, row: 8 },
];

const HIGH_FLANK_ENEMY_SPAWNS: readonly GridPoint[] = [
  { col: 0, row: 0 },
  { col: 30, row: 0 },
  { col: 62, row: 0 },
  { col: 0, row: 6 },
  { col: 62, row: 6 },
];

const MID_FLANK_ENEMY_SPAWNS: readonly GridPoint[] = [
  { col: 0, row: 0 },
  { col: 30, row: 0 },
  { col: 62, row: 0 },
  { col: 0, row: 10 },
  { col: 62, row: 10 },
];

class LocalGridBuilder {
  private readonly cols: number;
  private readonly rows: number;
  private readonly buf: string[][];

  constructor(cols = GRAND_COLS, rows = GRAND_ROWS) {
    this.cols = cols;
    this.rows = rows;
    this.buf = Array.from({ length: rows }, () =>
      Array.from({ length: cols }, () => '.'),
    );
  }

  set(col: number, row: number, ch: string): this {
    if (row >= 0 && row < this.rows && col >= 0 && col < this.cols) {
      this.buf[row][col] = ch;
    }
    return this;
  }

  setMirror(col: number, row: number, ch: string): this {
    this.set(col, row, ch);
    this.set(this.cols - 1 - col, row, ch);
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

  fillMirror(col: number, row: number, w: number, h: number, ch: string): this {
    this.fill(col, row, w, h, ch);
    this.fill(this.cols - col - w, row, w, h, ch);
    return this;
  }

  fillIfEmpty(col: number, row: number, w: number, h: number, ch: string): this {
    for (let r = row; r < row + h; r++) {
      if (r < 0 || r >= this.rows) continue;
      for (let c = col; c < col + w; c++) {
        if (c < 0 || c >= this.cols) continue;
        if (this.buf[r][c] === '.') {
          this.buf[r][c] = ch;
        }
      }
    }
    return this;
  }

  clear(col: number, row: number, w: number, h: number): this {
    return this.fill(col, row, w, h, '.');
  }

  clearMirror(col: number, row: number, w: number, h: number): this {
    return this.fillMirror(col, row, w, h, '.');
  }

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
    }
    return this;
  }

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

  fillEllipse(cx: number, cy: number, rx: number, ry: number, ch: string): this {
    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        const dx = (c - cx) / rx;
        const dy = (r - cy) / ry;
        if (dx * dx + dy * dy <= 1) {
          this.buf[r][c] = ch;
        }
      }
    }
    return this;
  }

  strokeEllipse(
    cx: number,
    cy: number,
    outerRx: number,
    outerRy: number,
    innerRx: number,
    innerRy: number,
    ch: string,
  ): this {
    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        const odx = (c - cx) / outerRx;
        const ody = (r - cy) / outerRy;
        const idx = (c - cx) / innerRx;
        const idy = (r - cy) / innerRy;
        if (odx * odx + ody * ody <= 1 && idx * idx + idy * idy >= 1) {
          this.buf[r][c] = ch;
        }
      }
    }
    return this;
  }

  drawLine(
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    ch: string,
    thickness = 1,
  ): this {
    const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1) * 2;
    const half = Math.floor(thickness / 2);
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const x = Math.round(x0 + (x1 - x0) * t);
      const y = Math.round(y0 + (y1 - y0) * t);
      this.fill(x - half, y - half, thickness, thickness, ch);
    }
    return this;
  }

  stamp(col: number, row: number, lines: readonly string[], transparent = ' '): this {
    for (let r = 0; r < lines.length; r++) {
      const line = lines[r];
      for (let c = 0; c < line.length; c++) {
        const ch = line[c];
        if (ch !== transparent) {
          this.set(col + c, row + r, ch);
        }
      }
    }
    return this;
  }

  /**
   * Places the fortified 2x2 Golden Eagle HQ + forward defensive screen:
   * - Inner ring: ALL 3HP Grey Reinforced Brick ('R')
   * - Top roof cap (row 38): 'R S S R'
   * - Forward defensive screen (rows 34..35) above the clear maneuvering apron
   */
  placeFortifiedHQ(
    baseCol: number,
    baseRow: number,
    includeForwardScreen = true,
  ): this {
    // Clear maneuvering apron around 1P/2P spawns and HQ
    this.clear(baseCol - 5, baseRow - 3, 14, 5);

    if (includeForwardScreen) {
      // Forward layered shield at rows 34..35 (cols 26..37), keeping side lanes at cols 24..25 & 38..39 clear
      this.fill(baseCol - 4, baseRow - 6, 12, 2, 'B');
      this.fill(baseCol - 2, baseRow - 6, 8, 2, 'R');
      this.fill(baseCol, baseRow - 6, 4, 1, 'S');
      this.clear(baseCol - 6, baseRow - 6, 2, 2);
      this.clear(baseCol + 8, baseRow - 6, 2, 2);
    }

    // Inner grey reinforced brick ring ('R')
    this.fill(baseCol - 1, baseRow - 1, 4, 1, 'R');
    this.fill(baseCol - 1, baseRow, 1, 2, 'R');
    this.fill(baseCol + 2, baseRow, 1, 2, 'R');

    // Top roof cap ('R S S R') at row 38
    this.fill(baseCol - 1, baseRow - 2, 1, 1, 'R');
    this.fill(baseCol, baseRow - 2, 2, 1, 'S');
    this.fill(baseCol + 2, baseRow - 2, 1, 1, 'R');

    // 2x2 Golden Eagle HQ
    this.fill(baseCol, baseRow, 2, 2, 'Q');
    return this;
  }

  clearSpawnsWithExits(
    playerSpawns: Record<1 | 2, GridPoint>,
    enemySpawns: readonly GridPoint[],
  ): this {
    this.clear(playerSpawns[1].col, playerSpawns[1].row, 2, 2);
    this.clear(playerSpawns[2].col, playerSpawns[2].row, 2, 2);
    for (const sp of enemySpawns) {
      this.clear(sp.col, sp.row, 2, 2);
      // Guarantee at least one crisp 2x2 exit cell out of every enemy spawn
      if (sp.row === 0) {
        this.clear(sp.col, sp.row + 2, 2, 2);
      } else if (sp.col === 0) {
        this.clear(sp.col + 2, sp.row, 2, 2);
      } else if (sp.col >= this.cols - 2) {
        this.clear(sp.col - 2, sp.row, 2, 2);
      } else {
        this.clear(sp.col, sp.row + 2, 2, 2);
      }
    }
    return this;
  }

  clearPickups(pickups: readonly InitialPickupSpec[]): this {
    for (const p of pickups) {
      this.clear(p.col, p.row, 2, 2);
    }
    return this;
  }

  build(): readonly string[] {
    return this.buf.map((row) => row.join(''));
  }
}

function getDefaultEnemyStats(enemyType: EnemyType): {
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

function makeChapterWave(
  count: number,
  openingNine: readonly EnemyType[],
  themeRoster: readonly EnemyType[],
  opts?: { amphibiousRatio?: number; eliteEvery?: number },
): EnemyWaveEntry[] {
  const wave: EnemyWaveEntry[] = [];
  const classCounts: Record<EnemyType, number> = {
    STANDARD: 0,
    RAPID: 0,
    ASSAULT: 0,
    FLAME: 0,
    DEMOLITION: 0,
    ARMOR_PIERCING: 0,
    MINELAYER: 0,
  };
  const eliteEvery = opts?.eliteEvery ?? 4;
  const amphibiousRatio = opts?.amphibiousRatio ?? 0;
  let eliteEquipIdx = 0;
  let regularEquipIdx = 0;

  for (let i = 0; i < count; i++) {
    const enemyType =
      i < openingNine.length
        ? openingNine[i]
        : themeRoster[(i - openingNine.length) % themeRoster.length];
    const base = getDefaultEnemyStats(enemyType);
    const seen = classCounts[enemyType]++;
    const isElite = (i + 1) % eliteEvery === 0;

    let equipment: EquipmentType | null = null;
    if (amphibiousRatio > 0 && i % 2 === 0) {
      equipment = 'AMPHIBIOUS';
    } else if (isElite) {
      equipment = ALL_EQUIPMENT_TYPES[eliteEquipIdx++ % ALL_EQUIPMENT_TYPES.length];
    } else if (i % 4 === 1) {
      equipment = ALL_EQUIPMENT_TYPES[regularEquipIdx++ % ALL_EQUIPMENT_TYPES.length];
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
 * Stage 31: "31 罗马斗兽场" (OPEN-FEATURED Arena, ~36-40% coverage)
 * Massive oval brick+grey Colosseum ring with 8 radial arched entrances,
 * steel keystone piers, energy torch gates, wide sandy gladiator arena & corner cypress groves!
 */
function buildStage31(enemySpawns: readonly GridPoint[]): readonly string[] {
  const g = new LocalGridBuilder();

  // Outer oval Colosseum masonry (thick brick outer, reinforced grey inner core)
  g.strokeEllipse(31.5, 19.0, 27.8, 15.6, 21.0, 9.8, 'B');
  g.strokeEllipse(31.5, 19.0, 26.2, 14.2, 22.6, 11.2, 'R');

  // 8 dramatic arched entrances cutting cleanly through the oval Colosseum ring
  g.clear(29, 2, 6, 8); // North imperial gate
  g.clear(29, 28, 6, 7); // South gladiator gate
  g.clear(3, 17, 9, 5); // West gate
  g.clear(52, 17, 9, 5); // East gate
  // 4 diagonal arches
  g.drawLine(13, 6, 19, 11, '.', 3);
  g.drawLine(50, 6, 44, 11, '.', 3);
  g.drawLine(13, 32, 19, 27, '.', 3);
  g.drawLine(50, 32, 44, 27, '.', 3);

  // Steel keystone pillars & glowing Energy braziers flanking the 4 cardinal arches
  g.fillMirror(27, 4, 2, 3, 'S');
  g.fillMirror(27, 30, 2, 3, 'S');
  g.fillMirror(6, 15, 2, 2, 'E');
  g.fillMirror(6, 22, 2, 2, 'E');
  g.fillMirror(25, 6, 2, 2, 'E');
  g.fillMirror(14, 10, 2, 2, 'S');
  g.fillMirror(14, 27, 2, 2, 'S');

  // Central arena gladiator podium (compact water moat + snow sand-ring + 4 brick pillars)
  g.strokeEllipse(31.5, 19.0, 7.6, 5.2, 5.2, 3.4, 'I');
  g.strokeEllipse(31.5, 19.0, 5.2, 3.5, 3.0, 2.0, 'W');
  g.fill(29, 17, 6, 5, 'I');
  g.clear(30, 14, 4, 3);
  g.clear(30, 22, 4, 3);
  g.clear(24, 18, 5, 3);
  g.clear(35, 18, 5, 3);
  g.fillMirror(18, 17, 2, 4, 'R');

  // Outer corner cypress gardens (Forest) & imperial courtyard pavilions
  g.fillMirror(1, 2, 10, 6, 'F');
  g.fillMirror(1, 30, 11, 9, 'F');
  g.fillMirror(12, 34, 8, 5, 'I');
  g.fillLayeredMirror(13, 36, 7, 3, 'B', 'R');
  g.fillLayeredMirror(3, 36, 8, 3, 'B', 'R');

  g.placeFortifiedHQ(STANDARD_BASE.col, STANDARD_BASE.row, true);
  g.clearSpawnsWithExits(STANDARD_PLAYER_SPAWNS, enemySpawns);
  return g.build();
}

/**
 * Stage 32: "32 金字塔阶梯" (PIXEL ART PATTERN, dense 74-82%)
 * Giant stepped Pyramid of layered brick, grey reinforced tiers & steel capstone
 * rising across a snow-dune desert flanked by palm oases!
 */
function buildStage32(enemySpawns: readonly GridPoint[]): readonly string[] {
  const g = new LocalGridBuilder();

  // Desert snow-sand backdrop across the entire temple grounds
  g.fill(0, 0, 64, 37, 'I');

  // Flanking desert oases (River pools + lush palm Forests)
  g.fillMirror(1, 10, 6, 12, 'F');
  g.fillMirror(2, 13, 4, 6, 'W');
  g.fillMirror(1, 26, 8, 10, 'F');
  g.fillMirror(2, 31, 5, 4, 'W');
  g.fillMirror(3, 2, 8, 5, 'F');

  // Giant Stepped Pyramid (7 distinct rising tiers from row 31 up to row 4!)
  // Tier 1 (Base): width 48, rows 28..31
  g.fillLayered(8, 28, 48, 4, 'B', 'R');
  // Tier 2: width 40, rows 24..27
  g.fillLayered(12, 24, 40, 4, 'B', 'R');
  // Tier 3: width 32, rows 20..23
  g.fillLayered(16, 20, 32, 4, 'B', 'R');
  // Tier 4: width 24, rows 16..19
  g.fillLayered(20, 16, 24, 4, 'B', 'R');
  // Tier 5: width 16, rows 12..15
  g.fillLayered(24, 12, 16, 4, 'B', 'R');
  // Tier 6 (Upper Steel Chamber): width 10, rows 8..11
  g.fill(27, 8, 10, 4, 'S');
  g.fill(29, 9, 6, 2, 'R');
  // Tier 7 (Apex Capstone): width 4, rows 4..7
  g.fill(30, 4, 4, 4, 'S');
  g.fill(31, 5, 2, 2, 'E');

  // Pyramid interior burial corridors & stepped breach alleys (2-3 half-tiles wide)
  g.clear(30, 20, 4, 12); // Grand south-central entrance shaft
  g.fill(30, 24, 4, 2, 'B'); // Breakable seal door
  g.fill(30, 17, 4, 3, 'E'); // Glowing pharaoh energy sanctum core
  g.clear(22, 22, 20, 2); // Mid burial gallery
  g.clear(14, 26, 36, 2); // Lower temple gallery
  g.clearMirror(18, 28, 3, 4); // Flanking pyramid portals
  g.clearMirror(22, 16, 2, 6); // Vertical stairwells
  g.fillMirror(28, 13, 2, 2, 'E');

  // Outer Sphinx-guard redoubts at southern corners
  g.fillLayeredMirror(11, 34, 10, 4, 'B', 'R');
  g.fillMirror(14, 35, 4, 2, 'S');
  g.fillLayeredMirror(4, 37, 8, 3, 'B', 'R');

  g.placeFortifiedHQ(STANDARD_BASE.col, STANDARD_BASE.row, true);
  g.clearSpawnsWithExits(STANDARD_PLAYER_SPAWNS, enemySpawns);
  return g.build();
}

/**
 * Stage 33: "33 十字能源高速" (OPEN-FEATURED tactical cross, ~35-40% coverage)
 * Four open quadrants divided by glowing Energy-wall expressways meeting
 * at a central octagonal Steel roundabout!
 */
function buildStage33(enemySpawns: readonly GridPoint[]): readonly string[] {
  const g = new LocalGridBuilder();

  // Snow speed-drift center median lanes along the giant cross expressways
  g.fill(2, 18, 60, 2, 'I');
  g.fill(30, 2, 4, 31, 'I');

  // Horizontal Energy-wall expressway dividers (rows 15 & 22)
  g.fill(2, 15, 60, 1, 'E');
  g.fill(2, 22, 60, 1, 'E');
  // Vertical Energy-wall expressway dividers (cols 27 & 36)
  g.fill(27, 2, 1, 31, 'E');
  g.fill(36, 2, 1, 31, 'E');

  // Open expressway entry ramps into all 4 quadrants
  g.clearMirror(9, 15, 5, 1);
  g.clearMirror(9, 22, 5, 1);
  g.clearMirror(19, 15, 4, 1);
  g.clearMirror(19, 22, 4, 1);
  g.clear(27, 7, 1, 5);
  g.clear(36, 7, 1, 5);
  g.clear(27, 25, 1, 5);
  g.clear(36, 25, 1, 5);

  // Clear the central intersection & build the central Steel roundabout
  g.clear(25, 13, 14, 12);
  g.strokeEllipse(31.5, 18.5, 6.4, 4.8, 3.6, 2.5, 'S');
  g.fill(30, 13, 4, 12, 'I');
  g.fill(25, 18, 14, 2, 'I');
  g.fill(30, 17, 4, 4, 'S');
  g.fill(31, 18, 2, 2, 'E');

  // Compact tactical structures inside each of the 4 open quadrants
  // North-West & North-East quadrant tollhouses + ambush woods + flanking canals
  g.fillLayeredMirror(6, 4, 9, 4, 'B', 'R');
  g.fillMirror(17, 5, 7, 6, 'F');
  g.fillMirror(3, 11, 6, 3, 'W');
  g.fillMirror(14, 11, 4, 2, 'S');

  // South-West & South-East quadrant service bunkers + roadside parks
  g.fillLayeredMirror(6, 25, 9, 4, 'B', 'R');
  g.fillMirror(17, 24, 7, 6, 'F');
  g.fillMirror(3, 31, 7, 3, 'W');
  g.fillLayeredMirror(13, 34, 9, 3, 'B', 'R');
  g.fillLayeredMirror(3, 36, 8, 3, 'B', 'R');

  g.placeFortifiedHQ(STANDARD_BASE.col, STANDARD_BASE.row, true);
  g.clearSpawnsWithExits(STANDARD_PLAYER_SPAWNS, enemySpawns);
  return g.build();
}

/**
 * Stage 34: "34 电磁囚笼" (Ultra-dense 75-84%)
 * High-security Energy-wall & brick grid prison with tight breakable cell doors,
 * steel guard towers, snow cooling ducts & drainage canals!
 */
function buildStage34(enemySpawns: readonly GridPoint[]): readonly string[] {
  const g = new LocalGridBuilder();

  // Base prison floor: alternating Snow cooling yards & Forest overgrown outer yards
  g.fill(1, 1, 62, 36, 'I');
  g.fillMirror(1, 11, 10, 23, 'F');
  g.fill(22, 12, 20, 13, 'F');

  // Prison drainage canals along left & right security trenches
  g.fillMirror(11, 16, 3, 8, 'W');
  g.fill(28, 2, 8, 2, 'W');

  // 4x3 Matrix of Electromagnetic Prison Cells
  const cellCols = [4, 18, 34, 48];
  const cellRows = [4, 14, 24];
  for (const cx of cellCols) {
    for (const cy of cellRows) {
      g.fill(cx, cy, 12, 1, 'E');
      g.fill(cx, cy + 7, 12, 1, 'E');
      g.fill(cx, cy, 1, 8, 'E');
      g.fill(cx + 11, cy, 1, 8, 'E');

      g.set(cx, cy, 'S');
      g.set(cx + 11, cy, 'S');
      g.set(cx, cy + 7, 'S');
      g.set(cx + 11, cy + 7, 'S');

      // Breakable 4-wide Brick+Grey cell doors on all 4 sides
      g.fill(cx + 4, cy, 4, 1, 'B');
      g.fill(cx + 4, cy + 7, 4, 1, 'B');
      g.fill(cx, cy + 3, 1, 2, 'R');
      g.fill(cx + 11, cy + 3, 1, 2, 'R');

      // Interior cell masonry bunker (brick+grey core)
      g.fillLayered(cx + 3, cy + 2, 6, 4, 'B', 'R');
    }
  }

  // Open 2-wide walkable Snow prison walkways between cell blocks
  g.fill(16, 2, 2, 32, 'I');
  g.fill(46, 2, 2, 32, 'I');
  g.fill(30, 5, 4, 29, 'I');
  g.fill(2, 12, 60, 2, 'I');
  g.fill(2, 22, 60, 2, 'I');

  // Northern & southern prison guard barracks
  g.fillLayeredMirror(5, 1, 10, 2, 'B', 'R');
  g.fillLayeredMirror(3, 34, 11, 4, 'B', 'R');
  g.fillLayeredMirror(16, 35, 8, 3, 'B', 'R');
  g.fillMirror(3, 39, 12, 2, 'F');

  g.placeFortifiedHQ(STANDARD_BASE.col, STANDARD_BASE.row, true);
  g.clearSpawnsWithExits(STANDARD_PLAYER_SPAWNS, enemySpawns);
  return g.build();
}

/**
 * Stage 35: "35 中国结" (PIXEL ART PATTERN, dense 74-82%)
 * Intricate interlocking Chinese Knot crafted from red brick cords, grey cores,
 * steel crossings, snow courtyard & river/forest ornamental tassels!
 */
function buildStage35(enemySpawns: readonly GridPoint[]): readonly string[] {
  const g = new LocalGridBuilder();

  // Tranquil courtyard Snow background & jade Forest corner gardens
  g.fill(2, 2, 60, 34, 'I');
  g.fillMirror(1, 2, 11, 10, 'F');
  g.fillMirror(1, 24, 12, 14, 'F');
  // Lotus ponds tucked inside the garden corners
  g.fillMirror(3, 13, 6, 9, 'W');
  g.fillMirror(14, 34, 8, 4, 'F');

  // Top hanging cord loop (rows 2..7, centered)
  g.strokeEllipse(31.5, 5.0, 6.0, 3.0, 3.2, 1.4, 'B');
  g.strokeEllipse(31.5, 5.0, 5.0, 2.3, 4.0, 1.8, 'R');
  g.clear(29, 4, 6, 2);

  // Central Interlocking Diamond Lattice (Pan Chang Chinese Knot!)
  // Outer diamond frame (layered B outer, R inner)
  const drawDiamond = (cx: number, cy: number, rx: number, ry: number, ch: string, thick: number) => {
    g.drawLine(cx, cy - ry, cx + rx, cy, ch, thick);
    g.drawLine(cx + rx, cy, cx, cy + ry, ch, thick);
    g.drawLine(cx, cy + ry, cx - rx, cy, ch, thick);
    g.drawLine(cx - rx, cy, cx, cy - ry, ch, thick);
  };

  drawDiamond(31, 18, 17, 11, 'B', 3);
  drawDiamond(31, 18, 17, 11, 'R', 1);
  drawDiamond(31, 18, 11, 7, 'B', 3);
  drawDiamond(31, 18, 11, 7, 'R', 1);
  drawDiamond(31, 18, 5, 3, 'B', 2);

  // Woven interior lattice ribs + Steel knot crossings + glowing Energy center jewel
  g.drawLine(23, 13, 39, 23, 'B', 2);
  g.drawLine(39, 13, 23, 23, 'B', 2);
  g.fill(30, 17, 4, 3, 'E');
  g.fill(30, 7, 4, 2, 'S');
  g.fill(30, 28, 4, 2, 'S');
  g.fillMirror(14, 17, 3, 3, 'S');
  g.fillMirror(22, 12, 2, 2, 'R');
  g.fillMirror(22, 23, 2, 2, 'R');

  // Side decorative ear-loops (left & right of the main diamond!)
  g.strokeEllipse(12.5, 18.0, 4.5, 5.0, 2.2, 2.6, 'B');
  g.strokeEllipse(50.5, 18.0, 4.5, 5.0, 2.2, 2.6, 'B');
  g.fillMirror(10, 17, 2, 2, 'E');

  // Hanging silk tassels descending below the knot
  g.fillMirror(22, 29, 3, 6, 'B');
  g.fillMirror(23, 30, 1, 4, 'R');
  g.fillMirror(16, 26, 2, 8, 'F');
  g.fillLayeredMirror(3, 36, 9, 3, 'B', 'R');

  // Clean navigable 2-wide pathways through the knot rings
  g.clear(30, 9, 4, 4);
  g.clear(30, 24, 4, 4);
  g.clearMirror(18, 17, 3, 3);

  g.placeFortifiedHQ(STANDARD_BASE.col, STANDARD_BASE.row, true);
  g.clearSpawnsWithExits(STANDARD_PLAYER_SPAWNS, enemySpawns);
  return g.build();
}

/**
 * Stage 36: "36 南北双生态" (ASYMMETRIC SPLIT, dense 76-84%)
 * Northern half: dense snow + steel + energy arctic fortress.
 * Southern half: dense wildfire pine jungle + red-brick ranger forts,
 * divided by an east-west frozen river border with 4 fortified bridges!
 */
function buildStage36(enemySpawns: readonly GridPoint[]): readonly string[] {
  const g = new LocalGridBuilder();

  // === NORTHERN ARCTIC FORTRESS (rows 0..16) ===
  g.fill(0, 0, 64, 17, 'I');
  g.fillMirror(4, 2, 8, 3, 'S');
  g.fillLayeredMirror(14, 2, 10, 3, 'R', 'S');
  g.fill(26, 3, 12, 3, 'S');
  g.fill(29, 4, 6, 1, 'E');

  g.fillMirror(3, 7, 7, 3, 'R');
  g.fillMirror(13, 7, 2, 7, 'E');
  g.fillLayeredMirror(18, 7, 8, 4, 'R', 'S');
  g.fill(28, 8, 8, 3, 'R');
  g.fillMirror(6, 12, 6, 3, 'S');
  g.fillLayeredMirror(17, 13, 9, 3, 'B', 'R');
  g.fill(28, 13, 8, 2, 'E');

  // === DIVIDING RIVER BORDER (rows 17..19) with 4 fortified crossings ===
  g.fill(0, 17, 64, 3, 'W');
  g.clearMirror(8, 17, 4, 3);
  g.clearMirror(22, 17, 4, 3);
  g.clear(30, 17, 4, 3);

  // === SOUTHERN WILDFIRE PINE JUNGLE (rows 20..39) ===
  g.fill(0, 20, 64, 19, 'F');
  g.fillLayeredMirror(2, 21, 9, 4, 'B', 'R');
  g.fillLayeredMirror(14, 21, 9, 4, 'B', 'R');
  g.fillLayered(26, 21, 12, 4, 'B', 'R');
  g.clear(30, 21, 4, 4); // central jungle clearing

  g.fillLayeredMirror(4, 27, 8, 4, 'B', 'R');
  g.fillLayeredMirror(16, 27, 8, 4, 'B', 'R');
  g.fillLayered(27, 27, 10, 4, 'B', 'R');

  g.fillLayeredMirror(2, 33, 10, 4, 'B', 'R');
  g.fillLayeredMirror(15, 34, 8, 3, 'B', 'R');
  g.fillMirror(4, 38, 10, 3, 'F');
  g.fillMirror(16, 38, 8, 3, 'B');

  // Winding jungle ambush trails (2-3 half-tiles)
  g.clearMirror(12, 20, 2, 16);
  g.clearMirror(24, 20, 2, 14);
  g.clear(2, 25, 60, 2);

  g.placeFortifiedHQ(STANDARD_BASE.col, STANDARD_BASE.row, true);
  g.clearSpawnsWithExits(STANDARD_PLAYER_SPAWNS, enemySpawns);
  return g.build();
}

/**
 * Stage 37: "37 狙击长廊" (Dense 74-82%)
 * Six long vertical high-tension sniper lanes divided by Energy & Steel walls
 * with staggered brick/grey cross-gates, snow sprint strips & forest blinds!
 */
function buildStage37(enemySpawns: readonly GridPoint[]): readonly string[] {
  const g = new LocalGridBuilder();

  // Fill lane interiors with alternating Snow sniper alleys & Forest ambush cover
  g.fill(1, 1, 62, 36, 'I');
  g.fillMirror(2, 12, 8, 12, 'F');
  g.fillMirror(22, 8, 8, 10, 'F');
  g.fill(22, 22, 20, 8, 'F');

  // 5 tall vertical lane dividers creating 6 distinct vertical sniper corridors!
  g.fillMirror(10, 3, 2, 29, 'S');
  g.fillMirror(20, 3, 2, 29, 'E');
  g.fill(31, 4, 2, 28, 'E');
  g.fill(30, 12, 4, 4, 'S');
  g.fill(30, 22, 4, 4, 'S');

  // Cross-corridor walkable Snow transfer openings cut cleanly through the 5 dividers
  for (const row of [9, 18, 27]) {
    g.fillMirror(10, row, 2, 3, 'I');
    g.fillMirror(20, row, 2, 3, 'I');
    g.fill(30, row, 4, 3, 'I');
  }

  // Lateral river drainage ditches tucked across lanes 2 & 5 (narrow bridgeable hazards)
  g.fillMirror(12, 15, 8, 2, 'W');
  g.fillMirror(15, 15, 2, 2, 'I');

  // Staggered Brick+Grey cross-gates & sniper bunkers inside all 6 lanes
  const laneStarts = [2, 12, 22, 34, 44, 54];
  for (let i = 0; i < laneStarts.length; i++) {
    const lx = laneStarts[i];
    const offset = (i % 2) * 3;
    g.fillLayered(lx, 4 + offset, 8, 3, 'B', 'R');
    g.fillLayered(lx, 12 + offset, 8, 3, 'B', 'R');
    g.fillLayered(lx, 21 + offset, 8, 3, 'B', 'R');
    g.fillLayered(lx, 29, 8, 3, 'B', 'R');
    // Narrow 2-tile sniper slit through each gate!
    g.fill(lx + 3, 12 + offset, 2, 3, 'I');
  }

  // Southern flank bastions
  g.fillLayeredMirror(3, 35, 9, 4, 'B', 'R');
  g.fillLayeredMirror(14, 35, 9, 4, 'B', 'R');

  g.placeFortifiedHQ(STANDARD_BASE.col, STANDARD_BASE.row, true);
  g.clearSpawnsWithExits(STANDARD_PLAYER_SPAWNS, enemySpawns);
  return g.build();
}

/**
 * Stage 38: "38 环岛水城" (WATER-HEAVY, dense 76-84% + 2 AMPHIBIOUS crates + 50% amphibious enemies)
 * Concentric circular water rings & 4-spoke brick causeways radiating from a central
 * steel+energy island fortress!
 */
const STAGE_38_PICKUPS: readonly InitialPickupSpec[] = [
  { kind: 'AMPHIBIOUS', col: 22, row: 40, ttl: null },
  { kind: 'AMPHIBIOUS', col: 40, row: 40, ttl: null },
];

function buildStage38(enemySpawns: readonly GridPoint[]): readonly string[] {
  const g = new LocalGridBuilder();

  // Outer coastal Forest & Snow shoreline
  g.fill(0, 0, 64, 36, 'F');
  g.fill(6, 3, 52, 30, 'I');

  // 3 Concentric River Moat Rings around center (31.5, 18.0)!
  // Outer River Ring
  g.strokeEllipse(31.5, 18.0, 29.0, 16.5, 22.5, 12.5, 'W');
  // Middle Brick+Grey+Forest Ring Island
  g.strokeEllipse(31.5, 18.0, 22.4, 12.4, 16.5, 9.0, 'B');
  g.strokeEllipse(31.5, 18.0, 20.5, 11.2, 18.2, 10.0, 'R');
  // Inner River Ring
  g.strokeEllipse(31.5, 18.0, 16.4, 8.9, 10.2, 5.6, 'W');
  // Central Citadel Island (Snow plaza + Steel & Energy core)
  g.fillEllipse(31.5, 18.0, 10.1, 5.5, 'I');
  g.strokeEllipse(31.5, 18.0, 8.5, 4.6, 5.5, 2.8, 'B');
  g.fill(28, 16, 8, 4, 'S');
  g.fill(30, 17, 4, 2, 'E');

  // 4-Spoke Brick Causeways (North, South, West, East) crossing EVERY water ring cleanly!
  // North & South spokes (cols 29..34, center open lane cols 30..33 with brick parapets)
  g.fill(28, 2, 8, 32, 'B');
  g.clear(30, 2, 4, 13);
  g.clear(30, 21, 4, 13);
  // West & East spokes (rows 16..20, center open lane rows 17..19 with brick parapets)
  g.fill(2, 15, 60, 6, 'B');
  g.clear(2, 17, 25, 3);
  g.clear(37, 17, 25, 3);

  // Diagonal breakable shortcuts through the middle masonry ring island
  g.fillMirror(14, 10, 4, 3, 'F');
  g.fillMirror(14, 24, 4, 3, 'F');
  g.clearMirror(18, 9, 3, 3);
  g.clearMirror(18, 25, 3, 3);

  // Re-assert central island Steel & Energy citadel (with open entrances on all 4 spokes)
  g.fill(27, 15, 10, 6, 'R');
  g.clear(30, 15, 4, 6);
  g.clear(27, 17, 10, 2);
  g.fillMirror(27, 15, 2, 2, 'S');
  g.fillMirror(27, 19, 2, 2, 'S');
  g.fill(31, 17, 2, 2, 'E');
  // Glowing Energy lighthouse beacons along the 4 causeway approaches
  g.fillMirror(28, 12, 2, 2, 'E');
  g.fillMirror(28, 23, 2, 2, 'E');
  g.fillMirror(21, 15, 2, 2, 'E');
  g.fillMirror(21, 20, 2, 2, 'E');

  // Southern coastal embankments & clear pickup pads for 2 AMPHIBIOUS crates
  g.fillLayeredMirror(2, 35, 10, 4, 'B', 'R');
  g.fillLayeredMirror(14, 35, 7, 3, 'B', 'R');
  g.clearMirror(21, 38, 4, 4);

  g.placeFortifiedHQ(STANDARD_BASE.col, STANDARD_BASE.row, true);
  g.clearSpawnsWithExits(STANDARD_PLAYER_SPAWNS, enemySpawns);
  g.clearPickups(STAGE_38_PICKUPS);
  return g.build();
}

/**
 * Stage 39: "39 钢铁迷阵" (Ultra-dense 78-86%)
 * Interlocking L-block Steel & Grey-Brick urban labyrinth with tight alleys,
 * breakable red-brick alley barricades, energy barriers & urban park groves!
 */
function buildStage39(enemySpawns: readonly GridPoint[]): readonly string[] {
  const g = new LocalGridBuilder();

  // Urban snow avenues & hidden forest parks
  g.fill(1, 2, 62, 34, 'I');
  g.fillMirror(2, 13, 10, 10, 'F');
  g.fill(24, 15, 16, 10, 'F');
  g.fillMirror(3, 28, 9, 6, 'F');

  // Urban flank canals
  g.fillMirror(14, 17, 4, 6, 'W');

  // Interlocking L-blocks of Steel ('S') & Grey Reinforced Brick ('R') across the grid
  const drawLBlockMirror = (
    col: number,
    row: number,
    w: number,
    h: number,
    core: string,
    arm: string,
  ) => {
    g.fillMirror(col, row, w, 2, core);
    g.fillMirror(col, row, 2, h, arm);
  };

  // Row band 1 (rows 3..10)
  drawLBlockMirror(4, 3, 8, 6, 'S', 'R');
  drawLBlockMirror(15, 3, 9, 6, 'R', 'S');
  g.fill(27, 3, 10, 2, 'S');
  g.fill(27, 5, 2, 5, 'R');
  g.fill(35, 5, 2, 5, 'R');
  g.fill(29, 7, 6, 2, 'E');

  // Row band 2 (rows 11..19)
  drawLBlockMirror(3, 11, 9, 6, 'R', 'S');
  drawLBlockMirror(19, 11, 8, 6, 'S', 'R');
  g.fill(29, 12, 6, 4, 'R');
  g.fill(30, 13, 4, 2, 'S');

  // Row band 3 (rows 20..27)
  drawLBlockMirror(5, 20, 9, 6, 'S', 'R');
  drawLBlockMirror(17, 21, 9, 5, 'R', 'S');
  g.fill(27, 20, 10, 2, 'E');
  g.fillLayered(28, 23, 8, 4, 'B', 'R');

  // Row band 4 (rows 28..35)
  drawLBlockMirror(3, 29, 9, 5, 'R', 'S');
  drawLBlockMirror(15, 29, 9, 5, 'S', 'R');

  // Dense breakable red-brick barricades plugging interior pockets
  g.fillLayeredMirror(8, 6, 5, 3, 'B', 'R');
  g.fillLayeredMirror(19, 6, 6, 3, 'B', 'R');
  g.fillLayeredMirror(7, 14, 5, 3, 'B', 'R');
  g.fillLayeredMirror(22, 15, 5, 3, 'B', 'R');
  g.fillLayeredMirror(9, 23, 6, 3, 'B', 'R');
  g.fillLayeredMirror(20, 26, 5, 3, 'B', 'R');
  g.fillLayeredMirror(4, 36, 10, 3, 'B', 'R');
  g.fillLayeredMirror(16, 36, 7, 3, 'B', 'R');

  // Guarantee crisp 2-half-tile walkable Snow urban avenues linking all sectors
  g.fillMirror(12, 2, 2, 34, 'I');
  g.fillMirror(25, 2, 2, 32, 'I');
  g.fill(2, 9, 60, 2, 'I');
  g.fill(2, 18, 60, 2, 'I');
  g.fill(2, 27, 60, 2, 'I');
  g.fillMirror(3, 39, 14, 2, 'F');

  g.placeFortifiedHQ(STANDARD_BASE.col, STANDARD_BASE.row, true);
  g.clearSpawnsWithExits(STANDARD_PLAYER_SPAWNS, enemySpawns);
  return g.build();
}

/**
 * Stage 40: "40 量子矩阵" (CHAPTER 4 BOSS, dense 76-84%)
 * Futuristic glowing Energy-wall circuit-board matrix packed with steel CPU nodes,
 * superconducting snow conduits, liquid-cooling river heat-sinks & elite waves!
 */
function buildStage40(enemySpawns: readonly GridPoint[]): readonly string[] {
  const g = new LocalGridBuilder();

  // Superconductor Snow PCB substrate + bio-silicon Forest corner pads
  g.fill(2, 2, 60, 33, 'I');
  g.fillMirror(1, 12, 7, 13, 'F');
  g.fillMirror(1, 29, 11, 8, 'F');

  // Liquid-cooling River heat-sinks flanking the central Quantum CPU
  g.fillMirror(10, 14, 4, 10, 'W');
  g.fillMirror(10, 18, 4, 2, 'B'); // coolant bridge

  // Horizontal & Vertical glowing Energy-wall ('E') PCB circuit buses!
  g.fillMirror(4, 5, 20, 2, 'E');
  g.fillMirror(4, 10, 14, 2, 'E');
  g.fillMirror(16, 10, 2, 16, 'E');
  g.fillMirror(4, 26, 20, 2, 'E');
  g.fill(26, 4, 12, 2, 'E');
  g.fill(26, 30, 12, 2, 'E');

  // Clean circuit via-gates (2-3 half-tile open passages + breakable brick resistors)
  g.clearMirror(11, 5, 3, 2);
  g.clearMirror(11, 26, 3, 2);
  g.clearMirror(16, 16, 2, 4);
  g.clear(30, 4, 4, 2);
  g.clear(30, 30, 4, 2);

  // Central Quantum CPU Core (cols 22..41, rows 11..25)
  g.fill(22, 11, 20, 15, 'R');
  g.clear(24, 13, 16, 11);
  g.fill(24, 13, 16, 11, 'I');
  // CPU corner steel pins
  g.fillMirror(22, 11, 3, 3, 'S');
  g.fillMirror(22, 23, 3, 3, 'S');
  // Inner Quantum Core processor
  g.fill(27, 15, 10, 7, 'S');
  g.fill(29, 17, 6, 3, 'E');
  // Open 4-way CPU data buses
  g.clear(30, 11, 4, 4);
  g.clear(30, 22, 4, 4);
  g.clear(22, 17, 5, 3);
  g.clear(37, 17, 5, 3);

  // Capacitor chip banks (layered B+R blocks packed into circuit quadrants)
  g.fillLayeredMirror(4, 2, 8, 2, 'B', 'R');
  g.fillLayeredMirror(16, 2, 8, 2, 'B', 'R');
  g.fillLayeredMirror(5, 7, 9, 2, 'B', 'R');
  g.fillLayeredMirror(19, 7, 6, 3, 'B', 'R');
  g.fillLayeredMirror(3, 14, 5, 4, 'B', 'R');
  g.fillLayeredMirror(3, 20, 5, 4, 'B', 'R');
  g.fillLayeredMirror(5, 29, 10, 4, 'B', 'R');
  g.fillLayeredMirror(17, 29, 7, 4, 'B', 'R');
  g.fillLayeredMirror(4, 35, 10, 3, 'B', 'R');
  g.fillLayeredMirror(16, 35, 8, 3, 'B', 'R');

  g.placeFortifiedHQ(STANDARD_BASE.col, STANDARD_BASE.row, true);
  g.clearSpawnsWithExits(STANDARD_PLAYER_SPAWNS, enemySpawns);
  return g.build();
}

export const CHAPTER_4_STAGES: readonly LevelDefinition[] = [
  {
    id: 'stage-31',
    name: '31 罗马斗兽场',
    description:
      '【开阔特色】巨型椭圆形红灰砖拱门斗兽场：八道拱廊直通中央角斗沙场，多路穿插近距离装甲对决！',
    cols: GRAND_COLS,
    rows: GRAND_ROWS,
    grid: buildStage31(STANDARD_ENEMY_SPAWNS),
    baseGrid: STANDARD_BASE,
    playerSpawns: STANDARD_PLAYER_SPAWNS,
    enemySpawns: STANDARD_ENEMY_SPAWNS,
    maxActiveEnemies: 9,
    enemyWave: makeChapterWave(
      36,
      ['ASSAULT', 'RAPID', 'ARMOR_PIERCING', 'STANDARD', 'FLAME', 'DEMOLITION', 'MINELAYER', 'ASSAULT', 'RAPID'],
      ['ASSAULT', 'RAPID', 'ARMOR_PIERCING', 'DEMOLITION', 'FLAME', 'ASSAULT', 'MINELAYER', 'STANDARD'],
    ),
    initialPickups: [],
  },
  {
    id: 'stage-32',
    name: '32 金字塔阶梯',
    description:
      '【像素奇观】七层阶梯金字塔耸立沙海，两侧绿洲泉水相映：逐层破砖登顶，攻克法老钢板与能量圣殿！',
    cols: GRAND_COLS,
    rows: GRAND_ROWS,
    grid: buildStage32(HIGH_FLANK_ENEMY_SPAWNS),
    baseGrid: STANDARD_BASE,
    playerSpawns: STANDARD_PLAYER_SPAWNS,
    enemySpawns: HIGH_FLANK_ENEMY_SPAWNS,
    maxActiveEnemies: 9,
    enemyWave: makeChapterWave(
      37,
      ['DEMOLITION', 'ARMOR_PIERCING', 'FLAME', 'ASSAULT', 'STANDARD', 'RAPID', 'MINELAYER', 'DEMOLITION', 'ARMOR_PIERCING'],
      ['DEMOLITION', 'ARMOR_PIERCING', 'FLAME', 'ASSAULT', 'RAPID', 'DEMOLITION', 'MINELAYER', 'STANDARD'],
    ),
    initialPickups: [],
  },
  {
    id: 'stage-33',
    name: '33 十字能源高速',
    description:
      '【开阔特色】四象限开阔战区被蓝晶能量高速纵横切分，中央八角钢板环岛成为兵家必争的火力枢纽！',
    cols: GRAND_COLS,
    rows: GRAND_ROWS,
    grid: buildStage33(HIGH_FLANK_ENEMY_SPAWNS),
    baseGrid: STANDARD_BASE,
    playerSpawns: STANDARD_PLAYER_SPAWNS,
    enemySpawns: HIGH_FLANK_ENEMY_SPAWNS,
    maxActiveEnemies: 9,
    enemyWave: makeChapterWave(
      38,
      ['RAPID', 'ASSAULT', 'ARMOR_PIERCING', 'STANDARD', 'FLAME', 'MINELAYER', 'DEMOLITION', 'RAPID', 'ASSAULT'],
      ['RAPID', 'ASSAULT', 'ARMOR_PIERCING', 'RAPID', 'FLAME', 'DEMOLITION', 'MINELAYER', 'STANDARD'],
    ),
    initialPickups: [],
  },
  {
    id: 'stage-34',
    name: '34 电磁囚笼',
    description:
      '高密度 4×3 电磁能量墙监狱矩阵：牢房四面砖门皆可爆破突围，窄巷布雷与喷火围剿危机四伏！',
    cols: GRAND_COLS,
    rows: GRAND_ROWS,
    grid: buildStage34(MID_FLANK_ENEMY_SPAWNS),
    baseGrid: STANDARD_BASE,
    playerSpawns: STANDARD_PLAYER_SPAWNS,
    enemySpawns: MID_FLANK_ENEMY_SPAWNS,
    maxActiveEnemies: 9,
    enemyWave: makeChapterWave(
      39,
      ['MINELAYER', 'FLAME', 'DEMOLITION', 'ASSAULT', 'STANDARD', 'RAPID', 'ARMOR_PIERCING', 'MINELAYER', 'FLAME'],
      ['MINELAYER', 'FLAME', 'DEMOLITION', 'ASSAULT', 'ARMOR_PIERCING', 'MINELAYER', 'RAPID', 'STANDARD'],
    ),
    initialPickups: [],
  },
  {
    id: 'stage-35',
    name: '35 中国结',
    description:
      '【像素奇观】红砖灰芯交织而成的盘长中国结大阵：菱形结眼暗藏钢枢，穿插结廊迎击八方精锐！',
    cols: GRAND_COLS,
    rows: GRAND_ROWS,
    grid: buildStage35(STANDARD_ENEMY_SPAWNS),
    baseGrid: STANDARD_BASE,
    playerSpawns: STANDARD_PLAYER_SPAWNS,
    enemySpawns: STANDARD_ENEMY_SPAWNS,
    maxActiveEnemies: 9,
    enemyWave: makeChapterWave(
      40,
      ['ASSAULT', 'FLAME', 'RAPID', 'STANDARD', 'DEMOLITION', 'ARMOR_PIERCING', 'MINELAYER', 'FLAME', 'ASSAULT'],
      ['ASSAULT', 'FLAME', 'RAPID', 'DEMOLITION', 'ARMOR_PIERCING', 'MINELAYER', 'ASSAULT', 'STANDARD'],
    ),
    initialPickups: [],
  },
  {
    id: 'stage-36',
    name: '36 南北双生态',
    description:
      '冰火两重天不对称战局：北岸极寒雪原钢铁堡垒森严，南岸连片松林烈火蔓延，五桥河界寸土必争！',
    cols: GRAND_COLS,
    rows: GRAND_ROWS,
    grid: buildStage36(HIGH_FLANK_ENEMY_SPAWNS),
    baseGrid: STANDARD_BASE,
    playerSpawns: STANDARD_PLAYER_SPAWNS,
    enemySpawns: HIGH_FLANK_ENEMY_SPAWNS,
    maxActiveEnemies: 10,
    enemyWave: makeChapterWave(
      40,
      ['FLAME', 'MINELAYER', 'ARMOR_PIERCING', 'ASSAULT', 'STANDARD', 'RAPID', 'DEMOLITION', 'FLAME', 'MINELAYER'],
      ['FLAME', 'MINELAYER', 'ARMOR_PIERCING', 'DEMOLITION', 'ASSAULT', 'FLAME', 'RAPID', 'STANDARD'],
    ),
    initialPickups: [],
  },
  {
    id: 'stage-37',
    name: '37 狙击长廊',
    description:
      '六条超长纵向能量钢板狙击巷道：重甲穿甲坦隔墙对狙，巧用残砖掩体与横向联络口完成反杀！',
    cols: GRAND_COLS,
    rows: GRAND_ROWS,
    grid: buildStage37(HIGH_FLANK_ENEMY_SPAWNS),
    baseGrid: STANDARD_BASE,
    playerSpawns: STANDARD_PLAYER_SPAWNS,
    enemySpawns: HIGH_FLANK_ENEMY_SPAWNS,
    maxActiveEnemies: 10,
    enemyWave: makeChapterWave(
      41,
      ['ARMOR_PIERCING', 'ASSAULT', 'DEMOLITION', 'STANDARD', 'RAPID', 'FLAME', 'MINELAYER', 'ARMOR_PIERCING', 'ASSAULT'],
      ['ARMOR_PIERCING', 'ASSAULT', 'DEMOLITION', 'ARMOR_PIERCING', 'RAPID', 'FLAME', 'MINELAYER', 'STANDARD'],
    ),
    initialPickups: [],
  },
  {
    id: 'stage-38',
    name: '38 环岛水城',
    description:
      '多层同心环河与十字砖堤水城：总部旁配发双份渡水装备，直面半数两栖敌军的跨水包抄奇袭！',
    cols: GRAND_COLS,
    rows: GRAND_ROWS,
    grid: buildStage38(STANDARD_ENEMY_SPAWNS),
    baseGrid: STANDARD_BASE,
    playerSpawns: STANDARD_PLAYER_SPAWNS,
    enemySpawns: STANDARD_ENEMY_SPAWNS,
    maxActiveEnemies: 10,
    enemyWave: makeChapterWave(
      42,
      ['RAPID', 'ASSAULT', 'FLAME', 'STANDARD', 'DEMOLITION', 'ARMOR_PIERCING', 'MINELAYER', 'RAPID', 'ASSAULT'],
      ['RAPID', 'ASSAULT', 'FLAME', 'ARMOR_PIERCING', 'DEMOLITION', 'MINELAYER', 'RAPID', 'STANDARD'],
      { amphibiousRatio: 0.5 },
    ),
    initialPickups: STAGE_38_PICKUPS,
  },
  {
    id: 'stage-39',
    name: '39 钢铁迷阵',
    description:
      '超高密度 L 型钢板与灰砖交错都市迷阵：步步皆为窄巷拐角，重炮爆破与地雷伏击考验极致走位！',
    cols: GRAND_COLS,
    rows: GRAND_ROWS,
    grid: buildStage39(MID_FLANK_ENEMY_SPAWNS),
    baseGrid: STANDARD_BASE,
    playerSpawns: STANDARD_PLAYER_SPAWNS,
    enemySpawns: MID_FLANK_ENEMY_SPAWNS,
    maxActiveEnemies: 10,
    enemyWave: makeChapterWave(
      43,
      ['DEMOLITION', 'ARMOR_PIERCING', 'MINELAYER', 'ASSAULT', 'STANDARD', 'FLAME', 'RAPID', 'DEMOLITION', 'ARMOR_PIERCING'],
      ['DEMOLITION', 'ARMOR_PIERCING', 'MINELAYER', 'ASSAULT', 'FLAME', 'DEMOLITION', 'RAPID', 'STANDARD'],
    ),
    initialPickups: [],
  },
  {
    id: 'stage-40',
    name: '40 量子矩阵',
    description:
      '【第四章 BOSS】科幻电路板能量总线与中央钢核量子矩阵：44 辆高精锐重甲编队沿超导雪道全面压境！',
    cols: GRAND_COLS,
    rows: GRAND_ROWS,
    grid: buildStage40(STANDARD_ENEMY_SPAWNS),
    baseGrid: STANDARD_BASE,
    playerSpawns: STANDARD_PLAYER_SPAWNS,
    enemySpawns: STANDARD_ENEMY_SPAWNS,
    maxActiveEnemies: 10,
    enemyWave: makeChapterWave(
      44,
      ['ARMOR_PIERCING', 'DEMOLITION', 'ASSAULT', 'FLAME', 'MINELAYER', 'RAPID', 'STANDARD', 'ARMOR_PIERCING', 'DEMOLITION'],
      ['ARMOR_PIERCING', 'DEMOLITION', 'ASSAULT', 'FLAME', 'ARMOR_PIERCING', 'MINELAYER', 'RAPID', 'STANDARD'],
      { eliteEvery: 3 },
    ),
    initialPickups: [],
  },
];
