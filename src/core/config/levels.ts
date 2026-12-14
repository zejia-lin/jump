import type { EnemyType, LevelSummary, TileType } from '../types.ts';

export interface GridPoint {
  col: number;
  row: number;
}

export interface EnemyWaveEntry {
  enemyType: EnemyType;
  shield?: number;
  speedLevel?: number;
  primaryLevel?: number;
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

const WIDESCREEN_COLS = 48; // 24 full tiles (768 logical px)
const WIDESCREEN_ROWS = 34; // 17 full tiles (544 logical px)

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

  /** Paints a rectangle and its horizontal mirror across the 48-col playfield. */
  fillMirror(col: number, row: number, w: number, h: number, ch: string): this {
    this.fill(col, row, w, h, ch);
    this.fill(this.cols - col - w, row, w, h, ch);
    return this;
  }

  clear(col: number, row: number, w: number, h: number): this {
    return this.fill(col, row, w, h, '.');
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

function makeWave(count: number, rapidEvery = 4, shieldedEvery = 5): EnemyWaveEntry[] {
  const wave: EnemyWaveEntry[] = [];
  for (let i = 0; i < count; i++) {
    const isRapid = rapidEvery > 0 && (i + 1) % rapidEvery === 0;
    const isShielded = shieldedEvery > 0 && (i + 1) % shieldedEvery === 0;
    wave.push({
      enemyType: isRapid ? 'RAPID' : 'STANDARD',
      shield: isShielded ? 1 : 0,
      speedLevel: isRapid ? 2 : 0,
      primaryLevel: isRapid ? 1 : 0,
    });
  }
  return wave;
}

/**
 * Stage 1: "01 铁壁前哨" (Iron Bastion) — 48x34 half-tiles (24x17 full tiles).
 * - Broad northern staging avenues with 4 top spawns
 * - Sprawling connected flank forests (ideal for M2 fire spread & camo)
 * - Unbreakable Energy Wall central canyon flanking reinforced 3HP brick bastions
 * - Wide east-west River channel with 3 fortified bridge crossings
 * - Expansive central Snow tundra interlaced with Steel corridors
 * - Classic bottom Eagle HQ (22,32) framed by brick enclosure & 1P/2P spawns
 */
function buildLevel1Grid(
  baseGrid: GridPoint,
  playerSpawns: Record<1 | 2, GridPoint>,
  enemySpawns: readonly GridPoint[],
): readonly string[] {
  const g = new GridBuilder(WIDESCREEN_COLS, WIDESCREEN_ROWS);

  // 1. Broad central snowfields (mid-field rows 15..20)
  g.fill(10, 15, 28, 6, 'I');
  // Northern snow pockets along upper middle avenues
  g.fillMirror(12, 6, 4, 3, 'I');

  // 2. Wide River channel across rows 10..12 with 3 clean bridge crossings
  g.fill(0, 10, 48, 3, 'W');
  // Left bridge (cols 6..9), Center bridge (cols 22..25), Right bridge (cols 38..41)
  g.clear(6, 10, 4, 3);
  g.clear(22, 10, 4, 3);
  g.clear(38, 10, 4, 3);

  // 3. Sprawling connected dense forest zones (upper & lower flanks for fire spread & camo)
  g.fillMirror(0, 4, 6, 5, 'F');
  g.fillMirror(6, 5, 4, 3, 'F'); // connected eastward arm
  g.fillMirror(2, 22, 8, 5, 'F');
  g.fillMirror(10, 23, 4, 3, 'F'); // connected inward forest spur

  // 4. Unbreakable Energy Wall canyon framing upper-center & lower flank anchors
  g.fill(20, 4, 2, 5, 'E');
  g.fill(26, 4, 2, 5, 'E');
  g.fillMirror(14, 17, 2, 3, 'E');

  // 5. Steel wall corridors guarding northern bridgeheads & mid-snow choke points
  g.fillMirror(11, 2, 3, 2, 'S');
  g.fillMirror(19, 14, 2, 2, 'S');
  g.fill(22, 17, 4, 2, 'S');
  g.fillMirror(4, 15, 2, 4, 'S');

  // 6. 3HP Reinforced Brick bastions
  g.fillMirror(10, 13, 3, 2, 'R'); // south bridgehead guardhouses
  g.fillMirror(17, 21, 3, 2, 'R'); // central defensive bunkers
  g.fill(22, 24, 4, 2, 'R'); // central HQ shield bastion
  g.fillMirror(6, 2, 3, 2, 'R'); // upper flank pillboxes

  // 7. Normal Brick walls, avenues, and tactical cover blocks
  g.fillMirror(3, 0, 2, 3, 'B');
  g.fill(22, 0, 4, 3, 'B');
  g.fillMirror(14, 9, 4, 1, 'B'); // north river parapet
  g.fillMirror(8, 16, 2, 4, 'B');
  g.fillMirror(16, 15, 2, 2, 'B');
  g.fillMirror(12, 26, 4, 2, 'B');
  g.fillMirror(2, 28, 6, 2, 'B');
  g.fill(20, 28, 8, 1, 'B'); // forward HQ screen wall (with wide side exits)
  g.fillMirror(10, 30, 4, 2, 'B');

  // 8. Eagle HQ + unobstructed spawns
  g.placeBaseHQ(baseGrid.col, baseGrid.row);
  g.clearSpawns([playerSpawns[1], playerSpawns[2], ...enemySpawns]);

  return g.build();
}

/**
 * Stage 2: "02 冰河峡谷" (Frozen River Valley) — 48x34 half-tiles (24x17 full tiles).
 * - Multi-vector assault with 2 top-center spawns & 2 upper-flank spawns
 * - Broad northern glacial snow highway
 * - Twin sweeping river basins separated by a fortified central island
 * - Massive Energy Wall canyon gates & Steel trench lines
 * - Sprawling connected pine forest corridors along both flanks and mid-south
 * - Heavy 3HP Reinforced Brick twin citadels guarding the river crossings
 */
function buildLevel2Grid(
  baseGrid: GridPoint,
  playerSpawns: Record<1 | 2, GridPoint>,
  enemySpawns: readonly GridPoint[],
): readonly string[] {
  const g = new GridBuilder(WIDESCREEN_COLS, WIDESCREEN_ROWS);

  // 1. Broad northern glacial snow highway & mid-south icy approaches
  g.fill(6, 2, 36, 5, 'I');
  g.fillMirror(16, 18, 5, 5, 'I');

  // 2. Wide twin-basin River across rows 12..15 with 4 crossings & fortified center island
  g.fill(0, 12, 48, 4, 'W');
  // Four bridge crossings: far-left (4..7), center-left (16..19), center-right (28..31), far-right (40..43)
  g.clear(4, 12, 4, 4);
  g.clear(16, 12, 4, 4);
  g.clear(28, 12, 4, 4);
  g.clear(40, 12, 4, 4);
  // Central island between the inner bridges (cols 20..27, rows 12..15)
  g.clear(20, 12, 8, 4);
  g.fill(21, 13, 6, 2, 'R'); // 3HP reinforced island fortress

  // 3. Sprawling connected dense forest zones on flanks & southern ambush belts
  g.fillMirror(2, 8, 9, 3, 'F');
  g.fillMirror(0, 17, 7, 7, 'F');
  g.fillMirror(7, 19, 5, 4, 'F'); // continuous connected forest mass

  // 4. Unbreakable Energy Wall canyon walls channeling central valley combat
  g.fillMirror(13, 7, 2, 4, 'E');
  g.fill(22, 6, 4, 2, 'E');
  g.fillMirror(10, 25, 2, 4, 'E');

  // 5. Steel wall fortifications & valley corridors
  g.fillMirror(19, 2, 2, 3, 'S');
  g.fillMirror(8, 16, 4, 2, 'S'); // southern bridgehead armor
  g.fill(21, 21, 6, 2, 'S'); // central steel bulkhead
  g.fillMirror(2, 26, 3, 2, 'S');

  // 6. 3HP Reinforced Brick citadels
  g.fillMirror(5, 0, 4, 2, 'R');
  g.fillMirror(14, 17, 2, 3, 'R');
  g.fillMirror(15, 25, 3, 2, 'R');
  g.fill(22, 26, 4, 2, 'R');

  // 7. Normal Brick walls & destructible tactical lanes
  g.fillMirror(10, 3, 3, 2, 'B');
  g.fill(22, 0, 4, 3, 'B');
  g.fillMirror(17, 8, 3, 2, 'B');
  g.fillMirror(12, 21, 3, 2, 'B');
  g.fillMirror(4, 29, 5, 2, 'B');
  g.fillMirror(13, 29, 3, 2, 'B');
  g.fill(20, 29, 8, 1, 'B');

  // 8. Eagle HQ + unobstructed spawns (plus clear exit corridors for upper-flank spawns)
  g.clear(0, 6, 4, 2);
  g.clear(44, 6, 4, 2);
  g.placeBaseHQ(baseGrid.col, baseGrid.row);
  g.clearSpawns([playerSpawns[1], playerSpawns[2], ...enemySpawns]);

  return g.build();
}

const STAGE_1_BASE: GridPoint = { col: 22, row: 32 };
const STAGE_1_PLAYER_SPAWNS: Record<1 | 2, GridPoint> = {
  1: { col: 18, row: 32 },
  2: { col: 26, row: 32 },
};
const STAGE_1_ENEMY_SPAWNS: readonly GridPoint[] = [
  { col: 0, row: 0 },
  { col: 16, row: 0 },
  { col: 30, row: 0 },
  { col: 46, row: 0 },
];

const STAGE_2_BASE: GridPoint = { col: 22, row: 32 };
const STAGE_2_PLAYER_SPAWNS: Record<1 | 2, GridPoint> = {
  1: { col: 18, row: 32 },
  2: { col: 26, row: 32 },
};
const STAGE_2_ENEMY_SPAWNS: readonly GridPoint[] = [
  { col: 0, row: 6 },
  { col: 16, row: 0 },
  { col: 30, row: 0 },
  { col: 46, row: 6 },
];

export const LEVELS: readonly LevelDefinition[] = [
  {
    id: 'stage-1',
    name: '01 铁壁前哨',
    description: '宽银幕大型综合战场（24×17）：宽阔河道三桥、连片密林、中央雪原、钢板与能量墙峡谷',
    cols: WIDESCREEN_COLS,
    rows: WIDESCREEN_ROWS,
    grid: buildLevel1Grid(STAGE_1_BASE, STAGE_1_PLAYER_SPAWNS, STAGE_1_ENEMY_SPAWNS),
    baseGrid: STAGE_1_BASE,
    playerSpawns: STAGE_1_PLAYER_SPAWNS,
    enemySpawns: STAGE_1_ENEMY_SPAWNS,
    maxActiveEnemies: 5,
    enemyWave: makeWave(16, 4, 5),
  },
  {
    id: 'stage-2',
    name: '02 冰河峡谷',
    description: '冰原高地与双湾河道（24×17）：四路侧翼突袭、江心加固堡垒、连片密林带与能量墙隘口',
    cols: WIDESCREEN_COLS,
    rows: WIDESCREEN_ROWS,
    grid: buildLevel2Grid(STAGE_2_BASE, STAGE_2_PLAYER_SPAWNS, STAGE_2_ENEMY_SPAWNS),
    baseGrid: STAGE_2_BASE,
    playerSpawns: STAGE_2_PLAYER_SPAWNS,
    enemySpawns: STAGE_2_ENEMY_SPAWNS,
    maxActiveEnemies: 6,
    enemyWave: makeWave(20, 3, 4),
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
