import type {
  EnemyType,
  LevelSummary,
  SecondaryWeaponType,
  TileType,
} from '../types.ts';

export interface GridPoint {
  col: number;
  row: number;
}

export interface InitialPickupSpec {
  kind: SecondaryWeaponType;
  col: number;
  row: number;
}

export interface EnemyWaveEntry {
  enemyType: EnemyType;
  shield?: number;
  speedLevel?: number;
  primaryLevel?: number;
  colorVariant?: number;
}

export interface LevelDefinition {
  id: string;
  name: string;
  description: string;
  cols: number; // half-tile columns
  rows: number; // half-tile rows
  grid: readonly string[]; // rows strings, each of length cols
  baseGrid: GridPoint; // top-left half-tile of 2x2 Base Eagle (even coordinates)
  playerSpawns: Record<1 | 2, GridPoint>;
  enemySpawns: readonly GridPoint[];
  maxActiveEnemies: number;
  enemyWave: readonly EnemyWaveEntry[];
  initialPickups?: readonly InitialPickupSpec[];
}

export const TILE_CHAR_MAP: Record<string, TileType> = {
  '.': 'EMPTY',
  B: 'BRICK',
  R: 'REINFORCED_BRICK',
  S: 'STEEL',
  E: 'ENERGY_WALL',
  F: 'FOREST',
  C: 'SCORCHED_FOREST',
  W: 'RIVER',
  I: 'SNOW',
  Q: 'BASE_EAGLE',
};

const GRAND_COLS = 64; // 32 full tiles (1024 logical px)
const GRAND_ROWS = 42; // 21 full tiles (672 logical px)

class GridBuilder {
  private readonly cols: number;
  private readonly rows: number;
  private readonly buf: string[][];

