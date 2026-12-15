import { ALL_EQUIPMENT_TYPES } from '../entities/Pickup.ts';
import type {
  EnemyType,
  EquipmentType,
  LevelSummary,
  PickupKind,
  TileType,
} from '../types.ts';

export interface GridPoint {
  col: number;
  row: number;
}

export interface InitialPickupSpec {
  kind: PickupKind;
  col: number;
  row: number;
  /** Remaining lifetime in seconds; defaults to null (persistent showcase crate). */
  ttl?: number | null;
}

export interface EnemyWaveEntry {
  enemyType: EnemyType;
  shield?: number;
  speedLevel?: number;
  primaryLevel?: number;
  colorVariant?: number;
  isElite?: boolean;
  equipment?: EquipmentType | null;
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

function makeWave(count: number): EnemyWaveEntry[] {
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
  let eliteEquipmentIdx = 0;
  let regularEquipmentIdx = 0;

  for (let i = 0; i < count; i++) {
    const enemyType = ALL_ENEMY_CLASSES[i % ALL_ENEMY_CLASSES.length];
    const base = getDefaultEnemyStats(enemyType);
    const seen = classCounts[enemyType]++;

    // Every 4th enemy is a red-flashing elite guaranteed to carry a cycled equipment
    const isElite = (i + 1) % 4 === 0;
    let equipment: EquipmentType | null = null;
    if (isElite) {
      equipment = ALL_EQUIPMENT_TYPES[eliteEquipmentIdx++ % ALL_EQUIPMENT_TYPES.length];
    } else if (i % 4 === 1) {
      // ~25% of non-elite enemies also carry a cycled equipment
      equipment = ALL_EQUIPMENT_TYPES[regularEquipmentIdx++ % ALL_EQUIPMENT_TYPES.length];
    }

    wave.push({
      enemyType,
      shield: base.shield,
      speedLevel: base.speedLevel,
      primaryLevel: base.primaryLevel,
      colorVariant: seen % 3,
      isElite,
      equipment,
    });
  }
  return wave;
}

/**
 * Stage 1: "01 铁壁前哨" (Iron Bastion) — 64x42 half-tiles (32x21 full tiles).
 * Includes neatly arranged unobstructed southern flank Demo Showcase (weapons, 4 equipment, 12 powerups).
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
 * Pure combat stage with no demo showcase — all weapons & powerups earned via enemy drops.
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

/**
 * Stage 1 Demo Showcase (ttl: null) neatly arranged along the open southern flanks
 * so players can immediately test every special weapon, equipment gear, and classic powerup.
 * Every 2x2 footprint sits on verified EMPTY cells away from Base HQ and player spawns.
 */
const STAGE_1_DEMO_SHOWCASE: readonly InitialPickupSpec[] = [
  // Left southern showcase — 4 special secondary weapons (right beside 1P)
  { kind: 'AP_SHELL', col: 22, row: 40, ttl: null },
  { kind: 'HE_SHELL', col: 19, row: 40, ttl: null },
  { kind: 'FLAME_SHELL', col: 16, row: 40, ttl: null },
  { kind: 'MINE', col: 13, row: 40, ttl: null },
  // Left southern showcase — 4 equipment crates
  { kind: 'AMPHIBIOUS', col: 2, row: 38, ttl: null },
  { kind: 'SNOW_TREADS', col: 6, row: 38, ttl: null },
  { kind: 'FRONTAL_ARMOR', col: 2, row: 40, ttl: null },
  { kind: 'CAMOUFLAGE', col: 6, row: 40, ttl: null },

  // Right southern showcase — 17 classic powerups (T1/T2 along row 40, T3/T4 & scores along upper shelf)
  { kind: 'UPGRADE_PRIMARY', col: 38, row: 40, ttl: null },
  { kind: 'UPGRADE_SPEED', col: 41, row: 40, ttl: null },
  { kind: 'ARMOR_UP', col: 44, row: 40, ttl: null },
  { kind: 'AMMO_CRATE', col: 47, row: 40, ttl: null },
  { kind: 'HELMET', col: 50, row: 40, ttl: null },
  { kind: 'SHOVEL', col: 53, row: 40, ttl: null },
  { kind: 'FIRE_EXTINGUISHER', col: 56, row: 40, ttl: null },
  { kind: 'MINE_SWEEPER', col: 59, row: 40, ttl: null },
  { kind: 'SPIDER_WEB', col: 38, row: 37, ttl: null },
  { kind: 'GRENADE', col: 41, row: 37, ttl: null },
  { kind: 'SUPER_STAR', col: 22, row: 37, ttl: null },
  { kind: 'SCORE_200', col: 19, row: 37, ttl: null },
  { kind: 'SCORE_500', col: 44, row: 37, ttl: null },
  { kind: 'SCORE_1000', col: 52, row: 38, ttl: null },
  { kind: 'SCORE_2000', col: 10, row: 40, ttl: null },
  { kind: 'EXTRA_LIFE', col: 55, row: 38, ttl: null },
  { kind: 'GOLDEN_EAGLE', col: 59, row: 38, ttl: null },
];

export const LEVELS: readonly LevelDefinition[] = [
  {
    id: 'stage-1',
    name: '01 铁壁前哨',
    description: '超大型全屏综合战场（32×21）：四桥河道、连片密林、中央雪原、钢板与能量墙峡谷（含南部测试摆摊区）',
    cols: GRAND_COLS,
    rows: GRAND_ROWS,
    grid: buildLevel1Grid(STAGE_1_BASE, STAGE_1_PLAYER_SPAWNS, STAGE_1_ENEMY_SPAWNS),
    baseGrid: STAGE_1_BASE,
    playerSpawns: STAGE_1_PLAYER_SPAWNS,
    enemySpawns: STAGE_1_ENEMY_SPAWNS,
    maxActiveEnemies: 7,
    enemyWave: makeWave(28),
    initialPickups: STAGE_1_DEMO_SHOWCASE,
  },
  {
    id: 'stage-2',
    name: '02 冰河峡谷',
    description: '冰原高地与双湾河道（32×21）：纯实战无摆摊，全凭击毁敌军与红闪精英获取特种副武器与稀有道具',
    cols: GRAND_COLS,
    rows: GRAND_ROWS,
    grid: buildLevel2Grid(STAGE_2_BASE, STAGE_2_PLAYER_SPAWNS, STAGE_2_ENEMY_SPAWNS),
    baseGrid: STAGE_2_BASE,
    playerSpawns: STAGE_2_PLAYER_SPAWNS,
    enemySpawns: STAGE_2_ENEMY_SPAWNS,
    maxActiveEnemies: 8,
    enemyWave: makeWave(35),
    initialPickups: [],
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
