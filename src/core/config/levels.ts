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
  baseGrid: GridPoint; // top-left half-tile of 2x2 Base Eagle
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
 * Level 1: 15x15 full tiles (30x30 half-tiles = 480x480 px).
 * Showcases all 7 terrains:
 * - Normal brick (B) corridors & base wall
 * - Reinforced 3HP brick (R) central bunkers
 * - Steel walls (S) guarding mid lanes
 * - Unbreakable Energy Walls (E) framing flanks & core pillars
 * - Dense Forest (F) ambush pockets
 * - River (W) moats with bridges
 * - Snow (I) slippery mid-lane approaches
 */
const LEVEL_1_GRID: readonly string[] = [
  '..BBBB......SS..SS......BBBB..', // 00 (spawns at 0..1, 14..15, 28..29)
  '..BBBB......SS..SS......BBBB..', // 01
  '..BB....RR..........RR....BB..', // 02
  '..BB....RR..........RR....BB..', // 03
  '..BB....RR..EEEEEE..RR....BB..', // 04
  '..BB........EEEEEE........BB..', // 05
  '......FFFF..........FFFF......', // 06
  '......FFFF..........FFFF......', // 07
  '..WW..FFFF..BBBBBB..FFFF..WW..', // 08
  '..WW..FFFF..BBBBBB..FFFF..WW..', // 09
  'WWWWWW......BB..BB......WWWWWW', // 10
  'WWWWWW......BB..BB......WWWWWW', // 11
  '........IIII......IIII........', // 12
  '........IIII......IIII........', // 13
  '..SS..RRIIII..SS..IIIIRR..SS..', // 14
  '..SS..RRIIII..SS..IIIIRR..SS..', // 15
  '........IIII......IIII........', // 16
  '........IIII......IIII........', // 17
  '..EE....BBBB......BBBB....EE..', // 18
  '..EE....BBBB......BBBB....EE..', // 19
  '..BB..........RR..........BB..', // 20
  '..BB..........RR..........BB..', // 21
  '..BB..FFFF....RR....FFFF..BB..', // 22
  '..BB..FFFF..........FFFF..BB..', // 23
  '......FFFF..BBBBBB..FFFF......', // 24
  '............BBBBBB............', // 25
  '..BBBB..................BBBB..', // 26
  '..BBBB.......BBBB.......BBBB..', // 27 (base top wall 13..16)
  '.............BQQB.............', // 28 (P1: 10..11, Base: 14..15, P2: 18..19)
  '.............BQQB.............', // 29
];

/**
 * Level 2: 15x15 full tiles (30x30 half-tiles = 480x480 px).
 * "Frozen River Valley": Wide central river crossing, snow highways,
 * dense forest flanks, reinforced brick citadels, steel/energy strongpoints.
 */
const LEVEL_2_GRID: readonly string[] = [
  '..RRRR..................RRRR..', // 00
  '..RRRR..................RRRR..', // 01
  '........BBBB......BBBB........', // 02
  '........BBBB......BBBB........', // 03
  '..FFFF..SS..EEEEEE..SS..FFFF..', // 04
  '..FFFF..SS..EEEEEE..SS..FFFF..', // 05
  '..FFFF..................FFFF..', // 06
  '..FFFF..IIIIIIIIIIIIII..FFFF..', // 07
  '........IIIIIIIIIIIIII........', // 08
  '....RR..IIII..SS..IIII..RR....', // 09
  '....RR..IIII..SS..IIII..RR....', // 10
  'WWWWWW....BBBB..BBBB....WWWWWW', // 11
  'WWWWWW....BBBB..BBBB....WWWWWW', // 12
  'WWWWWW..................WWWWWW', // 13
  '........EE..RRRRRR..EE........', // 14
  '........EE..RRRRRR..EE........', // 15
  '..BBBB..................BBBB..', // 16
  '..BBBB..FFFF......FFFF..BBBB..', // 17
  '..SS....FFFF..II..FFFF....SS..', // 18
  '..SS....FFFF..II..FFFF....SS..', // 19
  '........FFFF..II..FFFF........', // 20
  '..RR..........II..........RR..', // 21
  '..RR..BBBB..........BBBB..RR..', // 22
  '......BBBB..SSSSSS..BBBB......', // 23
  '..FFFF..................FFFF..', // 24
  '..FFFF..................FFFF..', // 25
  '......BB..............BB......', // 26
  '......BB.....BBBB.....BB......', // 27
  '.............BQQB.............', // 28
  '.............BQQB.............', // 29
];

export const LEVELS: readonly LevelDefinition[] = [
  {
    id: 'stage-1',
    name: '01 铁壁前哨',
    description: '全7种地形综合阵地：砖墙、3血加固砖、钢板、能量墙、密林、河道与雪地',
    cols: 30,
    rows: 30,
    grid: LEVEL_1_GRID,
    baseGrid: { col: 14, row: 28 },
    playerSpawns: {
      1: { col: 10, row: 28 },
      2: { col: 18, row: 28 },
    },
    enemySpawns: [
      { col: 0, row: 0 },
      { col: 14, row: 0 },
      { col: 28, row: 0 },
    ],
    maxActiveEnemies: 4,
    enemyWave: makeWave(12, 4, 5),
  },
  {
    id: 'stage-2',
    name: '02 冰河峡谷',
    description: '宽阔河道与冰雪高速通道，两侧密林掩体与能量墙堡垒交错',
    cols: 30,
    rows: 30,
    grid: LEVEL_2_GRID,
    baseGrid: { col: 14, row: 28 },
    playerSpawns: {
      1: { col: 10, row: 28 },
      2: { col: 18, row: 28 },
    },
    enemySpawns: [
      { col: 0, row: 0 },
      { col: 14, row: 0 },
      { col: 28, row: 0 },
    ],
    maxActiveEnemies: 5,
    enemyWave: makeWave(16, 3, 4),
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
