import type {
  EnemyType,
  EquipmentType,
  LevelSummary,
  PickupKind,
  TileType,
} from '../types.ts';
import {
  CHAPTER_1_STAGES,
  STAGE_00_TRAINING,
} from './stages/chapter0_1.ts';
import { CHAPTER_2_STAGES } from './stages/chapter2.ts';
import { CHAPTER_3_STAGES } from './stages/chapter3.ts';
import { CHAPTER_4_STAGES } from './stages/chapter4.ts';
import { CHAPTER_5_STAGES } from './stages/chapter5.ts';

export { getDefaultEnemyStats } from './stages/stageBuilder.ts';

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

/**
 * Full 50+1 Stage Campaign:
 * - Index 0: `stage-00` ("00 装备靶场") — full weapon/equipment/powerup training range
 * - Indices 1..10: Chapter 1 ("铁壁防线")
 * - Indices 11..20: Chapter 2 ("奇观水火")
 * - Indices 21..30: Chapter 3 ("极地航母")
 * - Indices 31..40: Chapter 4 ("矩阵奇迹")
 * - Indices 41..50: Chapter 5 ("终极情怀")
 */
export const LEVELS: readonly LevelDefinition[] = [
  STAGE_00_TRAINING,
  ...CHAPTER_1_STAGES,
  ...CHAPTER_2_STAGES,
  ...CHAPTER_3_STAGES,
  ...CHAPTER_4_STAGES,
  ...CHAPTER_5_STAGES,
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
