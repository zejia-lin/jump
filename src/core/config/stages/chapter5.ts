import { ALL_EQUIPMENT_TYPES } from '../../entities/Pickup.ts';
import type { EnemyType, EquipmentType } from '../../types.ts';
import type {
  EnemyWaveEntry,
  GridPoint,
  InitialPickupSpec,
  LevelDefinition,
} from '../levels.ts';
import { StageBuilder } from './stageBuilder.ts';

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
    } else if (w >= 3 && h >= 3) {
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

  placeFortifiedHQ(
    baseCol: number,
    baseRow: number,
    includeForwardScreen = true,
  ): this {
    this.clear(baseCol - 5, baseRow - 3, 14, 5);

    if (includeForwardScreen) {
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
 * Stage 41: "41 2004 纪念阵" (PIXEL ART PATTERN, dense 74-82%)
 * Unmistakable giant block digits "2 0 0 4" spelled cleanly across the battlefield
 * in red+grey layered brick surrounded by snow celebration carpet & pine forest!
 */
function buildStage41(enemySpawns: readonly GridPoint[]): readonly string[] {
  const g = new LocalGridBuilder();

  // Celebration snow backdrop & lush northern/southern pine borders
  g.fill(2, 6, 60, 24, 'I');
  g.fill(4, 1, 56, 5, 'F');
  g.fill(2, 31, 60, 7, 'F');
  // Twin ceremonial river pools flanking the pedestal
  g.fillMirror(2, 31, 8, 3, 'W');

  // Helper to paint thick 3-tile embossed red+grey strokes for giant digits
  const strokeH = (c: number, r: number, w: number) => {
    g.fill(c, r, w, 3, 'B');
    g.fill(c + 1, r + 1, w - 2, 1, 'R');
  };
  const strokeV = (c: number, r: number, h: number) => {
    g.fill(c, r, 3, h, 'B');
    g.fill(c + 1, r + 1, 1, h - 2, 'R');
  };

  // === GIANT DIGIT "2" (cols 3..14, rows 9..26) ===
  strokeH(3, 9, 12);
  strokeV(12, 9, 10);
  strokeH(3, 16, 12);
  strokeV(3, 16, 11);
  strokeH(3, 24, 12);
  g.set(13, 10, 'S');
  g.set(4, 25, 'S');

  // === GIANT DIGIT "0" (cols 18..29, rows 9..26) ===
  strokeH(18, 9, 12);
  strokeH(18, 24, 12);
  strokeV(18, 9, 18);
  strokeV(27, 9, 18);
  g.fill(22, 14, 4, 8, 'F'); // pine courtyard inside '0'
  g.set(19, 10, 'S');
  g.set(28, 25, 'S');

  // === GIANT DIGIT "0" (cols 34..45, rows 9..26) ===
  strokeH(34, 9, 12);
  strokeH(34, 24, 12);
  strokeV(34, 9, 18);
  strokeV(43, 9, 18);
  g.fill(38, 14, 4, 8, 'F');
  g.set(35, 10, 'S');
  g.set(44, 25, 'S');

  // === GIANT DIGIT "4" (cols 49..60, rows 9..26) ===
  strokeV(49, 9, 11);
  strokeH(49, 17, 12);
  strokeV(58, 9, 18);
  g.set(59, 18, 'S');
  g.set(50, 10, 'S');

  // Glowing Energy pedestal underline below "2004" with open gates
  g.fill(6, 29, 52, 2, 'E');
  g.clearMirror(15, 29, 3, 2);
  g.clear(30, 29, 4, 2);
  g.clearMirror(46, 29, 3, 2);

  // Top banner bunkers & southern anniversary bastions
  g.fillLayeredMirror(7, 2, 10, 3, 'B', 'R');
  g.fillLayered(25, 3, 14, 3, 'B', 'R');
  g.clear(30, 3, 4, 3);
  g.fillLayeredMirror(12, 34, 9, 3, 'B', 'R');
  g.fillLayeredMirror(2, 36, 8, 3, 'B', 'R');

  g.placeFortifiedHQ(STANDARD_BASE.col, STANDARD_BASE.row, true);
  g.clearSpawnsWithExits(STANDARD_PLAYER_SPAWNS, enemySpawns);
  return g.build();
}

/**
 * Stage 42: "42 巨型战车" (PIXEL ART PATTERN, dense 74-82%)
 * Giant unmistakable top-down Battle Tank silhouette facing UP:
 * twin thick brick+grey caterpillar treads, armored grey hull,
 * octagonal steel turret & long glowing energy+steel cannon barrel!
 */
function buildStage42(enemySpawns: readonly GridPoint[]): readonly string[] {
  const g = new LocalGridBuilder();

  // Camouflage forest wings & snow battlefield track lanes
  g.fill(1, 2, 62, 33, 'I');
  g.fillMirror(1, 4, 11, 27, 'F');
  g.fillMirror(3, 15, 5, 8, 'W'); // flank drainage trenches

  // === TWIN CATERPILLAR TREADS (cols 12..19 and cols 44..51, rows 11..31) ===
  g.fillMirror(12, 11, 8, 21, 'B');
  g.fillMirror(13, 12, 6, 19, 'R');
  // Alternating horizontal tread cleats across both tracks!
  for (let r = 13; r <= 29; r += 3) {
    g.fillMirror(12, r, 8, 1, 'S');
  }
  // Passable maintenance hatches through the treads
  g.clearMirror(12, 20, 8, 2);

  // === HEAVY ARMORED HULL (cols 20..43, rows 13..30) ===
  g.fill(20, 13, 24, 18, 'B');
  g.fill(21, 14, 22, 16, 'R');
  // Open 2-wide hull access ring around the turret
  g.clear(22, 16, 20, 11);
  g.fill(22, 16, 20, 11, 'I');
  // Rear engine exhaust vents (glowing Energy grilles at row 28..29)
  g.fillMirror(23, 28, 5, 2, 'E');
  g.clear(30, 27, 4, 4); // rear hatch exit

  // === OCTAGONAL STEEL TURRET (cols 25..38, rows 17..26) ===
  g.fill(25, 18, 14, 7, 'S');
  g.fill(27, 17, 10, 9, 'S');
  g.fill(28, 19, 8, 5, 'R');
  g.fill(30, 20, 4, 3, 'E'); // commander's glowing optic cupola!

  // === LONG MAIN CANNON BARREL POINTING UP (cols 30..33, rows 3..16) ===
  g.fill(30, 4, 4, 13, 'S');
  g.fill(31, 4, 2, 12, 'E'); // glowing railgun barrel core!
  g.fill(29, 3, 6, 2, 'S'); // muzzle brake!

  // Front glacis armored headlights & southern flank cover
  g.fillMirror(21, 13, 3, 2, 'E');
  g.fillLayeredMirror(4, 34, 10, 4, 'B', 'R');
  g.fillLayeredMirror(16, 35, 7, 3, 'B', 'R');

  g.placeFortifiedHQ(STANDARD_BASE.col, STANDARD_BASE.row, true);
  g.clearSpawnsWithExits(STANDARD_PLAYER_SPAWNS, enemySpawns);
  return g.build();
}

/**
 * Stage 43: "43 展翅金鹰" (PIXEL ART PATTERN, dense 74-82%)
 * Giant spread-wing Golden Eagle emblem soaring across the entire battlefield:
 * steel/grey armored crest head, layered red+grey feathered wings, energy heart & fanned tail!
 */
function buildStage43(enemySpawns: readonly GridPoint[]): readonly string[] {
  const g = new LocalGridBuilder();

  // High-altitude glacial sky backdrop & lower alpine pine ridges
  g.fill(1, 2, 62, 25, 'I');
  g.fillMirror(1, 22, 19, 15, 'F');
  g.fillMirror(3, 28, 9, 4, 'W'); // mountain valley streams

  // === PROUD EAGLE HEAD & CREST (cols 27..36, rows 3..9) ===
  g.fill(28, 3, 8, 6, 'S');
  g.fill(29, 4, 6, 4, 'R');
  g.fill(27, 5, 2, 2, 'E'); // hooked golden-energy beak facing left!
  g.set(31, 5, 'E'); // piercing eagle eye!

  // === ARMORED TORSO & CHEST SHIELD (cols 25..38, rows 9..24) ===
  g.fillLayered(25, 9, 14, 16, 'B', 'R');
  g.fill(28, 12, 8, 9, 'S');
  g.fill(30, 14, 4, 5, 'E'); // glowing eagle core emblem
  g.clear(30, 21, 4, 4); // central torso gate

  // === SWEEPING OUTSTRETCHED WINGS (symmetrical stepped feather tiers!) ===
  // Upper leading wing edge (strong Steel & Grey wing spars)
  g.fillMirror(3, 6, 22, 3, 'B');
  g.fillMirror(4, 7, 20, 2, 'R');
  g.fillMirror(6, 6, 16, 1, 'S');
  // Primary flight feathers (tier 2, cols 5..24, rows 9..13)
  g.fillLayeredMirror(5, 10, 19, 4, 'B', 'R');
  // Secondary flight feathers (tier 3, cols 9..24, rows 14..17)
  g.fillLayeredMirror(9, 14, 15, 4, 'B', 'R');
  // Inner covert feathers (tier 4, cols 14..24, rows 18..21)
  g.fillLayeredMirror(14, 18, 10, 4, 'B', 'R');
  // Wingtip Steel & Energy feather highlights
  g.fillMirror(3, 6, 3, 4, 'S');
  g.fillMirror(6, 11, 2, 2, 'E');
  g.fillMirror(10, 15, 2, 2, 'E');

  // Feather separation gaps (clean 2-tile navigable flight lanes!)
  g.clearMirror(13, 9, 2, 12);
  g.clearMirror(21, 10, 2, 11);
  g.clearMirror(6, 13, 18, 1);

  // === FANNED TAIL FEATHERS (cols 22..41, rows 25..31) ===
  g.fillLayered(22, 25, 20, 6, 'B', 'R');
  g.fill(28, 26, 8, 4, 'R');
  g.clear(26, 25, 2, 6);
  g.clear(36, 25, 2, 6);
  g.fill(30, 27, 4, 2, 'S');

  // Southern cliffside redoubts
  g.fillLayeredMirror(12, 34, 9, 3, 'B', 'R');
  g.fillLayeredMirror(2, 36, 8, 3, 'B', 'R');

  g.placeFortifiedHQ(STANDARD_BASE.col, STANDARD_BASE.row, true);
  g.clearSpawnsWithExits(STANDARD_PLAYER_SPAWNS, enemySpawns);
  return g.build();
}

/**
 * Stage 44: "44 荒野大逃杀" (OPEN-FEATURED Grand Battlefield, ~34-40% coverage)
 * Wide open multi-biome plain with 4 distinct corner fortresses, central oasis lake,
 * and sweeping high-speed tank brawls!
 */
function buildStage44(enemySpawns: readonly GridPoint[]): readonly string[] {
  const g = new LocalGridBuilder();

  // === CENTRAL OASIS LAKE (River + sandy Snow rim + 4 small palm Forest copses) ===
  g.fillEllipse(31.5, 18.5, 9.2, 5.8, 'I');
  g.fillEllipse(31.5, 18.5, 6.2, 3.6, 'W');
  g.fillMirror(21, 13, 4, 3, 'F');
  g.fillMirror(21, 21, 4, 3, 'F');

  // === NW CORNER FORTRESS: Arctic Steel + Snow Bunker ===
  g.fill(2, 2, 15, 12, 'I');
  g.fill(5, 4, 10, 7, 'S');
  g.clear(7, 6, 6, 5);
  g.fill(7, 4, 6, 1, 'R');
  g.fill(5, 7, 2, 2, 'B');

  // === NE CORNER FORTRESS: High-Tech Energy + Grey Outpost ===
  g.fill(47, 2, 15, 12, 'I');
  g.fill(49, 4, 10, 7, 'E');
  g.clear(51, 6, 6, 5);
  g.fill(51, 4, 6, 1, 'R');
  g.fill(57, 7, 2, 2, 'B');

  // === SW CORNER FORTRESS: Pine Forest + Red-Brick Ranger Camp ===
  g.fill(2, 24, 15, 13, 'F');
  g.fillLayered(5, 27, 10, 6, 'B', 'R');
  g.clear(8, 27, 4, 6);

  // === SE CORNER FORTRESS: Layered Brick + Steel Desert Redoubt ===
  g.fill(47, 24, 15, 13, 'F');
  g.fillLayered(49, 27, 10, 6, 'B', 'R');
  g.fill(52, 28, 4, 4, 'S');

  // Four low cover pillboxes scattered across the wide open arena plain
  g.fillLayeredMirror(19, 7, 6, 3, 'B', 'R');
  g.fillLayeredMirror(19, 27, 6, 3, 'B', 'R');
  g.fill(28, 6, 8, 2, 'R');
  g.fillLayeredMirror(13, 35, 7, 3, 'B', 'R');

  g.placeFortifiedHQ(STANDARD_BASE.col, STANDARD_BASE.row, true);
  g.clearSpawnsWithExits(STANDARD_PLAYER_SPAWNS, enemySpawns);
  return g.build();
}

/**
 * Stage 45: "45 太空战舰" (PIXEL ART PATTERN, dense 74-82%)
 * Giant sleek Starship / Battlecruiser silhouette pointing UP:
 * tapered steel/grey prow, swept delta wings, wingtip laser pods & glowing energy engines!
 */
function buildStage45(enemySpawns: readonly GridPoint[]): readonly string[] {
  const g = new LocalGridBuilder();

  // Deep-space nebula Forests & starfield Snow lanes
  g.fill(1, 2, 62, 34, 'I');
  g.fillMirror(1, 2, 16, 13, 'F');
  g.fillMirror(1, 27, 15, 10, 'F');
  // Cosmic River rifts on outer space flanks
  g.fillMirror(2, 16, 4, 10, 'W');

  // === SLEEK TAPERED STARSHIP PROW & MAIN FUSELAGE ===
  // Nose cone (rows 3..7)
  g.fill(30, 3, 4, 3, 'S');
  g.fill(28, 6, 8, 3, 'S');
  g.fill(30, 6, 4, 3, 'E'); // forward sensor array
  // Upper command deck (rows 9..16)
  g.fill(25, 9, 14, 8, 'R');
  g.fill(27, 10, 10, 6, 'S');
  g.fill(29, 11, 6, 4, 'E'); // glowing bridge viewport!
  // Mid cruiser spine (rows 17..26)
  g.fillLayered(22, 17, 20, 10, 'B', 'R');
  g.fill(26, 18, 12, 8, 'S');
  g.fill(29, 19, 6, 6, 'R');
  g.clear(30, 19, 4, 6); // central hangar bay corridor

  // === SWEPT DELTA WINGS (rows 16..26, cols 7..21 and 42..56) ===
  g.fillLayeredMirror(15, 16, 7, 10, 'B', 'R');
  g.fillLayeredMirror(9, 19, 7, 8, 'B', 'R');
  g.fillMirror(7, 21, 4, 6, 'S'); // armored wingtips
  g.fillMirror(7, 18, 2, 3, 'E'); // twin wingtip plasma cannons!
  // Clean cross-wing passages
  g.clearMirror(16, 20, 5, 2);

  // === TWIN GLOWING ENERGY THRUSTER ENGINES & EXHAUST (rows 27..32) ===
  g.fillMirror(20, 27, 7, 3, 'S');
  g.fillMirror(21, 30, 5, 3, 'E'); // main thruster plasma plumes!
  g.fill(29, 27, 6, 3, 'S');
  g.fill(30, 30, 4, 2, 'E'); // auxiliary center thruster

  // Southern orbital defense batteries
  g.fillLayeredMirror(4, 35, 10, 3, 'B', 'R');
  g.fillLayeredMirror(16, 35, 7, 3, 'B', 'R');

  g.placeFortifiedHQ(STANDARD_BASE.col, STANDARD_BASE.row, true);
  g.clearSpawnsWithExits(STANDARD_PLAYER_SPAWNS, enemySpawns);
  return g.build();
}

/**
 * Stage 46: "46 地狱火走廊" (Ultra-dense 78-86%)
 * Serpentine Forest + Brick switchback corridors packed with wildfire fuel,
 * steel firebreaks, glowing furnace vents & quenching river troughs!
 */
function buildStage46(enemySpawns: readonly GridPoint[]): readonly string[] {
  const g = new LocalGridBuilder();

  // Fill entire serpentine canyon with dense flammable pine Forest!
  g.fill(1, 2, 62, 35, 'F');

  // Cooling Snow refuge chambers & quenching River cross-troughs
  g.fillMirror(3, 14, 8, 4, 'I');
  g.fill(26, 20, 12, 4, 'I');
  g.fillMirror(14, 27, 7, 3, 'W');

  // 5 Thick Serpentine Switchback Masonry Walls (alternating left/right openings + breakable shortcuts!)
  // Wall 1 (rows 5..7) — open on far right & center slit
  g.fillLayered(2, 5, 52, 3, 'B', 'R');
  g.fill(16, 5, 6, 3, 'S');
  g.fill(38, 5, 4, 3, 'E');
  g.clear(54, 5, 6, 3);

  // Wall 2 (rows 11..13) — open on far left
  g.fillLayered(10, 11, 52, 3, 'B', 'R');
  g.fill(28, 11, 8, 3, 'S');
  g.fill(46, 11, 4, 3, 'E');
  g.clear(4, 11, 6, 3);

  // Wall 3 (rows 17..19) — open on far right + mid breakable brick gate
  g.fillLayered(2, 17, 52, 3, 'B', 'R');
  g.fill(12, 17, 6, 3, 'S');
  g.fill(30, 17, 4, 3, 'B');
  g.fill(42, 17, 6, 3, 'S');
  g.clear(54, 17, 6, 3);

  // Wall 4 (rows 23..25) — open on far left
  g.fillLayered(10, 23, 52, 3, 'B', 'R');
  g.fill(20, 23, 4, 3, 'E');
  g.fill(38, 23, 6, 3, 'S');
  g.clear(4, 23, 6, 3);

  // Wall 5 (rows 29..31) — twin side passages + thick central furnace bastion
  g.fillLayeredMirror(2, 29, 20, 3, 'B', 'R');
  g.fillLayered(26, 29, 12, 3, 'B', 'R');
  g.fill(30, 29, 4, 3, 'S');
  g.clearMirror(22, 29, 4, 3);

  // Interior forest pillboxes inside the switchback lanes
  g.fillLayeredMirror(12, 8, 6, 2, 'B', 'R');
  g.fillLayeredMirror(20, 14, 6, 2, 'B', 'R');
  g.fillLayeredMirror(14, 20, 6, 2, 'B', 'R');
  g.fillLayeredMirror(3, 35, 11, 3, 'B', 'R');
  g.fillLayeredMirror(16, 35, 8, 3, 'B', 'R');

  g.placeFortifiedHQ(STANDARD_BASE.col, STANDARD_BASE.row, true);
  g.clearSpawnsWithExits(STANDARD_PLAYER_SPAWNS, enemySpawns);
  return g.build();
}

/**
 * Stage 47: "47 极寒绝壁" (Dense 76-84%)
 * Sweeping arctic snowfield fortress with thick triple-layered grey/steel mountain cliffs,
 * glacial crevasse rivers, aurora energy beacons & evergreen windbreaks!
 */
function buildStage47(enemySpawns: readonly GridPoint[]): readonly string[] {
  const g = new LocalGridBuilder();

  // Vast glacial Snowfield across the entire mountain battlefield
  g.fill(0, 0, 64, 37, 'I');

  // Evergreen alpine windbreaks tucked along cliff shelters
  g.fillMirror(2, 13, 9, 8, 'F');
  g.fillMirror(2, 26, 10, 8, 'F');
  g.fill(25, 22, 14, 5, 'F');

  // Glacial crevasse Rivers cutting the eastern & western mountain shelves
  g.fillMirror(12, 14, 7, 4, 'W');
  g.fill(28, 12, 8, 3, 'W');

  // Triple-layered Cliff Line 1 (Northern Ridge, rows 4..8)
  g.fillMirror(4, 4, 22, 4, 'B');
  g.fillMirror(6, 5, 18, 3, 'R');
  g.fillMirror(10, 5, 10, 2, 'S');
  g.fill(28, 4, 8, 4, 'R');
  g.fill(30, 5, 4, 2, 'E'); // aurora beacon!
  g.clearMirror(16, 4, 4, 4); // mountain pass 1

  // Triple-layered Cliff Line 2 (Mid Glacier Rampart, rows 15..19)
  g.fillMirror(20, 15, 10, 4, 'B');
  g.fillMirror(21, 16, 8, 3, 'R');
  g.fillMirror(23, 16, 4, 2, 'S');
  g.fill(30, 17, 4, 3, 'E');
  g.fillLayeredMirror(3, 19, 12, 4, 'B', 'R');
  g.fillMirror(6, 20, 6, 2, 'S');

  // Triple-layered Cliff Line 3 (Lower Avalanche Bastion, rows 27..31)
  g.fillMirror(13, 27, 13, 4, 'B');
  g.fillMirror(14, 28, 11, 3, 'R');
  g.fillMirror(17, 28, 5, 2, 'S');
  g.fillLayered(27, 28, 10, 4, 'B', 'R');
  g.fillMirror(25, 25, 2, 5, 'E');

  // Southern foothill trenches
  g.fillLayeredMirror(3, 35, 10, 3, 'B', 'R');
  g.fillLayeredMirror(15, 35, 8, 3, 'B', 'R');

  g.placeFortifiedHQ(STANDARD_BASE.col, STANDARD_BASE.row, true);
  g.clearSpawnsWithExits(STANDARD_PLAYER_SPAWNS, enemySpawns);
  return g.build();
}

/**
 * Stage 48: "48 迷宫之王" (GRAND 4-BIOME ULTIMATE 1-TANK-WIDE LABYRINTH!)
 * Seamlessly divides the 64x42 1-tank-wide labyrinth into 4 iconic quadrant biomes
 * converging on a central Energy ('E') + Steel ('S') sanctum ring:
 * - NW (col < 32, row < 20): Pure Water ('W') canal maze walls on '.' stone walkways
 * - NE (col >= 32, row < 20): Classic Grey-Brick ('R') & Steel ('S') fortress walls on '.'
 * - SW (col < 32, row >= 20): Forest ('F') & Red-Brick ('B') burning hedge walls on '.'
 * - SE (col >= 32, row >= 20): Steel ('S') & Grey-Brick ('R') walls with Ice ('I') snow corridors
 * - Central sanctum ring (col 26..37, row 16..25): Energy ('E') & Steel ('S') core linking all 4 quadrants!
 * Includes 1 verified EMPTY AMPHIBIOUS pickup inside the NW water quadrant (optional shortcut).
 */
const STAGE_48_PICKUPS: readonly InitialPickupSpec[] = [
  { kind: 'AMPHIBIOUS', col: 14, row: 12, ttl: null },
];

function buildStage48(enemySpawns: readonly GridPoint[]): readonly string[] {
  const g = new StageBuilder(GRAND_COLS, GRAND_ROWS);
  const inCentralSanctum = (col: number, row: number) =>
    col >= 26 && col <= 37 && row >= 16 && row <= 25;

  g.carveTankMaze({
    seed: 200448,
    straightBias: 0.42,
    braidRatio: 0.22,
    enemySpawns,
    // Central sanctum core pillar + surrounding ring (mx 6..8, my 4..5) linking all 4 quadrants
    closedWalls: [
      { mx1: 7, my1: 4, mx2: 7, my2: 5 },
    ],
    openWalls: [
      { mx1: 6, my1: 4, mx2: 7, my2: 4 },
      { mx1: 7, my1: 4, mx2: 8, my2: 4 },
      { mx1: 6, my1: 5, mx2: 7, my2: 5 },
      { mx1: 7, my1: 5, mx2: 8, my2: 5 },
      { mx1: 6, my1: 4, mx2: 6, my2: 5 },
      { mx1: 8, my1: 4, mx2: 8, my2: 5 },
    ],
    floorChar: (col, row) => {
      // SE quadrant snow-paved icy corridors (keeping central sanctum & 2P spawn apron clean '.')
      if (
        col >= 32 &&
        row >= 20 &&
        !inCentralSanctum(col, row) &&
        !(row >= 38 && col < 36)
      ) {
        return 'I';
      }
      return '.';
    },
    wallChar: (col, row, rng) => {
      if (inCentralSanctum(col, row)) {
        const isPillar = col % 4 === 0 && row % 4 === 2;
        return isPillar || rng() < 0.48 ? 'E' : 'S';
      }
      if (col < 32 && row < 20) {
        // NW: Water canal maze walls
        return 'W';
      }
      if (col >= 32 && row < 20) {
        // NE: Classic Grey-Brick & Steel fortress walls
        return rng() < 0.72 ? 'R' : 'S';
      }
      if (col < 32 && row >= 20) {
        // SW: Forest & Red-Brick burning hedge walls
        return rng() < 0.58 ? 'F' : 'B';
      }
      // SE: Steel & Grey-Brick walls over Ice corridors
      return rng() < 0.38 ? 'S' : 'R';
    },
  });

  // Ensure NW AMPHIBIOUS pickup cell (14, 12) sits strictly on verified EMPTY 2x2 floor
  for (const p of STAGE_48_PICKUPS) {
    g.clear(p.col, p.row, 2, 2);
  }
  return g.build();
}

/**
 * Stage 49: "49 钢铁风暴" (Dense 76-84%, 46 elite-heavy enemies!)
 * Relentless siege fortress combining northern river moat, twin energy bastions,
 * triple steel & grey-brick bunker lines & flanking artillery woods!
 */
function buildStage49(enemySpawns: readonly GridPoint[]): readonly string[] {
  const g = new LocalGridBuilder();

  // Artillery Snow plain & flanking Forest siege trenches
  g.fill(2, 13, 60, 22, 'I');
  g.fillMirror(1, 2, 14, 7, 'F');
  g.fillMirror(1, 14, 11, 19, 'F');

  // === NORTHERN RIVER MOAT (rows 9..12) WITH 4 FORTIFIED BRIDGES ===
  g.fill(0, 9, 64, 4, 'W');
  g.clearMirror(8, 9, 4, 4);
  g.clearMirror(22, 9, 4, 4);
  g.clear(30, 9, 4, 4);

  // Northern outer bridgehead bunkers
  g.fillLayeredMirror(4, 3, 10, 4, 'B', 'R');
  g.fillLayeredMirror(17, 3, 9, 4, 'B', 'R');
  g.fill(27, 3, 10, 4, 'S');
  g.fill(29, 4, 6, 2, 'R');

  // === TWIN ENERGY BASTION TOWERS (cols 14..19 and 44..49, rows 15..25) ===
  g.fillMirror(14, 15, 6, 10, 'E');
  g.clearMirror(16, 17, 2, 6);
  g.fillMirror(16, 15, 2, 1, 'B'); // breakable north embrasure
  g.fillMirror(16, 24, 2, 1, 'B'); // breakable south embrasure
  g.fillMirror(14, 19, 6, 2, 'R'); // cross-passage breach point

  // === TRIPLE STEEL & GREY-BRICK SIEGE BUNKER LINES ===
  // Line 1 (rows 14..17)
  g.fillMirror(3, 15, 9, 4, 'B');
  g.fillMirror(5, 16, 5, 2, 'S');
  g.fill(23, 15, 18, 4, 'S');
  g.fill(25, 16, 14, 2, 'R');
  g.clear(30, 15, 4, 4); // central kill-zone gate

  // Line 2 (rows 21..25)
  g.fillLayeredMirror(3, 21, 9, 4, 'B', 'R');
  g.fill(22, 21, 20, 4, 'B');
  g.fill(24, 22, 16, 2, 'R');
  g.fillMirror(24, 21, 4, 4, 'S');

  // Line 3 (rows 27..31)
  g.fillLayeredMirror(3, 28, 10, 4, 'B', 'R');
  g.fillMirror(15, 28, 9, 3, 'S');
  g.fillMirror(17, 29, 5, 1, 'R');
  g.fillLayered(26, 27, 12, 5, 'B', 'R');
  g.fill(29, 28, 6, 2, 'S');

  // Southern final defense ramparts
  g.fillLayeredMirror(4, 35, 10, 3, 'B', 'R');
  g.fillLayeredMirror(16, 35, 7, 3, 'B', 'R');

  g.placeFortifiedHQ(STANDARD_BASE.col, STANDARD_BASE.row, true);
  g.clearSpawnsWithExits(STANDARD_PLAYER_SPAWNS, enemySpawns);
  return g.build();
}

/**
 * Stage 50: "50 终极 2004 皇冠" (GRAND FINALE BOSS, dense 76-84%, 50 mixed elite enemies!)
 * Giant Pixel-Art 5-Spire ROYAL CROWN inlaid with Steel & Energy crown jewels,
 * surrounded by a layered multi-biome super-citadel defending the Golden Eagle HQ!
 */
function buildStage50(enemySpawns: readonly GridPoint[]): readonly string[] {
  const g = new LocalGridBuilder();

  // Royal velvet Snow tapestry & lower imperial Forest gardens
  g.fill(2, 2, 60, 26, 'I');
  g.fillMirror(1, 24, 15, 14, 'F');
  g.fill(16, 27, 32, 6, 'F');

  // Ceremonial twin River moats framing the imperial crown!
  g.fillMirror(2, 12, 6, 11, 'W');
  g.clearMirror(2, 16, 6, 3); // royal flank bridge

  // === GIANT 5-SPIRE PIXEL-ART ROYAL CROWN (cols 10..53, rows 4..24) ===
  // 5 Soaring Crown Spires:
  // Center Imperial Spire (tallest, rows 4..16, cols 28..35)
  g.fill(30, 4, 4, 3, 'E'); // crowning central diamond jewel!
  g.fill(29, 7, 6, 4, 'S');
  g.fillLayered(27, 11, 10, 6, 'B', 'R');

  // Inner Twin Spires (rows 6..16, cols 19..24 and 39..44)
  g.fillMirror(20, 6, 4, 2, 'E'); // spire jewels
  g.fillMirror(19, 8, 6, 3, 'S');
  g.fillLayeredMirror(18, 11, 7, 6, 'B', 'R');

  // Outer Twin Spires (rows 8..16, cols 10..15 and 48..53)
  g.fillMirror(11, 8, 4, 2, 'E'); // outer jewels
  g.fillMirror(10, 10, 6, 3, 'S');
  g.fillLayeredMirror(10, 13, 6, 4, 'B', 'R');

  // Ornate Royal Crown Band (rows 17..24, cols 10..53)
  g.fill(10, 17, 44, 8, 'B');
  g.fill(11, 18, 42, 6, 'R');
  // Steel golden trim along top & bottom of the crown band
  g.fill(11, 17, 42, 1, 'S');
  g.fill(11, 24, 42, 1, 'S');
  // Inlaid Energy & Steel royal gemstones across the crown band!
  g.fillMirror(14, 19, 4, 4, 'E');
  g.fillMirror(22, 19, 4, 4, 'S');
  g.fill(30, 19, 4, 4, 'E');

  // Clean royal triumphal arches cutting through the crown band so combat flows!
  g.clearMirror(19, 17, 2, 8);
  g.clear(27, 17, 2, 8);
  g.clear(35, 17, 2, 8);

  // === LAYERED MULTI-BIOME SUPER-CITADEL RAMPARTS (rows 26..37) ===
  g.fillLayeredMirror(11, 27, 11, 4, 'B', 'R');
  g.fillMirror(14, 28, 5, 2, 'S');
  g.fillLayered(25, 27, 14, 4, 'B', 'R');
  g.fill(29, 28, 6, 2, 'E');

  g.fillLayeredMirror(3, 33, 10, 4, 'B', 'R');
  g.fillLayeredMirror(15, 33, 9, 4, 'B', 'R');
  g.fillMirror(17, 34, 5, 2, 'S');

  g.placeFortifiedHQ(STANDARD_BASE.col, STANDARD_BASE.row, true);
  g.clearSpawnsWithExits(STANDARD_PLAYER_SPAWNS, enemySpawns);
  return g.build();
}

export const CHAPTER_5_STAGES: readonly LevelDefinition[] = [
  {
    id: 'stage-41',
    name: '41 2004 纪念阵',
    description:
      '【情怀像素】红灰双层巨砖雕琢而成的巨大“2004”字样横贯雪原松林，致敬经典坦克大战黄金岁月！',
    cols: GRAND_COLS,
    rows: GRAND_ROWS,
    grid: buildStage41(HIGH_FLANK_ENEMY_SPAWNS),
    baseGrid: STANDARD_BASE,
    playerSpawns: STANDARD_PLAYER_SPAWNS,
    enemySpawns: HIGH_FLANK_ENEMY_SPAWNS,
    maxActiveEnemies: 10,
    enemyWave: makeChapterWave(
      40,
      ['STANDARD', 'RAPID', 'ASSAULT', 'FLAME', 'DEMOLITION', 'ARMOR_PIERCING', 'MINELAYER', 'ASSAULT', 'ARMOR_PIERCING'],
      ['ASSAULT', 'RAPID', 'FLAME', 'DEMOLITION', 'ARMOR_PIERCING', 'MINELAYER', 'STANDARD'],
    ),
    initialPickups: [],
  },
  {
    id: 'stage-42',
    name: '42 巨型战车',
    description:
      '【像素奇观】巨型俯视超级战车覆盖全场：红灰履带、重甲车体、八角钢板炮塔与蓝晶长炮管气势磅礴！',
    cols: GRAND_COLS,
    rows: GRAND_ROWS,
    grid: buildStage42(STANDARD_ENEMY_SPAWNS),
    baseGrid: STANDARD_BASE,
    playerSpawns: STANDARD_PLAYER_SPAWNS,
    enemySpawns: STANDARD_ENEMY_SPAWNS,
    maxActiveEnemies: 10,
    enemyWave: makeChapterWave(
      41,
      ['DEMOLITION', 'ARMOR_PIERCING', 'ASSAULT', 'FLAME', 'STANDARD', 'RAPID', 'MINELAYER', 'DEMOLITION', 'ARMOR_PIERCING'],
      ['DEMOLITION', 'ARMOR_PIERCING', 'ASSAULT', 'FLAME', 'DEMOLITION', 'RAPID', 'MINELAYER', 'STANDARD'],
    ),
    initialPickups: [],
  },
  {
    id: 'stage-43',
    name: '43 展翅金鹰',
    description:
      '【像素奇观】横跨全屏的展翅金鹰徽章：钢铸鹰首、分层红灰羽翼与蓝晶心核守护南方金鹰总部！',
    cols: GRAND_COLS,
    rows: GRAND_ROWS,
    grid: buildStage43(HIGH_FLANK_ENEMY_SPAWNS),
    baseGrid: STANDARD_BASE,
    playerSpawns: STANDARD_PLAYER_SPAWNS,
    enemySpawns: HIGH_FLANK_ENEMY_SPAWNS,
    maxActiveEnemies: 10,
    enemyWave: makeChapterWave(
      42,
      ['ASSAULT', 'RAPID', 'ARMOR_PIERCING', 'FLAME', 'DEMOLITION', 'MINELAYER', 'STANDARD', 'ASSAULT', 'ARMOR_PIERCING'],
      ['ASSAULT', 'RAPID', 'ARMOR_PIERCING', 'FLAME', 'DEMOLITION', 'ASSAULT', 'MINELAYER', 'STANDARD'],
    ),
    initialPickups: [],
  },
  {
    id: 'stage-44',
    name: '44 荒野大逃杀',
    description:
      '【开阔特色】超开阔多生态荒野大平原：四角雪钢/能量/密林/砖垒分庭抗礼，中央绿洲湖畔爆发混战！',
    cols: GRAND_COLS,
    rows: GRAND_ROWS,
    grid: buildStage44(STANDARD_ENEMY_SPAWNS),
    baseGrid: STANDARD_BASE,
    playerSpawns: STANDARD_PLAYER_SPAWNS,
    enemySpawns: STANDARD_ENEMY_SPAWNS,
    maxActiveEnemies: 10,
    enemyWave: makeChapterWave(
      43,
      ['RAPID', 'ASSAULT', 'FLAME', 'MINELAYER', 'STANDARD', 'DEMOLITION', 'ARMOR_PIERCING', 'RAPID', 'FLAME'],
      ['RAPID', 'ASSAULT', 'FLAME', 'MINELAYER', 'DEMOLITION', 'ARMOR_PIERCING', 'RAPID', 'STANDARD'],
    ),
    initialPickups: [],
  },
  {
    id: 'stage-45',
    name: '45 太空战舰',
    description:
      '【像素奇观】流线型星际巡洋舰纵贯星海：尖锐钢板舰艏、后掠三角装甲翼与双联蓝晶离子引擎震撼登场！',
    cols: GRAND_COLS,
    rows: GRAND_ROWS,
    grid: buildStage45(STANDARD_ENEMY_SPAWNS),
    baseGrid: STANDARD_BASE,
    playerSpawns: STANDARD_PLAYER_SPAWNS,
    enemySpawns: STANDARD_ENEMY_SPAWNS,
    maxActiveEnemies: 10,
    enemyWave: makeChapterWave(
      44,
      ['ARMOR_PIERCING', 'ASSAULT', 'RAPID', 'DEMOLITION', 'FLAME', 'MINELAYER', 'STANDARD', 'ARMOR_PIERCING', 'RAPID'],
      ['ARMOR_PIERCING', 'ASSAULT', 'RAPID', 'DEMOLITION', 'ARMOR_PIERCING', 'FLAME', 'MINELAYER', 'STANDARD'],
    ),
    initialPickups: [],
  },
  {
    id: 'stage-46',
    name: '46 地狱火走廊',
    description:
      '超高密度折返式密林与砖墙烈焰迷廊：喷火坦与爆破坦成群推进，火势连片蔓延考验极限控场！',
    cols: GRAND_COLS,
    rows: GRAND_ROWS,
    grid: buildStage46(STANDARD_ENEMY_SPAWNS),
    baseGrid: STANDARD_BASE,
    playerSpawns: STANDARD_PLAYER_SPAWNS,
    enemySpawns: STANDARD_ENEMY_SPAWNS,
    maxActiveEnemies: 11,
    enemyWave: makeChapterWave(
      44,
      ['FLAME', 'DEMOLITION', 'ASSAULT', 'MINELAYER', 'RAPID', 'ARMOR_PIERCING', 'STANDARD', 'FLAME', 'DEMOLITION'],
      ['FLAME', 'DEMOLITION', 'FLAME', 'ASSAULT', 'RAPID', 'ARMOR_PIERCING', 'MINELAYER', 'STANDARD'],
    ),
    initialPickups: [],
  },
  {
    id: 'stage-47',
    name: '47 极寒绝壁',
    description:
      '冰原绝壁三重灰钢防线：全图打滑雪地叠加隐蔽布雷坦与满甲穿甲坦，穿戴防滑装与扫雷仪方能破局！',
    cols: GRAND_COLS,
    rows: GRAND_ROWS,
    grid: buildStage47(MID_FLANK_ENEMY_SPAWNS),
    baseGrid: STANDARD_BASE,
    playerSpawns: STANDARD_PLAYER_SPAWNS,
    enemySpawns: MID_FLANK_ENEMY_SPAWNS,
    maxActiveEnemies: 11,
    enemyWave: makeChapterWave(
      45,
      ['MINELAYER', 'ARMOR_PIERCING', 'DEMOLITION', 'ASSAULT', 'FLAME', 'RAPID', 'STANDARD', 'MINELAYER', 'ARMOR_PIERCING'],
      ['MINELAYER', 'ARMOR_PIERCING', 'DEMOLITION', 'MINELAYER', 'ASSAULT', 'FLAME', 'RAPID', 'STANDARD'],
    ),
    initialPickups: [],
  },
  {
    id: 'stage-48',
    name: '48 迷宫之王',
    description:
      '【终极四象限单坦迷宫】西北水渠、东北灰钢堡垒、西南烈火密林、东南冰道钢砖汇聚中央能量圣环，四生态合璧迷宫巅峰！',
    cols: GRAND_COLS,
    rows: GRAND_ROWS,
    grid: buildStage48(STANDARD_ENEMY_SPAWNS),
    baseGrid: STANDARD_BASE,
    playerSpawns: STANDARD_PLAYER_SPAWNS,
    enemySpawns: STANDARD_ENEMY_SPAWNS,
    maxActiveEnemies: 11,
    enemyWave: makeChapterWave(
      45,
      ['ASSAULT', 'FLAME', 'MINELAYER', 'DEMOLITION', 'ARMOR_PIERCING', 'RAPID', 'STANDARD', 'ASSAULT', 'DEMOLITION'],
      ['ASSAULT', 'FLAME', 'MINELAYER', 'DEMOLITION', 'ARMOR_PIERCING', 'RAPID', 'ASSAULT', 'STANDARD'],
    ),
    initialPickups: STAGE_48_PICKUPS,
  },
  {
    id: 'stage-49',
    name: '49 钢铁风暴',
    description:
      '决战前夜钢铁攻城要塞：北岸护城河、双联能量堡垒与三重钢板地堡群，46 辆高精锐铁流怒涛压境！',
    cols: GRAND_COLS,
    rows: GRAND_ROWS,
    grid: buildStage49(HIGH_FLANK_ENEMY_SPAWNS),
    baseGrid: STANDARD_BASE,
    playerSpawns: STANDARD_PLAYER_SPAWNS,
    enemySpawns: HIGH_FLANK_ENEMY_SPAWNS,
    maxActiveEnemies: 11,
    enemyWave: makeChapterWave(
      46,
      ['ARMOR_PIERCING', 'DEMOLITION', 'ASSAULT', 'FLAME', 'MINELAYER', 'RAPID', 'STANDARD', 'ARMOR_PIERCING', 'DEMOLITION'],
      ['ARMOR_PIERCING', 'DEMOLITION', 'ASSAULT', 'FLAME', 'RAPID', 'ARMOR_PIERCING', 'MINELAYER', 'STANDARD'],
      { eliteEvery: 3 },
    ),
    initialPickups: [],
  },
  {
    id: 'stage-50',
    name: '50 终极 2004 皇冠',
    description:
      '【终极总决战 BOSS】巨型像素五尖王者皇冠矗立全生态超级要塞，50 辆全兵种精锐联军终极决战！',
    cols: GRAND_COLS,
    rows: GRAND_ROWS,
    grid: buildStage50(STANDARD_ENEMY_SPAWNS),
    baseGrid: STANDARD_BASE,
    playerSpawns: STANDARD_PLAYER_SPAWNS,
    enemySpawns: STANDARD_ENEMY_SPAWNS,
    maxActiveEnemies: 12,
    enemyWave: makeChapterWave(
      50,
      ['ARMOR_PIERCING', 'DEMOLITION', 'FLAME', 'ASSAULT', 'MINELAYER', 'RAPID', 'STANDARD', 'ARMOR_PIERCING', 'DEMOLITION'],
      ['ARMOR_PIERCING', 'DEMOLITION', 'FLAME', 'ASSAULT', 'ARMOR_PIERCING', 'MINELAYER', 'RAPID', 'STANDARD'],
      { eliteEvery: 3 },
    ),
    initialPickups: [],
  },
];
