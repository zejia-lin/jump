import type {
  GridPoint,
  InitialPickupSpec,
  LevelDefinition,
} from '../levels.ts';
import {
  GRAND_COLS,
  GRAND_ROWS,
  STANDARD_BASE,
  STANDARD_ENEMY_SPAWNS,
  STANDARD_PLAYER_SPAWNS,
  StageBuilder,
  makeStageWave,
} from './stageBuilder.ts';

const FLANK_ROW_10_SPAWNS: readonly GridPoint[] = [
  { col: 0, row: 0 },
  { col: 30, row: 0 },
  { col: 62, row: 0 },
  { col: 0, row: 10 },
  { col: 62, row: 10 },
];

const FLANK_ROW_6_SPAWNS: readonly GridPoint[] = [
  { col: 0, row: 0 },
  { col: 30, row: 0 },
  { col: 62, row: 0 },
  { col: 0, row: 6 },
  { col: 62, row: 6 },
];

/**
 * Helper: mathematical 5-point star polygon check (aspect-ratio scaled for 64x42 half-tile grid).
 */
function isInsideFivePointStar(
  col: number,
  row: number,
  cx: number,
  cy: number,
  outerRx: number,
  outerRy: number,
  innerRatio = 0.42,
): boolean {
  const verts: Array<[number, number]> = [];
  for (let i = 0; i < 10; i++) {
    const angle = -Math.PI / 2 + (i * Math.PI) / 5;
    const scale = i % 2 === 0 ? 1 : innerRatio;
    verts.push([
      cx + Math.cos(angle) * outerRx * scale,
      cy + Math.sin(angle) * outerRy * scale,
    ]);
  }

  let inside = false;
  for (let i = 0, j = verts.length - 1; i < verts.length; j = i++) {
    const [xi, yi] = verts[i];
    const [xj, yj] = verts[j];
    const intersect =
      yi > row !== yj > row &&
      col < ((xj - xi) * (row - yi)) / (yj - yi) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

/**
 * Stage 00: "00 装备靶场" — Complete Equipment, Special Weapon & Powerup Proving Ground.
 * Contains ALL 7 terrains + verified 100% EMPTY southern showcase holding:
 * - ALL 4 special secondary weapons (AP_SHELL, HE_SHELL, FLAME_SHELL, MINE)
 * - ALL 5 equipment items (AMPHIBIOUS, SNOW_TREADS, FRONTAL_ARMOR, CAMOUFLAGE, RAINBOW_FRAME)
 * - ALL 17 classic powerups
 */
const STAGE_00_SHOWCASE_PICKUPS: readonly InitialPickupSpec[] = [
  // Left upper shelf (row 37) — ALL 5 equipment crates
  { kind: 'AMPHIBIOUS', col: 2, row: 37, ttl: null },
  { kind: 'SNOW_TREADS', col: 6, row: 37, ttl: null },
  { kind: 'FRONTAL_ARMOR', col: 10, row: 37, ttl: null },
  { kind: 'CAMOUFLAGE', col: 14, row: 37, ttl: null },
  { kind: 'RAINBOW_FRAME', col: 18, row: 37, ttl: null },

  // Left lower shelf (row 40) — 4 Score crates + ALL 4 special secondary weapons (right beside 1P)
  { kind: 'SCORE_200', col: 1, row: 40, ttl: null },
  { kind: 'SCORE_500', col: 4, row: 40, ttl: null },
  { kind: 'SCORE_1000', col: 7, row: 40, ttl: null },
  { kind: 'SCORE_2000', col: 10, row: 40, ttl: null },
  { kind: 'MINE', col: 14, row: 40, ttl: null },
  { kind: 'FLAME_SHELL', col: 17, row: 40, ttl: null },
  { kind: 'HE_SHELL', col: 20, row: 40, ttl: null },
  { kind: 'AP_SHELL', col: 23, row: 40, ttl: null },

  // Right lower shelf (row 40) — 8 core classic powerups (right beside 2P)
  { kind: 'UPGRADE_PRIMARY', col: 38, row: 40, ttl: null },
  { kind: 'UPGRADE_SPEED', col: 41, row: 40, ttl: null },
  { kind: 'ARMOR_UP', col: 44, row: 40, ttl: null },
  { kind: 'SUPER_STAR', col: 47, row: 40, ttl: null },
  { kind: 'AMMO_CRATE', col: 50, row: 40, ttl: null },
  { kind: 'HELMET', col: 53, row: 40, ttl: null },
  { kind: 'SHOVEL', col: 56, row: 40, ttl: null },
  { kind: 'GOLDEN_EAGLE', col: 59, row: 40, ttl: null },

  // Right upper shelf (row 37) — 5 tactical classic powerups
  { kind: 'SPIDER_WEB', col: 38, row: 37, ttl: null },
  { kind: 'GRENADE', col: 42, row: 37, ttl: null },
  { kind: 'EXTRA_LIFE', col: 46, row: 37, ttl: null },
  { kind: 'FIRE_EXTINGUISHER', col: 50, row: 37, ttl: null },
  { kind: 'MINE_SWEEPER', col: 54, row: 37, ttl: null },
];

function buildStage00Grid(): readonly string[] {
  const g = new StageBuilder(GRAND_COLS, GRAND_ROWS);

  // 1. Biome proving grounds across north & mid-field
  // Central & northern glacial snow skating zone
  g.fill(18, 17, 28, 14, 'I');
  g.fill(9, 2, 13, 10, 'I');
  // East wildfire & camouflage pine forest range + West ambush grove
  g.fill(43, 2, 19, 14, 'F');
  g.fill(45, 17, 17, 17, 'F');
  g.fill(2, 17, 16, 17, 'F');
  // Grand east-west river test channel with 4 bridges + amphibious wading basins
  g.fill(0, 12, 64, 4, 'W');
  g.clear(7, 12, 4, 4);
  g.clear(21, 12, 4, 4);
  g.clear(39, 12, 4, 4);
  g.clear(53, 12, 4, 4);
  g.fillLayered(28, 13, 8, 2, 'B', 'R');

  // 2. West ballistic firing range (brick, grey-brick, steel & energy wall live-fire bays)
  g.fillLayered(3, 2, 6, 4, 'B', 'R');
  g.fillLayered(12, 2, 7, 4, 'B', 'R');
  g.fill(4, 7, 4, 2, 'S');
  g.fillLayered(11, 8, 8, 3, 'B', 'R');
  g.fill(22, 3, 2, 6, 'E');
  g.fill(40, 3, 2, 6, 'E');

  // 3. Northern center target bunker & East forest pillboxes
  g.fillLayered(26, 3, 12, 4, 'B', 'R');
  g.clear(30, 3, 4, 4);
  g.fill(28, 8, 8, 2, 'R');
  g.fillLayered(45, 3, 8, 4, 'B', 'R');
  g.fillLayered(45, 8, 7, 3, 'B', 'R');
  g.fill(55, 5, 4, 2, 'S');

  // 4. Mid-field layered training obstacles & steel/energy test targets
  g.fillLayeredMirror(4, 18, 8, 4, 'B', 'R');
  g.fillLayeredMirror(14, 18, 6, 3, 'B', 'R');
  g.fillLayered(27, 18, 10, 3, 'B', 'R');
  g.fill(29, 22, 6, 2, 'S');
  g.fillMirror(17, 22, 2, 4, 'E');
  g.fillLayeredMirror(4, 24, 9, 4, 'B', 'R');
  g.fillLayeredMirror(16, 28, 7, 4, 'B', 'R');
  g.fillLayered(27, 27, 10, 4, 'B', 'R');

  // 5. Southern tactical breastwork above showcase plaza (rows 32..35)
  g.fillLayeredMirror(3, 32, 9, 3, 'B', 'R');
  g.fillMirror(14, 33, 4, 2, 'S');
  g.fillLayeredMirror(19, 33, 6, 2, 'B', 'R');
  g.placeForwardHQDefense(STANDARD_BASE.col, STANDARD_BASE.row);

  // 6. Guarantee 100% EMPTY unobstructed southern showcase plaza (rows 36..41)
  g.clear(1, 36, 24, 6);
  g.clear(38, 36, 25, 6);

  // Clear upper flank spawn exits
  g.clearMirror(0, 8, 5, 3);
  g.placeBaseHQ(STANDARD_BASE.col, STANDARD_BASE.row);
  g.clearSpawns([
    STANDARD_PLAYER_SPAWNS[1],
    STANDARD_PLAYER_SPAWNS[2],
    ...STANDARD_ENEMY_SPAWNS,
  ]);

  return g.build();
}

export const STAGE_00_TRAINING: LevelDefinition = {
  id: 'stage-00',
  name: '00 装备靶场',
  description:
    '全地形综合装备靶场：涵盖 7 种地形与南部完整摆摊区（4 种副武器、5 种装备含彩虹框架、17 种经典道具），随心试装练靶！',
  cols: GRAND_COLS,
  rows: GRAND_ROWS,
  grid: buildStage00Grid(),
  baseGrid: STANDARD_BASE,
  playerSpawns: STANDARD_PLAYER_SPAWNS,
  enemySpawns: STANDARD_ENEMY_SPAWNS,
  maxActiveEnemies: 6,
  enemyWave: makeStageWave(24),
  initialPickups: STAGE_00_SHOWCASE_PICKUPS,
};

/**
 * Stage 01: "01 铁壁前哨" — Classic Tank 2004 high-density layered brick+grey city.
 */
function buildStage01Grid(): readonly string[] {
  const g = new StageBuilder(GRAND_COLS, GRAND_ROWS);

  // Dense biome base layers (walkable forest & snow fill alleys instead of bare dirt)
  g.fillMirror(1, 2, 13, 10, 'F');
  g.fillMirror(1, 17, 13, 19, 'F');
  g.fill(14, 17, 36, 13, 'I');
  g.fillMirror(14, 2, 11, 9, 'I');
  g.fillMirror(14, 31, 11, 8, 'F');

  // East-west river moat with 4 tight bridges + central island bastion
  g.fill(0, 12, 64, 4, 'W');
  g.clearMirror(8, 12, 3, 4);
  g.clearMirror(21, 12, 3, 4);
  g.clear(28, 12, 8, 4);
  g.fillLayered(29, 13, 6, 2, 'B', 'R');

  // Classic Tank 2004 dense brick-wrapped-grey city blocks (northern urban grid)
  g.fillLayeredMirror(3, 0, 7, 3, 'B', 'R');
  g.fillLayeredMirror(12, 2, 9, 4, 'B', 'R');
  g.fillLayered(23, 2, 18, 4, 'B', 'R');
  g.clear(30, 2, 4, 4);
  g.fillLayeredMirror(4, 5, 7, 3, 'B', 'R');
  g.fillLayeredMirror(13, 8, 9, 3, 'B', 'R');
  g.fillLayered(26, 8, 12, 3, 'B', 'R');

  // Mid-field tight alley blocks + Steel/Energy checkpoints
  g.fillLayeredMirror(3, 17, 9, 4, 'B', 'R');
  g.fillLayeredMirror(14, 17, 9, 3, 'B', 'R');
  g.fillLayered(26, 17, 12, 3, 'B', 'R');
  g.fillLayeredMirror(3, 23, 10, 4, 'B', 'R');
  g.fillLayeredMirror(18, 22, 7, 4, 'B', 'R');
  g.fill(28, 22, 8, 3, 'S');
  g.clear(30, 23, 4, 1);

  // Energy canyon pillars & Steel corner blockhouses
  g.fill(24, 4, 2, 5, 'E');
  g.fill(38, 4, 2, 5, 'E');
  g.fillMirror(15, 21, 2, 5, 'E');
  g.fillMirror(5, 18, 2, 2, 'S');
  g.fillMirror(13, 33, 4, 2, 'S');

  // Southern dense urban blocks + fortified forward HQ screen
  g.fillLayeredMirror(3, 29, 9, 4, 'B', 'R');
  g.fillLayeredMirror(18, 28, 7, 4, 'B', 'R');
  g.fillLayered(27, 27, 10, 4, 'B', 'R');
  g.fillLayeredMirror(2, 35, 10, 4, 'B', 'R');
  g.fillLayeredMirror(15, 36, 9, 4, 'B', 'R');
  g.placeForwardHQDefense(STANDARD_BASE.col, STANDARD_BASE.row);

  g.clearMirror(0, 8, 4, 3);
  g.placeBaseHQ(STANDARD_BASE.col, STANDARD_BASE.row);
  g.clearSpawns([
    STANDARD_PLAYER_SPAWNS[1],
    STANDARD_PLAYER_SPAWNS[2],
    ...STANDARD_ENEMY_SPAWNS,
  ]);
  return g.build();
}

/**
 * Stage 02: "02 蜂巢街区" — Ultra-dense honeycomb staggered masonry alleys + forest pockets.
 */
function buildStage02Grid(): readonly string[] {
  const g = new StageBuilder(GRAND_COLS, GRAND_ROWS);

  // Alternating walkable forest & snow honeycomb pockets
  g.fill(1, 2, 62, 37, 'F');
  for (let row = 4; row <= 32; row += 10) {
    g.fill(14, row, 36, 5, 'I');
  }

  // Twin side drainage canals with brick causeways
  g.fillMirror(2, 16, 12, 3, 'W');
  g.clearMirror(7, 16, 3, 3);
  g.fill(26, 15, 12, 3, 'W');
  g.clear(30, 15, 4, 3);

  // 5 staggered honeycomb tiers of layered brick-wrapped-grey hexagonal cells
  const tiers = [
    { row: 2, offset: 4 },
    { row: 8, offset: 8 },
    { row: 14, offset: 4 },
    { row: 20, offset: 8 },
    { row: 26, offset: 4 },
    { row: 32, offset: 8 },
  ];
  for (const tier of tiers) {
    for (let col = tier.offset; col <= GRAND_COLS - 10; col += 10) {
      // Skip directly over the central river gap & HQ forward shield center
      if (tier.row === 14 && col >= 24 && col <= 36) continue;
      if (tier.row === 32 && col >= 24 && col <= 36) continue;
      // 7x4 hexagonal-cut layered block
      g.fillLayered(col, tier.row, 7, 4, 'B', 'R');
      // Trim corners to forest/empty for crisp diagonal honeycomb rhythm
      g.setCell(col, tier.row, '.');
      g.setCell(col + 6, tier.row, '.');
      g.setCell(col, tier.row + 3, '.');
      g.setCell(col + 6, tier.row + 3, '.');
    }
  }

  // Steel hexagonal hub anchors & Energy lane dividers
  g.fill(29, 20, 6, 3, 'S');
  g.fillMirror(18, 9, 3, 2, 'S');
  g.fillMirror(14, 27, 3, 2, 'S');
  g.fillMirror(22, 14, 2, 5, 'E');
  g.fillMirror(10, 21, 2, 4, 'E');
  g.fill(29, 8, 6, 2, 'E');

  // Southern flank honeycomb masonry + forward HQ defense
  g.fillLayeredMirror(2, 36, 9, 4, 'B', 'R');
  g.fillLayeredMirror(14, 37, 9, 3, 'B', 'R');
  g.placeForwardHQDefense(STANDARD_BASE.col, STANDARD_BASE.row);

  // Clean vertical/horizontal honeycomb exits for spawns
  g.clearMirror(0, 0, 4, 3);
  g.clear(29, 0, 6, 3);
  g.clearMirror(0, 8, 4, 3);
  g.placeBaseHQ(STANDARD_BASE.col, STANDARD_BASE.row);
  g.clearSpawns([
    STANDARD_PLAYER_SPAWNS[1],
    STANDARD_PLAYER_SPAWNS[2],
    ...STANDARD_ENEMY_SPAWNS,
  ]);
  return g.build();
}

/**
 * Stage 03: "03 威尼斯水迷宫" — Water maze! 60%+ river canals, Venetian islands & brick bridges
 * + 2 persistent AMPHIBIOUS crates near player spawns + heavy amphibious enemy fleet!
 */
const STAGE_03_AMPHIBIOUS_CRATES: readonly InitialPickupSpec[] = [
  { kind: 'AMPHIBIOUS', col: 22, row: 40, ttl: null },
  { kind: 'AMPHIBIOUS', col: 40, row: 40, ttl: null },
];

function buildStage03Grid(): readonly string[] {
  const g = new StageBuilder(GRAND_COLS, GRAND_ROWS);

  // 1. Vast Venetian Lagoon covering nearly the entire battlefield
  g.fill(0, 2, 64, 36, 'W');

  // 2. Walkable Venetian dry-stone bridges & causeways (connects ALL spawns & HQ even on foot!)
  // Top harbor promenade
  g.clear(0, 0, 64, 2);
  // 5 crisp 2-wide vertical marble canal causeways connecting north promenade straight to southern apron
  g.fillMirror(2, 2, 2, 37, 'I');
  g.fillMirror(16, 2, 2, 37, 'I');
  g.fill(31, 2, 2, 36, 'I');
  // 3 crisp 2-wide horizontal Venetian arch bridges
  g.clear(2, 8, 60, 2);
  g.clear(2, 19, 60, 2);
  g.clear(2, 30, 60, 2);
  // Southern waterfront promenade linking all 5 causeways cleanly to player spawns & HQ
  g.clear(2, 37, 60, 2);

  // 3. Compact fortified Venetian brick-and-grey-brick islands rising out of the wide blue canals
  g.fillLayeredMirror(6, 3, 7, 4, 'B', 'R');
  g.fillLayeredMirror(21, 3, 7, 4, 'B', 'R');

  // Upper-mid canal islands with gardens (F) & marble snow plazas (I)
  g.fillMirror(6, 12, 8, 5, 'F');
  g.fillLayeredMirror(7, 13, 6, 3, 'B', 'R');
  g.fillMirror(20, 11, 9, 7, 'I');
  g.fillLayeredMirror(21, 12, 7, 5, 'B', 'R');

  // Lower-mid canal islands
  g.fillMirror(5, 22, 10, 7, 'I');
  g.fillLayeredMirror(6, 23, 8, 5, 'B', 'R');
  g.fillMirror(21, 23, 7, 5, 'F');
  g.fillLayeredMirror(22, 24, 5, 3, 'B', 'R');

  // 4. Breakable brick canal-bridge tollgates (plus keeps canals & bridges visually rich!)
  g.fill(30, 12, 4, 2, 'B');
  g.fill(30, 24, 4, 2, 'B');
  g.fillMirror(16, 14, 2, 2, 'B');
  g.fillMirror(16, 25, 2, 2, 'B');
  g.fillMirror(8, 8, 4, 2, 'B');
  g.fillMirror(22, 19, 4, 2, 'B');
  g.fillMirror(8, 30, 4, 2, 'B');

  // 5. Harbor Steel breakwaters & Energy lighthouse pylons
  g.fillMirror(10, 14, 2, 2, 'S');
  g.fillMirror(23, 4, 2, 2, 'S');
  g.fill(30, 16, 4, 2, 'R');
  g.fillMirror(11, 24, 2, 3, 'E');
  g.fillMirror(26, 15, 2, 3, 'E');

  // 6. Southern waterfront seawalls & fortified HQ (leaving (22,40) & (40,40) 100% EMPTY for AMPHIBIOUS!)
  g.fillLayeredMirror(4, 33, 10, 3, 'B', 'R');
  g.fillLayeredMirror(18, 33, 6, 3, 'B', 'R');
  g.fillLayeredMirror(2, 38, 10, 3, 'B', 'R');
  g.fillMirror(13, 38, 6, 3, 'F');
  g.placeForwardHQDefense(STANDARD_BASE.col, STANDARD_BASE.row);

  // Guarantee verified EMPTY cells for the 2 AMPHIBIOUS crates & flanking spawns
  g.clear(21, 39, 4, 3);
  g.clear(39, 39, 4, 3);
  g.clearMirror(0, 8, 4, 3);
  g.placeBaseHQ(STANDARD_BASE.col, STANDARD_BASE.row);
  g.clearSpawns([
    STANDARD_PLAYER_SPAWNS[1],
    STANDARD_PLAYER_SPAWNS[2],
    ...STANDARD_ENEMY_SPAWNS,
  ]);
  return g.build();
}

/**
 * Stage 04: "04 烈火红杉林" — Dense 75%+ interconnected redwood forests hiding grey-brick bunkers.
 */
function buildStage04Grid(): readonly string[] {
  const g = new StageBuilder(GRAND_COLS, GRAND_ROWS);

  // 1. Massive interconnected primeval redwood sea (walkable F blankets almost the whole map!)
  g.fill(1, 1, 62, 39, 'F');

  // 2. Woodland creek firebreaks & misty alpine clearings (I)
  g.fillMirror(15, 13, 11, 3, 'W');
  g.clearMirror(20, 13, 3, 3);
  g.fill(27, 21, 10, 3, 'W');
  g.clear(30, 21, 4, 3);
  g.fillMirror(22, 3, 6, 5, 'I');
  g.fillMirror(4, 29, 7, 5, 'I');

  // 3. Hidden reinforced grey-brick & brick-wrapped forest bunkers
  g.fillLayeredMirror(4, 3, 7, 4, 'B', 'R');
  g.fillLayeredMirror(15, 4, 6, 4, 'B', 'R');
  g.fillLayered(28, 5, 8, 4, 'B', 'R');
  g.fillLayeredMirror(3, 10, 7, 4, 'B', 'R');
  g.fillLayeredMirror(15, 19, 8, 4, 'B', 'R');
  g.fillLayeredMirror(4, 20, 6, 5, 'B', 'R');
  g.fillLayered(27, 13, 10, 4, 'B', 'R');
  g.fillLayeredMirror(15, 29, 9, 4, 'B', 'R');
  g.fillLayered(27, 29, 10, 3, 'B', 'R');
  g.fillLayeredMirror(3, 35, 9, 4, 'B', 'R');
  g.fillLayeredMirror(15, 36, 8, 3, 'B', 'R');

  // 4. Steel ranger watchtowers & Energy sanctuary monoliths
  g.fillMirror(7, 18, 3, 2, 'S');
  g.fill(30, 10, 4, 2, 'S');
  g.fillMirror(22, 24, 3, 2, 'S');
  g.fillMirror(10, 23, 2, 4, 'E');
  g.fillMirror(25, 9, 2, 4, 'E');

  g.placeForwardHQDefense(STANDARD_BASE.col, STANDARD_BASE.row);
  g.clearMirror(0, 8, 4, 3);
  g.placeBaseHQ(STANDARD_BASE.col, STANDARD_BASE.row);
  g.clearSpawns([
    STANDARD_PLAYER_SPAWNS[1],
    STANDARD_PLAYER_SPAWNS[2],
    ...STANDARD_ENEMY_SPAWNS,
  ]);
  return g.build();
}

/**
 * Stage 05: "05 大漠装甲会战" — OPEN-FEATURED Desert Battleground (target 32%–38% coverage)!
 * Wide golden sand arena anchored by 5 bold fortified steel+brick desert pillboxes & flanking mirage oases!
 */
function buildStage05Grid(): readonly string[] {
  const g = new StageBuilder(GRAND_COLS, GRAND_ROWS);

  // 1. Flanking desert mirage oases (water spring + palm grove + shimmering salt-flat snow strip)
  g.fillMirror(2, 15, 7, 6, 'W');
  g.fillMirror(1, 12, 10, 3, 'F');
  g.fillMirror(1, 21, 10, 3, 'F');
  g.fillMirror(9, 15, 3, 6, 'F');
  g.fillMirror(2, 24, 9, 3, 'I');
  g.fillMirror(2, 9, 9, 3, 'I');
  g.fill(26, 26, 12, 3, 'I');

  // 2. Four bold quadrant desert pillboxes (layered brick+grey octagon with steel casemate core)
  // North-West & North-East pillboxes
  g.fillLayeredMirror(12, 4, 10, 6, 'B', 'R');
  g.fillMirror(15, 6, 4, 2, 'S');
  g.clearMirror(12, 4, 1, 1);
  g.clearMirror(21, 4, 1, 1);
  g.clearMirror(12, 9, 1, 1);
  g.clearMirror(21, 9, 1, 1);

  // South-West & South-East pillboxes
  g.fillLayeredMirror(12, 26, 10, 6, 'B', 'R');
  g.fillMirror(15, 28, 4, 2, 'S');
  g.fillMirror(10, 28, 2, 2, 'E');
  g.clearMirror(12, 26, 1, 1);
  g.clearMirror(21, 26, 1, 1);
  g.clearMirror(12, 31, 1, 1);
  g.clearMirror(21, 31, 1, 1);

  // 3. Fifth Grand Central Desert Star-Bastion (Steel + Grey + Red + Energy radar spines)
  g.fillLayered(25, 13, 14, 10, 'B', 'R');
  g.fill(28, 15, 8, 6, 'S');
  g.clear(30, 17, 4, 2); // hollow interior courtyard
  g.fill(23, 17, 2, 2, 'E');
  g.fill(39, 17, 2, 2, 'E');
  g.fill(30, 11, 4, 2, 'R');
  g.fill(30, 23, 4, 2, 'R');

  // 4. Low desert dune berms & forward HQ rampart (keeps wide open mobile-warfare tank lanes!)
  g.fillLayered(26, 4, 12, 3, 'B', 'R');
  g.fillLayeredMirror(3, 35, 9, 3, 'B', 'R');
  g.fillMirror(19, 35, 5, 2, 'B');
  g.placeForwardHQDefense(STANDARD_BASE.col, STANDARD_BASE.row);

  g.placeBaseHQ(STANDARD_BASE.col, STANDARD_BASE.row);
  g.clearSpawns([
    STANDARD_PLAYER_SPAWNS[1],
    STANDARD_PLAYER_SPAWNS[2],
    ...STANDARD_ENEMY_SPAWNS,
  ]);
  return g.build();
}

/**
 * Stage 06: "06 螺旋蜗牛阵" — Dense concentric spiral labyrinth winding inward with breakable shortcuts.
 */
function buildStage06Grid(): readonly string[] {
  const g = new StageBuilder(GRAND_COLS, GRAND_ROWS);

  // 1. Alternating concentric biome rings (Forest outer -> Snow mid -> Forest inner -> River eye)
  g.fill(2, 2, 60, 35, 'F');
  g.fill(8, 6, 48, 27, 'I');
  g.fill(14, 10, 36, 19, 'F');
  g.fill(20, 14, 24, 11, 'I');
  g.fill(26, 17, 12, 5, 'W');
  g.clear(30, 17, 4, 5); // bridge straight through the snail eye

  // 2. Giant Snail Spiral Walls (layered B/R masonry with Steel corners & Energy sanctum ribs)
  // Ring 1 (outermost coil) — open on top-left entry & bottom-center exit
  g.fillLayered(4, 3, 56, 2, 'B', 'R');
  g.fillLayered(58, 3, 3, 32, 'B', 'R');
  g.fillLayered(4, 33, 56, 2, 'B', 'R');
  g.fillLayered(4, 9, 3, 26, 'B', 'R');
  // Spiral breakable shortcut notches in Ring 1
  g.fill(30, 3, 4, 2, 'B');
  g.clear(4, 3, 5, 5); // NW spiral mouth
  g.clear(27, 33, 10, 2); // South HQ mouth

  // Ring 2 (middle coil)
  g.fillLayered(10, 8, 44, 2, 'B', 'R');
  g.fillLayered(51, 8, 3, 21, 'B', 'R');
  g.fillLayered(10, 27, 44, 2, 'B', 'R');
  g.fillLayered(10, 13, 3, 16, 'B', 'R');
  // Opening into Ring 2 on NE corner + breakable south shortcut
  g.clear(48, 8, 6, 4);
  g.fill(30, 27, 4, 2, 'B');

  // Ring 3 (inner coil)
  g.fillLayered(16, 13, 32, 2, 'B', 'R');
  g.fillLayered(45, 13, 3, 11, 'B', 'R');
  g.fillLayered(16, 22, 32, 2, 'B', 'R');
  g.fillLayered(16, 16, 3, 8, 'B', 'R');
  g.clear(16, 20, 4, 4); // SW inner spiral mouth

  // Ring 4 (snail sanctum core — Steel + Energy + Grey-brick eye)
  g.fill(23, 16, 2, 7, 'E');
  g.fill(39, 16, 2, 7, 'E');
  g.fill(29, 18, 6, 3, 'S');
  g.clear(31, 19, 2, 1);

  // Steel corner quoins anchoring the spiral bends
  g.fillMirror(4, 33, 3, 2, 'S');
  g.fillMirror(10, 8, 3, 2, 'S');
  g.fillMirror(16, 13, 2, 2, 'S');

  // Southern flank bastions & forward HQ defense
  g.fillLayeredMirror(3, 37, 10, 3, 'B', 'R');
  g.fillLayeredMirror(16, 37, 8, 3, 'B', 'R');
  g.placeForwardHQDefense(STANDARD_BASE.col, STANDARD_BASE.row);

  g.clearMirror(0, 8, 4, 3);
  g.placeBaseHQ(STANDARD_BASE.col, STANDARD_BASE.row);
  g.clearSpawns([
    STANDARD_PLAYER_SPAWNS[1],
    STANDARD_PLAYER_SPAWNS[2],
    ...STANDARD_ENEMY_SPAWNS,
  ]);
  return g.build();
}

/**
 * Stage 07: "07 冰原堑壕" — Dense glacial snow maze with L-shaped grey/red trench walls & minelayers.
 */
function buildStage07Grid(): readonly string[] {
  const g = new StageBuilder(GRAND_COLS, GRAND_ROWS);

  // 1. Vast glacial snowfield covering nearly the entire battlefield
  g.fill(1, 2, 62, 37, 'I');

  // 2. Glacial meltwater ravines & evergreen windbreak pockets
  g.fillMirror(2, 15, 11, 3, 'W');
  g.clearMirror(6, 15, 3, 3);
  g.fill(26, 14, 12, 3, 'W');
  g.clear(30, 14, 4, 3);
  g.fillMirror(1, 24, 9, 11, 'F');
  g.fillMirror(19, 21, 6, 6, 'F');

  // 3. Interlocking L-shaped & T-shaped brick-wrapped-grey arctic trenches
  // Northern L-trenches
  g.fillLayeredMirror(4, 2, 10, 3, 'B', 'R');
  g.fillLayeredMirror(4, 5, 3, 5, 'B', 'R');
  g.fillLayeredMirror(17, 2, 9, 3, 'B', 'R');
  g.fillLayeredMirror(23, 5, 3, 6, 'B', 'R');
  g.fillLayered(28, 6, 8, 3, 'B', 'R');

  // Mid-field staggered trench lines
  g.fillLayeredMirror(11, 9, 9, 3, 'B', 'R');
  g.fillLayeredMirror(14, 15, 9, 3, 'B', 'R');
  g.fillLayeredMirror(4, 19, 10, 3, 'B', 'R');
  g.fillLayeredMirror(4, 22, 3, 5, 'B', 'R');
  g.fillLayered(26, 19, 12, 3, 'B', 'R');
  g.fillLayeredMirror(11, 25, 9, 3, 'B', 'R');
  g.fillLayered(27, 26, 10, 4, 'B', 'R');

  // Southern trench bunkers
  g.fillLayeredMirror(12, 31, 10, 3, 'B', 'R');
  g.fillLayeredMirror(3, 35, 10, 4, 'B', 'R');
  g.fillLayeredMirror(16, 36, 8, 3, 'B', 'R');

  // 4. Steel frost casemates & Energy glacial pylons
  g.fill(28, 3, 8, 2, 'S');
  g.fillMirror(15, 18, 4, 2, 'S');
  g.fillMirror(7, 29, 5, 2, 'S');
  g.fillMirror(13, 6, 2, 5, 'E');
  g.fillMirror(24, 22, 2, 5, 'E');

  g.placeForwardHQDefense(STANDARD_BASE.col, STANDARD_BASE.row);
  g.clearMirror(0, 10, 4, 3);
  g.placeBaseHQ(STANDARD_BASE.col, STANDARD_BASE.row);
  g.clearSpawns([
    STANDARD_PLAYER_SPAWNS[1],
    STANDARD_PLAYER_SPAWNS[2],
    ...FLANK_ROW_10_SPAWNS,
  ]);
  return g.build();
}

/**
 * Stage 08: "08 巨型红星" — PIXEL ART PATTERN!
 * Giant unmistakable 5-point Red-Brick & Grey-Brick Star centered in a snow halo, pine forest & corner moats.
 */
function buildStage08Grid(): readonly string[] {
  const g = new StageBuilder(GRAND_COLS, GRAND_ROWS);

  // 1. Lush forest canvas & four symmetrical corner moats
  g.fill(1, 2, 62, 36, 'F');
  g.fillMirror(2, 3, 10, 5, 'W');
  g.clearMirror(6, 3, 3, 5);
  g.fillMirror(2, 27, 10, 5, 'W');
  g.clearMirror(6, 27, 3, 5);

  // 2. Crisp Snow halo framing the giant 5-point Red Star so it pops unmistakably!
  const cx = 31.5;
  const cy = 18.5;
  for (let r = 2; r <= 35; r++) {
    for (let c = 5; c <= 58; c++) {
      const dx = (c - cx) / 23.5;
      const dy = (r - cy) / 16.5;
      if (dx * dx + dy * dy <= 1.0) {
        g.setCell(c, r, 'I');
      }
    }
  }

  // 3. Giant 5-Point Red-Brick Star (outer) + Grey-Brick inner star + Steel core!
  for (let r = 2; r <= 35; r++) {
    for (let c = 6; c <= 57; c++) {
      if (isInsideFivePointStar(c, r, cx, cy, 22.5, 16.2, 0.41)) {
        g.setCell(c, r, 'B');
      }
      if (isInsideFivePointStar(c, r, cx, cy, 13.5, 9.8, 0.42)) {
        g.setCell(c, r, 'R');
      }
      if (isInsideFivePointStar(c, r, cx, cy, 5.4, 4.0, 0.46)) {
        g.setCell(c, r, 'S');
      }
    }
  }

  // 4. Glowing Energy Wall star-notch jewels & flanking corner forts
  g.fillMirror(22, 13, 2, 2, 'E');
  g.fillMirror(20, 23, 2, 2, 'E');
  g.fill(31, 25, 2, 2, 'E');

  g.fillLayeredMirror(3, 12, 7, 5, 'B', 'R');
  g.fillLayeredMirror(3, 19, 7, 5, 'B', 'R');
  g.fillLayeredMirror(3, 34, 10, 4, 'B', 'R');
  g.fillLayeredMirror(16, 35, 8, 3, 'B', 'R');

  // Perimeter access lanes + HQ forward defense
  g.clearMirror(0, 8, 4, 3);
  g.placeForwardHQDefense(STANDARD_BASE.col, STANDARD_BASE.row);
  g.placeBaseHQ(STANDARD_BASE.col, STANDARD_BASE.row);
  g.clearSpawns([
    STANDARD_PLAYER_SPAWNS[1],
    STANDARD_PLAYER_SPAWNS[2],
    ...STANDARD_ENEMY_SPAWNS,
  ]);
  return g.build();
}

/**
 * Stage 09: "09 百叶窗长廊" — Dense horizontal Venetian-blind brick/steel corridors with vertical flank shafts.
 */
function buildStage09Grid(): readonly string[] {
  const g = new StageBuilder(GRAND_COLS, GRAND_ROWS);

  // 1. Alternating horizontal biome strips (Forest & Snow Venetian alleys across full width)
  for (let row = 2; row <= 36; row += 5) {
    const biome = ((row - 2) / 5) % 2 === 0 ? 'F' : 'I';
    g.fill(1, row, 62, 5, biome);
  }

  // 2. Six sweeping horizontal Venetian-blind louver walls (layered B/R + Steel & Energy brackets)
  const slatRows = [4, 9, 14, 19, 24, 29];
  for (let idx = 0; idx < slatRows.length; idx++) {
    const r = slatRows[idx];
    g.fillLayered(3, r, 58, 3, 'B', 'R');
    if (idx % 2 === 0) {
      g.fillMirror(9, r + 1, 5, 1, 'S');
      g.fill(29, r + 1, 6, 1, 'S');
    } else {
      g.fillMirror(21, r + 1, 4, 1, 'E');
      g.fill(30, r + 1, 4, 1, 'R');
    }
  }

  // 3. Five vertical assault shafts paved with walkable snow/forest + staggered breakable brick doors
  // Far-flank shafts (cols 1..2 & 61..62)
  g.fillMirror(1, 2, 2, 34, 'I');
  // Mid-flank shafts (cols 16..18 & 45..47) with staggered breakable brick doors
  g.fillMirror(16, 3, 3, 32, 'F');
  g.fillMirror(16, 9, 3, 2, 'B');
  g.fillMirror(16, 19, 3, 2, 'B');
  g.fillMirror(16, 29, 3, 2, 'B');
  // Central main shaft (cols 30..33) with staggered breakable brick bulkheads
  g.fill(30, 3, 4, 31, 'I');
  g.fill(30, 4, 4, 2, 'B');
  g.fill(30, 14, 4, 2, 'B');
  g.fill(30, 24, 4, 2, 'B');

  // 4. Flanking water sluice pockets tucked cleanly inside outer bays
  g.fillMirror(4, 14, 10, 3, 'W');
  g.fillMirror(4, 24, 10, 3, 'W');

  // 5. Southern bastion row & forward HQ defense
  g.fillLayeredMirror(3, 35, 11, 4, 'B', 'R');
  g.fillLayeredMirror(16, 36, 8, 3, 'B', 'R');
  g.placeForwardHQDefense(STANDARD_BASE.col, STANDARD_BASE.row);

  g.clearMirror(0, 6, 4, 3);
  g.placeBaseHQ(STANDARD_BASE.col, STANDARD_BASE.row);
  g.clearSpawns([
    STANDARD_PLAYER_SPAWNS[1],
    STANDARD_PLAYER_SPAWNS[2],
    ...FLANK_ROW_6_SPAWNS,
  ]);
  return g.build();
}

/**
 * Stage 10: "10 双塔钢铁城" — CHAPTER 1 BOSS!
 * Twin towering Steel + Energy Citadels guarding the north, fortified central moat,
 * and triple-layered southern siege ramparts.
 */
function buildStage10Grid(): readonly string[] {
  const g = new StageBuilder(GRAND_COLS, GRAND_ROWS);

  // 1. Glacial central kill-zone & dense flanking siege woods
  g.fill(23, 2, 18, 32, 'I');
  g.fillMirror(1, 2, 6, 37, 'F');
  g.fillMirror(7, 21, 17, 17, 'F');

  // 2. Central fortress river moat (rows 13..16) with grand central bridge & flank crossings
  g.fill(0, 13, 64, 4, 'W');
  g.clearMirror(2, 13, 3, 4);
  g.clearMirror(24, 13, 3, 4);
  g.clear(29, 13, 6, 4);
  g.fill(30, 14, 4, 2, 'B'); // breakable drawbridge barricade

  // 3. TWIN TOWERING STEEL+ENERGY CITADELS (West: cols 7..22, East: cols 41..56, rows 3..21)
  // Crenellated tower battlements on top (row 3..4)
  g.fillMirror(7, 3, 3, 2, 'S');
  g.fillMirror(12, 3, 3, 2, 'S');
  g.fillMirror(17, 3, 5, 2, 'S');
  // Outer curtain walls (layered B/R)
  g.fillLayeredMirror(7, 5, 16, 16, 'B', 'R');
  // Inner Steel fortress frame
  g.fillMirror(9, 7, 12, 12, 'S');
  // Hollow inner tower courtyard with glowing Energy Wall twin reactor cores!
  g.fillMirror(11, 9, 8, 8, 'I');
  g.fillMirror(12, 10, 2, 6, 'E');
  g.fillMirror(16, 10, 2, 6, 'E');
  g.fillMirror(14, 12, 2, 2, 'R');
  // Breachable brick sally-ports entering each tower from North, South & Center
  g.fillMirror(14, 5, 2, 4, 'B');
  g.fillMirror(14, 17, 2, 4, 'B');
  g.fillMirror(19, 12, 4, 2, 'B');
  g.fillMirror(7, 12, 4, 2, 'B');

  // 4. Central twin bridgehead redoubts
  g.fillLayered(27, 4, 10, 3, 'B', 'R');
  g.fill(29, 8, 6, 2, 'E');
  g.fillLayered(27, 19, 10, 3, 'B', 'R');

  // 5. Dense triple-layered southern siege ramparts
  g.fillLayeredMirror(8, 24, 9, 4, 'B', 'R');
  g.fillLayeredMirror(19, 24, 6, 4, 'B', 'R');
  g.fillLayered(27, 25, 10, 3, 'B', 'R');
  g.fillMirror(14, 29, 5, 2, 'S');
  g.fillLayeredMirror(3, 30, 9, 4, 'B', 'R');
  g.fillLayeredMirror(17, 31, 7, 3, 'B', 'R');
  g.fillLayeredMirror(3, 36, 10, 4, 'B', 'R');
  g.fillLayeredMirror(16, 36, 8, 3, 'B', 'R');

  // Massive forward HQ bastion
  g.fill(25, 33, 14, 3, 'B');
  g.fill(27, 34, 10, 2, 'R');
  g.fill(29, 33, 6, 1, 'S');

  g.clearMirror(0, 8, 4, 3);
  g.placeBaseHQ(STANDARD_BASE.col, STANDARD_BASE.row);
  g.clearSpawns([
    STANDARD_PLAYER_SPAWNS[1],
    STANDARD_PLAYER_SPAWNS[2],
    ...STANDARD_ENEMY_SPAWNS,
  ]);
  return g.build();
}

export const CHAPTER_1_STAGES: readonly LevelDefinition[] = [
  {
    id: 'stage-01',
    name: '01 铁壁前哨',
    description:
      '经典 2004 密集多层砖灰巷战：四桥河道、砖包灰城块、东西密林与雪原要塞，纯实战开启铁壁防线第一章！',
    cols: GRAND_COLS,
    rows: GRAND_ROWS,
    grid: buildStage01Grid(),
    baseGrid: STANDARD_BASE,
    playerSpawns: STANDARD_PLAYER_SPAWNS,
    enemySpawns: STANDARD_ENEMY_SPAWNS,
    maxActiveEnemies: 6,
    enemyWave: makeStageWave(24, [
      'STANDARD',
      'RAPID',
      'ASSAULT',
      'FLAME',
      'MINELAYER',
      'DEMOLITION',
      'ARMOR_PIERCING',
      'STANDARD',
      'ASSAULT',
    ]),
    initialPickups: [],
  },
  {
    id: 'stage-02',
    name: '02 蜂巢街区',
    description:
      '高密度错位蜂巢砌体巷道与林雪口袋阵：短兵相接的立体拐角伏击，极速突击坦频繁穿插包抄！',
    cols: GRAND_COLS,
    rows: GRAND_ROWS,
    grid: buildStage02Grid(),
    baseGrid: STANDARD_BASE,
    playerSpawns: STANDARD_PLAYER_SPAWNS,
    enemySpawns: STANDARD_ENEMY_SPAWNS,
    maxActiveEnemies: 7,
    enemyWave: makeStageWave(26, [
      'RAPID',
      'ASSAULT',
      'STANDARD',
      'MINELAYER',
      'FLAME',
      'DEMOLITION',
      'ARMOR_PIERCING',
      'RAPID',
      'ASSAULT',
    ]),
    initialPickups: [],
  },
  {
    id: 'stage-03',
    name: '03 威尼斯水迷宫',
    description:
      '纵横交错的水城运河与砖石岛链：基地两侧预置两套渡水装，与两栖敌军舰队展开水陆夺岛激战！',
    cols: GRAND_COLS,
    rows: GRAND_ROWS,
    grid: buildStage03Grid(),
    baseGrid: STANDARD_BASE,
    playerSpawns: STANDARD_PLAYER_SPAWNS,
    enemySpawns: STANDARD_ENEMY_SPAWNS,
    maxActiveEnemies: 7,
    enemyWave: makeStageWave(
      26,
      [
        'ASSAULT',
        'RAPID',
        'FLAME',
        'STANDARD',
        'DEMOLITION',
        'MINELAYER',
        'ARMOR_PIERCING',
        'ASSAULT',
        'RAPID',
      ],
      { amphibiousRatio: 0.65 },
    ),
    initialPickups: STAGE_03_AMPHIBIOUS_CRATES,
  },
  {
    id: 'stage-04',
    name: '04 烈火红杉林',
    description:
      '覆盖全场的连片原始红杉林海与暗藏灰砖地堡：喷火坦与连射突击群密布，林火蔓延一触即发！',
    cols: GRAND_COLS,
    rows: GRAND_ROWS,
    grid: buildStage04Grid(),
    baseGrid: STANDARD_BASE,
    playerSpawns: STANDARD_PLAYER_SPAWNS,
    enemySpawns: STANDARD_ENEMY_SPAWNS,
    maxActiveEnemies: 7,
    enemyWave: makeStageWave(28, [
      'FLAME',
      'ASSAULT',
      'RAPID',
      'STANDARD',
      'MINELAYER',
      'DEMOLITION',
      'ARMOR_PIERCING',
      'FLAME',
      'FLAME',
    ]),
    initialPickups: [],
  },
  {
    id: 'stage-05',
    name: '05 大漠装甲会战',
    description:
      '开阔大漠机动会战：辽阔沙海屹立五座梅花钢砖碉堡与两侧绿洲海市蜃楼，畅享大纵深装甲对决！',
    cols: GRAND_COLS,
    rows: GRAND_ROWS,
    grid: buildStage05Grid(),
    baseGrid: STANDARD_BASE,
    playerSpawns: STANDARD_PLAYER_SPAWNS,
    enemySpawns: STANDARD_ENEMY_SPAWNS,
    maxActiveEnemies: 8,
    enemyWave: makeStageWave(28, [
      'ASSAULT',
      'RAPID',
      'DEMOLITION',
      'ARMOR_PIERCING',
      'STANDARD',
      'FLAME',
      'MINELAYER',
      'RAPID',
      'ASSAULT',
    ]),
    initialPickups: [],
  },
  {
    id: 'stage-06',
    name: '06 螺旋蜗牛阵',
    description:
      '层层内卷的巨型螺旋迷宫：顺着林雪回廊迂回包抄，或强行炸穿红砖捷径直捣核心钢堡！',
    cols: GRAND_COLS,
    rows: GRAND_ROWS,
    grid: buildStage06Grid(),
    baseGrid: STANDARD_BASE,
    playerSpawns: STANDARD_PLAYER_SPAWNS,
    enemySpawns: STANDARD_ENEMY_SPAWNS,
    maxActiveEnemies: 7,
    enemyWave: makeStageWave(28, [
      'DEMOLITION',
      'ASSAULT',
      'RAPID',
      'MINELAYER',
      'FLAME',
      'STANDARD',
      'ARMOR_PIERCING',
      'DEMOLITION',
      'MINELAYER',
    ]),
    initialPickups: [],
  },
  {
    id: 'stage-07',
    name: '07 冰原堑壕',
    description:
      '极寒打滑冰原与 L 型灰红砖堑壕网：布雷坦在雪原拐角密布暗雷，考验防滑控车与排雷推进！',
    cols: GRAND_COLS,
    rows: GRAND_ROWS,
    grid: buildStage07Grid(),
    baseGrid: STANDARD_BASE,
    playerSpawns: STANDARD_PLAYER_SPAWNS,
    enemySpawns: FLANK_ROW_10_SPAWNS,
    maxActiveEnemies: 7,
    enemyWave: makeStageWave(30, [
      'MINELAYER',
      'RAPID',
      'ASSAULT',
      'STANDARD',
      'FLAME',
      'DEMOLITION',
      'ARMOR_PIERCING',
      'MINELAYER',
      'RAPID',
    ]),
    initialPickups: [],
  },
  {
    id: 'stage-08',
    name: '08 巨型红星',
    description:
      '像素艺术奇观战场：林海冰环簇拥巨型五角红灰砖钢芯红星，从星芒外围展开全方位攻防！',
    cols: GRAND_COLS,
    rows: GRAND_ROWS,
    grid: buildStage08Grid(),
    baseGrid: STANDARD_BASE,
    playerSpawns: STANDARD_PLAYER_SPAWNS,
    enemySpawns: STANDARD_ENEMY_SPAWNS,
    maxActiveEnemies: 8,
    enemyWave: makeStageWave(30, [
      'ASSAULT',
      'FLAME',
      'DEMOLITION',
      'ARMOR_PIERCING',
      'RAPID',
      'MINELAYER',
      'STANDARD',
      'ASSAULT',
      'DEMOLITION',
    ]),
    initialPickups: [],
  },
  {
    id: 'stage-09',
    name: '09 百叶窗长廊',
    description:
      '六道横贯全场的百叶窗砖钢长廊与五条纵向突击竖井：横向拉锯对射与纵向破门奇袭交替上演！',
    cols: GRAND_COLS,
    rows: GRAND_ROWS,
    grid: buildStage09Grid(),
    baseGrid: STANDARD_BASE,
    playerSpawns: STANDARD_PLAYER_SPAWNS,
    enemySpawns: FLANK_ROW_6_SPAWNS,
    maxActiveEnemies: 8,
    enemyWave: makeStageWave(30, [
      'RAPID',
      'ARMOR_PIERCING',
      'ASSAULT',
      'FLAME',
      'MINELAYER',
      'DEMOLITION',
      'STANDARD',
      'RAPID',
      'ARMOR_PIERCING',
    ]),
    initialPickups: [],
  },
  {
    id: 'stage-10',
    name: '10 双塔钢铁城',
    description:
      '第一章首领要塞：北境巍峨双塔钢板能量堡垒、护城河吊桥与三重攻城壁垒，34 辆重装精锐全力压境！',
    cols: GRAND_COLS,
    rows: GRAND_ROWS,
    grid: buildStage10Grid(),
    baseGrid: STANDARD_BASE,
    playerSpawns: STANDARD_PLAYER_SPAWNS,
    enemySpawns: STANDARD_ENEMY_SPAWNS,
    maxActiveEnemies: 9,
    enemyWave: makeStageWave(34, [
      'ARMOR_PIERCING',
      'DEMOLITION',
      'FLAME',
      'ASSAULT',
      'MINELAYER',
      'RAPID',
      'STANDARD',
      'ARMOR_PIERCING',
      'DEMOLITION',
    ]),
    initialPickups: [],
  },
];