  constructor(cols: number, rows: number) {
    this.cols = cols;
    this.rows = rows;
    this.buf = Array.from({ length: rows }, () =>
      Array.from({ length: cols }, () => '.'),
    );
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

  /** Paints a rectangle and its horizontal mirror across the 64-col playfield. */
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

  /** Places the 2x2 Base Eagle and its classic brick wall enclosure. */
  placeBaseHQ(baseCol: number, baseRow: number): this {
    // Clear apron around HQ and 1P/2P spawns
    this.clear(baseCol - 5, baseRow - 2, 12, 4);
    // Brick enclosure: top (4 wide), left (2 tall), right (2 tall)
    this.fill(baseCol - 1, baseRow - 1, 4, 1, 'B');
    this.fill(baseCol - 1, baseRow, 1, 2, 'B');
    this.fill(baseCol + 2, baseRow, 1, 2, 'B');
    // 2x2 Eagle headquarters
    this.fill(baseCol, baseRow, 2, 2, 'Q');
    return this;
  }

  clearSpawns(points: readonly GridPoint[]): this {
    for (const p of points) {
      this.clear(p.col, p.row, 2, 2);
    }
    return this;
  }

  build(): readonly string[] {
    return this.buf.map((row) => row.join(''));
  }
}

const ALL_ENEMY_CLASSES: readonly EnemyType[] = [
  'STANDARD',
  'RAPID',
  'ASSAULT',
  'FLAME',
  'DEMOLITION',
  'ARMOR_PIERCING',
  'MINELAYER',
];

function getDefaultEnemyStats(enemyType: EnemyType): {
  shield: number;
  speedLevel: number;
  primaryLevel: number;
} {
  switch (enemyType) {
    case 'STANDARD':
      // Compact basic grunt: 1 shield (2 primary hits), baseline speed & fire rate
      return { shield: 1, speedLevel: 0, primaryLevel: 0 };
    case 'RAPID':
      // Light high-speed blitz striker: 1 shield, fastest speed, rapid fire
      return { shield: 1, speedLevel: 1, primaryLevel: 1 };
    case 'ASSAULT':
      // Armored dual-cannon assault striker: 2 shields, fast speed, highest sustained rapid fire (2 active shots)
      return { shield: 2, speedLevel: 0, primaryLevel: 2 };
    case 'FLAME':
      // Flamethrower: 2 shields, medium speed
      return { shield: 2, speedLevel: 0, primaryLevel: 0 };
    case 'MINELAYER':
      // Minelayer engineer: 2 shields, medium speed
      return { shield: 2, speedLevel: 0, primaryLevel: 0 };
    case 'DEMOLITION':
      // Heavy siege juggernaut: 3 shields (4 primary hits), slow heavy movement
      return { shield: 3, speedLevel: 0, primaryLevel: 0 };
    case 'ARMOR_PIERCING':
      // Heavy railgun destroyer: 3 shields (4 primary hits), slow movement, high-velocity shots
      return { shield: 3, speedLevel: 0, primaryLevel: 2 };
  }
}

function makeWave(count: number, bonusShieldEvery = 7): EnemyWaveEntry[] {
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
  for (let i = 0; i < count; i++) {
    const enemyType = ALL_ENEMY_CLASSES[i % ALL_ENEMY_CLASSES.length];
    const base = getDefaultEnemyStats(enemyType);
    const seen = classCounts[enemyType]++;
    const bonus = bonusShieldEvery > 0 && (i + 1) % bonusShieldEvery === 0 ? 1 : 0;
    wave.push({
      enemyType,
      shield: Math.min(3, base.shield + bonus),
      speedLevel: base.speedLevel,
      primaryLevel: base.primaryLevel,
      colorVariant: seen % 3,
    });
  }
  return wave;
}

/**
 * Stage 1: "01 铁壁前哨" (Iron Bastion) — 64x42 half-tiles (32x21 full tiles).
 * Grand multi-front sunlit frontier battlefield:
 * - 5 enemy spawn points (top corners, top center, upper-left/right flanks)
 * - Sweeping 4-bridge river line across rows 13..16
 * - Sprawling connected upper & lower flank forests (ideal for M2 fire spread & camo)
 * - Broad central snowfields interlaced with steel corridors & 3HP reinforced citadels
 * - Unbreakable energy-wall central canyon & lower flank anchor gates
 * - Centered bottom Eagle HQ (30,40) with full brick enclosure & 1P (26,40) / 2P (34,40) spawns
 */
function buildLevel1Grid(
  baseGrid: GridPoint,
  playerSpawns: Record<1 | 2, GridPoint>,
  enemySpawns: readonly GridPoint[],
): readonly string[] {
  const g = new GridBuilder(GRAND_COLS, GRAND_ROWS);

  // 1. Broad central snowfields & northern snow pockets
  g.fill(14, 18, 36, 8, 'I');
  g.fillMirror(14, 5, 6, 4, 'I');

  // 2. Wide east-west River channel (rows 13..16) with 4 broad tactical bridges
  g.fill(0, 13, 64, 4, 'W');
  // 4 bridges: far-left (8..11), center-left (22..25), center-right (38..41), far-right (52..55)
  g.clearMirror(8, 13, 4, 4);
  g.clearMirror(22, 13, 4, 4);
  // Central river island fortress between inner bridges (cols 28..35)
  g.clear(28, 13, 8, 4);
  g.fill(29, 14, 6, 2, 'R');

  // 3. Sprawling connected dense forest zones (upper flanks & expansive southern woods)
  g.fillMirror(4, 2, 8, 5, 'F');
  g.fillMirror(6, 7, 6, 3, 'F'); // connected southward arm
  g.fillMirror(2, 27, 10, 6, 'F');
  g.fillMirror(12, 29, 6, 4, 'F'); // connected inward ambush belt

  // 4. Unbreakable Energy Wall central canyon & mid-field choke pillars
  g.fill(26, 4, 2, 6, 'E');
  g.fill(36, 4, 2, 6, 'E');
  g.fillMirror(18, 21, 2, 4, 'E');

  // 5. Steel wall corridors guarding northern passes, snowfield heart & flanks
  g.fillMirror(15, 2, 4, 2, 'S');
  g.fillMirror(4, 19, 3, 4, 'S');
  g.fill(29, 20, 6, 2, 'S');
  g.fillMirror(24, 23, 2, 2, 'S');
  g.fillMirror(14, 34, 4, 2, 'S');

  // 6. 3HP Reinforced Brick citadels & bridgehead bastions
  g.fillMirror(12, 17, 4, 2, 'R');
  g.fillMirror(21, 27, 4, 2, 'R');
  g.fill(29, 29, 6, 2, 'R'); // central HQ shield citadel
  g.fillMirror(8, 20, 3, 2, 'R');

  // 7. Normal Brick walls, avenues, and tactical cover blocks
  g.fillMirror(3, 0, 2, 2, 'B');
  g.fillMirror(21, 0, 3, 3, 'B');
  g.fill(29, 10, 6, 1, 'B'); // north river parapet
  g.fillMirror(14, 11, 5, 1, 'B');
  g.fillMirror(11, 22, 2, 4, 'B');
  g.fillMirror(22, 19, 2, 2, 'B');
  g.fillMirror(4, 35, 6, 2, 'B');
  g.fillMirror(19, 34, 4, 2, 'B');
  g.fill(27, 35, 10, 1, 'B'); // forward HQ screen wall (wide side lanes)
  g.fillMirror(12, 38, 6, 2, 'B');

  // 8. Clear staging corridors for upper-flank spawns (0,8) & (62,8)
  g.clearMirror(0, 8, 5, 3);

  // 9. Eagle HQ + unobstructed spawns
  g.placeBaseHQ(baseGrid.col, baseGrid.row);
  g.clearSpawns([playerSpawns[1], playerSpawns[2], ...enemySpawns]);

  return g.build();
}

/**
 * Stage 2: "02 冰河峡谷" (Frozen River Valley) — 64x42 half-tiles (32x21 full tiles).
 * Grand glacial twin-river valley:
 * - 5 enemy spawn points (top corners, top center, mid-upper flanks at row 10)
 * - Expansive northern glacial snow plateau (rows 2..8) & southern snow corridors
 * - Twin-bay grand river system (rows 16..20) with 4 bridges & central armored island
 * - Massive connected pine forest valleys along both flanks (rows 11..15 & 23..32)
 * - Dramatic Energy Wall canyon gates & Steel defense bulkheads
 * - Centered bottom Eagle HQ (30,40) with full brick enclosure & 1P (26,40) / 2P (34,40) spawns
 */
function buildLevel2Grid(
  baseGrid: GridPoint,
  playerSpawns: Record<1 | 2, GridPoint>,
  enemySpawns: readonly GridPoint[],
): readonly string[] {
  const g = new GridBuilder(GRAND_COLS, GRAND_ROWS);

  // 1. Broad northern glacial snow plateau & southern bridgehead snowfields
  g.fill(6, 2, 52, 7, 'I');
  g.fillMirror(19, 23, 8, 6, 'I');

  // 2. Twin-bay grand River system (rows 16..20) with 4 wide bridges & armored central island
  g.fill(0, 16, 64, 5, 'W');
  // 4 crossings: far-left (6..9), center-left (20..23), center-right (40..43), far-right (54..57)
  g.clearMirror(6, 16, 4, 5);
  g.clearMirror(20, 16, 4, 5);
  // Central armored island (cols 26..37, rows 16..20) with twin causeways
  g.clear(26, 16, 12, 5);
  g.fill(28, 17, 8, 3, 'R');
  g.fill(30, 18, 4, 1, 'S'); // reinforced steel core on island

  // 3. Sprawling connected pine forests along both valley flanks & southern groves
  g.fillMirror(3, 12, 11, 3, 'F');
  g.fillMirror(2, 22, 9, 9, 'F');
  g.fillMirror(11, 25, 6, 5, 'F'); // continuous connected forest expanse

  // 4. Dramatic Energy Wall canyon gates channeling northern & southern approaches
  g.fillMirror(16, 10, 2, 5, 'E');
  g.fill(29, 9, 6, 2, 'E');
  g.fillMirror(14, 31, 2, 5, 'E');

  // 5. Steel wall fortifications & glacial trench bulkheads
  g.fillMirror(22, 3, 3, 3, 'S');
  g.fillMirror(10, 21, 5, 2, 'S'); // south bridgehead steel bunkers
  g.fill(28, 26, 8, 2, 'S'); // central valley steel line
  g.fillMirror(3, 33, 4, 2, 'S');

  // 6. 3HP Reinforced Brick citadels
  g.fillMirror(6, 0, 5, 2, 'R');
  g.fillMirror(17, 22, 2, 4, 'R');
  g.fillMirror(20, 31, 4, 2, 'R');
  g.fill(29, 32, 6, 2, 'R');

  // 7. Normal Brick walls & destructible tactical lanes
  g.fillMirror(12, 4, 4, 2, 'B');
  g.fill(29, 3, 6, 2, 'B');
  g.fillMirror(22, 11, 4, 2, 'B');
  g.fillMirror(15, 27, 3, 2, 'B');
  g.fillMirror(6, 36, 6, 2, 'B');
  g.fillMirror(18, 36, 4, 2, 'B');
  g.fill(27, 36, 10, 1, 'B');

  // 8. Clear staging corridors for upper-flank spawns (0,10) & (62,10)
  g.clearMirror(0, 10, 5, 2);

  // 9. Eagle HQ + unobstructed spawns
  g.placeBaseHQ(baseGrid.col, baseGrid.row);
  g.clearSpawns([playerSpawns[1], playerSpawns[2], ...enemySpawns]);

  return g.build();
}

const STAGE_1_BASE: GridPoint = { col: 30, row: 40 };
const STAGE_1_PLAYER_SPAWNS: Record<1 | 2, GridPoint> = {
  1: { col: 26, row: 40 },
  2: { col: 34, row: 40 },
};
const STAGE_1_ENEMY_SPAWNS: readonly GridPoint[] = [
  { col: 0, row: 0 },
  { col: 30, row: 0 },
  { col: 62, row: 0 },
  { col: 0, row: 8 },
  { col: 62, row: 8 },
];

const STAGE_2_BASE: GridPoint = { col: 30, row: 40 };
const STAGE_2_PLAYER_SPAWNS: Record<1 | 2, GridPoint> = {
  1: { col: 26, row: 40 },
  2: { col: 34, row: 40 },
};
const STAGE_2_ENEMY_SPAWNS: readonly GridPoint[] = [
  { col: 0, row: 0 },
  { col: 30, row: 0 },
  { col: 62, row: 0 },
  { col: 0, row: 10 },
  { col: 62, row: 10 },
];

const STAGE_1_INITIAL_PICKUPS: readonly InitialPickupSpec[] = [
  { kind: 'MACHINE_GUN', col: 22, row: 40 },
  { kind: 'AP_SHELL', col: 38, row: 40 },
  { kind: 'HE_SHELL', col: 24, row: 36 },
  { kind: 'FLAME_SHELL', col: 38, row: 36 },
  { kind: 'MINE_NORMAL', col: 19, row: 38 },
  { kind: 'MINE_HEAVY', col: 43, row: 38 },
  { kind: 'MINE_SUPER', col: 30, row: 32 },
];

const STAGE_2_INITIAL_PICKUPS: readonly InitialPickupSpec[] = [
  { kind: 'MACHINE_GUN', col: 22, row: 40 },
  { kind: 'AP_SHELL', col: 38, row: 40 },
  { kind: 'HE_SHELL', col: 23, row: 36 },
  { kind: 'FLAME_SHELL', col: 39, row: 36 },
  { kind: 'MINE_NORMAL', col: 18, row: 39 },
  { kind: 'MINE_HEAVY', col: 44, row: 39 },
  { kind: 'MINE_SUPER', col: 26, row: 33 },
];

export const LEVELS: readonly LevelDefinition[] = [
  {
    id: 'stage-1',
    name: '01 铁壁前哨',
    description: '超大型全屏综合战场（32×21）：四桥河道、连片密林、中央雪原、钢板与能量墙峡谷',
    cols: GRAND_COLS,
    rows: GRAND_ROWS,
    grid: buildLevel1Grid(STAGE_1_BASE, STAGE_1_PLAYER_SPAWNS, STAGE_1_ENEMY_SPAWNS),
    baseGrid: STAGE_1_BASE,
    playerSpawns: STAGE_1_PLAYER_SPAWNS,
    enemySpawns: STAGE_1_ENEMY_SPAWNS,
    maxActiveEnemies: 7,
    enemyWave: makeWave(28, 7),
    initialPickups: STAGE_1_INITIAL_PICKUPS,
  },
  {
    id: 'stage-2',
    name: '02 冰河峡谷',
    description: '冰原高地与双湾河道（32×21）：五路多线突袭、江心加固堡垒、连片密林与能量墙隘口',
    cols: GRAND_COLS,
    rows: GRAND_ROWS,
    grid: buildLevel2Grid(STAGE_2_BASE, STAGE_2_PLAYER_SPAWNS, STAGE_2_ENEMY_SPAWNS),
    baseGrid: STAGE_2_BASE,
    playerSpawns: STAGE_2_PLAYER_SPAWNS,
    enemySpawns: STAGE_2_ENEMY_SPAWNS,
    maxActiveEnemies: 8,
    enemyWave: makeWave(35, 6),
    initialPickups: STAGE_2_INITIAL_PICKUPS,
  },
];

export function getLevelSummaries(): LevelSummary[] {
  return LEVELS.map((level, index) => ({
    id: level.id,
    index,
    name: level.name,
    description: level.description,
    cols: level.cols,
    rows: level.rows,
    totalEnemies: level.enemyWave.length,
  }));
}
