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

const BASE_HQ: GridPoint = { col: 30, row: 40 };
const PLAYER_SPAWNS: Record<1 | 2, GridPoint> = {
  1: { col: 26, row: 40 },
  2: { col: 34, row: 40 },
};

const ENEMY_SPAWNS_TOP_FLANK_8: readonly GridPoint[] = [
  { col: 0, row: 0 },
  { col: 30, row: 0 },
  { col: 62, row: 0 },
  { col: 0, row: 8 },
  { col: 62, row: 8 },
];

const ENEMY_SPAWNS_TOP_FLANK_10: readonly GridPoint[] = [
  { col: 0, row: 0 },
  { col: 30, row: 0 },
  { col: 62, row: 0 },
  { col: 0, row: 10 },
  { col: 62, row: 10 },
];

const ENEMY_SPAWNS_TOP_FLANK_6: readonly GridPoint[] = [
  { col: 0, row: 0 },
  { col: 30, row: 0 },
  { col: 62, row: 0 },
  { col: 0, row: 6 },
  { col: 62, row: 6 },
];

const AMPHIBIOUS_DUAL_PICKUPS: readonly InitialPickupSpec[] = [
  { kind: 'AMPHIBIOUS', col: 22, row: 40, ttl: null },
  { kind: 'AMPHIBIOUS', col: 40, row: 40, ttl: null },
];

class LocalGridBuilder {
  readonly cols: number;
  readonly rows: number;
  private readonly buf: string[][];

  constructor(cols = GRAND_COLS, rows = GRAND_ROWS) {
    this.cols = cols;
    this.rows = rows;
    this.buf = Array.from({ length: rows }, () =>
      Array.from({ length: cols }, () => '.'),
    );
  }

  set(col: number, row: number, ch: string): this {
    const c = Math.round(col);
    const r = Math.round(row);
    if (r >= 0 && r < this.rows && c >= 0 && c < this.cols) {
      this.buf[r][c] = ch;
    }
    return this;
  }

  get(col: number, row: number): string {
    if (row < 0 || row >= this.rows || col < 0 || col >= this.cols) return '.';
    return this.buf[row][col];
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

  fillDisc(cx: number, cy: number, rx: number, ry: number, ch: string): this {
    const minC = Math.max(0, Math.floor(cx - rx - 1));
    const maxC = Math.min(this.cols - 1, Math.ceil(cx + rx + 1));
    const minR = Math.max(0, Math.floor(cy - ry - 1));
    const maxR = Math.min(this.rows - 1, Math.ceil(cy + ry + 1));
    for (let r = minR; r <= maxR; r++) {
      for (let c = minC; c <= maxC; c++) {
        const dx = (c - cx) / rx;
        const dy = (r - cy) / ry;
        if (dx * dx + dy * dy <= 1) {
          this.buf[r][c] = ch;
        }
      }
    }
    return this;
  }

  fillIf(predicate: (col: number, row: number, cur: string) => boolean, ch: string): this {
    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        if (predicate(c, r, this.buf[r][c])) {
          this.buf[r][c] = ch;
        }
      }
    }
    return this;
  }

  placeForwardHQScreen(): this {
    this.fill(26, 35, 12, 2, 'B');
    this.fill(28, 35, 8, 2, 'R');
    this.fill(30, 35, 4, 1, 'S');
    return this;
  }

  placeBaseHQ(baseCol: number, baseRow: number): this {
    // Open maneuvering apron for HQ and 1P/2P spawns
    this.clear(baseCol - 5, baseRow - 2, 12, 4);
    this.clear(baseCol - 5, baseRow - 3, 12, 1);

    // Inner ALL 'R' ring around 2x2 Eagle
    this.fill(baseCol - 1, baseRow - 1, 4, 1, 'R');
    this.fill(baseCol - 1, baseRow, 1, 2, 'R');
    this.fill(baseCol + 2, baseRow, 1, 2, 'R');

    // Second roof cap row 38 = R S S R
    this.fill(baseCol - 1, baseRow - 2, 1, 1, 'R');
    this.fill(baseCol, baseRow - 2, 2, 1, 'S');
    this.fill(baseCol + 2, baseRow - 2, 1, 1, 'R');

    // 2x2 Golden Eagle
    this.fill(baseCol, baseRow, 2, 2, 'Q');
    return this;
  }

  clearPickups(pickups: readonly InitialPickupSpec[]): this {
    for (const p of pickups) {
      this.clear(p.col, p.row, 2, 2);
      // Guarantee unobstructed horizontal access between pickup and player spawns
      if (p.col < BASE_HQ.col) {
        this.clear(p.col, p.row, Math.max(2, PLAYER_SPAWNS[1].col - p.col), 2);
      } else {
        this.clear(PLAYER_SPAWNS[2].col + 2, p.row, p.col + 2 - (PLAYER_SPAWNS[2].col + 2), 2);
      }
    }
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
      // Guarantee an open 2-half-tile staging exit from every enemy spawn
      if (sp.row === 0) {
        this.clear(sp.col, sp.row + 2, 2, 2);
      } else if (sp.col === 0) {
        this.clear(sp.col + 2, sp.row, 2, 2);
      } else if (sp.col >= this.cols - 2) {
        this.clear(sp.col - 2, sp.row, 2, 2);
      }
    }
    return this;
  }

  build(): readonly string[] {
    return this.buf.map((row) => row.join(''));
  }
}

function getEnemyBaseStats(enemyType: EnemyType): {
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
  roster: readonly EnemyType[],
  amphibiousHeavy = false,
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
  let eliteEquipIdx = 0;
  let regularEquipIdx = 0;

  for (let i = 0; i < count; i++) {
    const enemyType = roster[i % roster.length];
    const base = getEnemyBaseStats(enemyType);
    const seen = classCounts[enemyType]++;

    const isElite = (i + 1) % 4 === 0;
    let equipment: EquipmentType | null = null;
    if (amphibiousHeavy) {
      if (i % 2 === 0) {
        equipment = 'AMPHIBIOUS';
      } else if (isElite) {
        equipment = ALL_EQUIPMENT_TYPES[eliteEquipIdx++ % ALL_EQUIPMENT_TYPES.length];
      }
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
 * Stage 11: "11 太极阴阳" — Giant Pixel-Art Yin-Yang crafted from River+Snow (Yin)
 * vs Red+Grey Brick (Yang) with twin contrasting eyes & lush forest border!
 */
function buildStage11Grid(): readonly string[] {
  const g = new LocalGridBuilder();

  // Lush forest perimeter frame + corner bastions
  g.fill(0, 2, 64, 34, 'F');
  g.fill(0, 36, 64, 6, 'F');
  g.fillLayeredMirror(2, 3, 9, 4, 'B', 'R');
  g.fillLayeredMirror(2, 13, 8, 5, 'B', 'R');
  g.fillLayeredMirror(2, 24, 9, 5, 'B', 'R');
  g.fillLayeredMirror(4, 32, 10, 4, 'B', 'R');
  g.fillLayeredMirror(3, 38, 12, 3, 'B', 'R');
  g.fillMirror(11, 10, 2, 4, 'E');
  g.fillMirror(11, 25, 2, 4, 'E');

  // Giant Yin-Yang medallion centered at (31.5, 18.5), radius 16.5
  const cx = 31.5;
  const cy = 18.5;
  const R = 16.5;
  const halfR = 8.25;

  for (let r = 1; r <= 36; r++) {
    for (let c = 14; c <= 49; c++) {
      const dx = c - cx;
      const dy = r - cy;
      const dist = Math.hypot(dx, dy);
      if (dist > R + 0.5) continue;

      if (dist >= R - 1.3) {
        // Outer steel/reinforced ring
        g.set(c, r, (c + r) % 3 === 0 ? 'S' : 'R');
        continue;
      }

      const dTop = Math.hypot(dx, r - (cy - halfR));
      const dBot = Math.hypot(dx, r - (cy + halfR));

      // Determine Yang (brick/grey) vs Yin (river/snow)
      let isYang: boolean;
      if (dTop <= halfR) {
        isYang = true;
      } else if (dBot <= halfR) {
        isYang = false;
      } else {
        isYang = dx >= 0;
      }

      if (isYang) {
        // Yang half: rich red brick with grey reinforced inner veins
        const inner = (c + r) % 4 === 0 || (Math.abs(dx) > 4 && Math.abs(dy) < 5);
        g.set(c, r, inner ? 'R' : 'B');
      } else {
        // Yin half: deep river with navigable snow swirl along edge
        const snowSwirl = dist > R - 3.6 || dBot > halfR - 2.2 && dBot <= halfR;
        g.set(c, r, snowSwirl ? 'I' : 'W');
      }

      // Upper Yin eye inside Yang lobe
      if (dTop <= 3.1) {
        if (dTop <= 1.6) {
          g.set(c, r, 'W');
        } else {
          g.set(c, r, 'I');
        }
      }
      // Lower Yang eye inside Yin lobe
      if (dBot <= 3.1) {
        if (dBot <= 1.5) {
          g.set(c, r, 'E');
        } else {
          g.set(c, r, 'B');
        }
      }
    }
  }

  // Cardinal gateways through outer Taiji ring + clean flanking roads
  g.clear(30, 1, 4, 4);
  g.clear(30, 33, 4, 3);
  g.clear(13, 17, 4, 4);
  g.clear(47, 17, 4, 4);
  g.clear(12, 4, 2, 30);
  g.clear(50, 4, 2, 30);

  // Subtle internal S-corridor carved through Yang so land tanks can breach
  g.fill(38, 12, 2, 12, 'I');
  g.clear(36, 17, 4, 2);

  g.placeForwardHQScreen();
  g.placeBaseHQ(BASE_HQ.col, BASE_HQ.row);
  g.clearPickups(AMPHIBIOUS_DUAL_PICKUPS);
  g.clearSpawnsWithExits(PLAYER_SPAWNS, ENEMY_SPAWNS_TOP_FLANK_8);
  return g.build();
}

/**
 * Stage 12: "12 国际象棋" — Full-map giant 8x5 Chessboard alternating dense
 * red/grey masonry squares with crisp snow/forest tactical squares!
 */
function buildStage12Grid(): readonly string[] {
  const g = new LocalGridBuilder();

  // 8 columns (width 8 each = 64) x 5 rows (height 7 each = 35, rows 2..36)
  for (let by = 0; by < 5; by++) {
    const row0 = 2 + by * 7;
    for (let bx = 0; bx < 8; bx++) {
      const col0 = bx * 8;
      const isDark = (bx + by) % 2 === 0;

      if (isDark) {
        // Dark chess square: dense masonry castle or dense pine grove
        if ((bx + by * 3) % 4 === 0) {
          g.fill(col0, row0, 8, 7, 'F');
          g.fillLayered(col0 + 2, row0 + 2, 4, 3, 'B', 'R');
        } else {
          g.fillLayered(col0, row0, 8, 7, 'B', 'R');
          // Carve crisp 2-tile cross-notch or center piece so tanks can fight through
          if (by === 2 && (bx === 3 || bx === 4)) {
            g.fill(col0 + 2, row0 + 2, 4, 3, 'S');
          } else if (by === 1 && (bx === 1 || bx === 6)) {
            g.fill(col0 + 3, row0 + 2, 2, 3, 'E');
          }
        }
      } else {
        // Light chess square: bright snow plaza with iconic chess-piece centerpiece
        g.fill(col0, row0, 8, 7, 'I');
        if (by === 2 && (bx === 2 || bx === 5)) {
          g.fill(col0 + 2, row0 + 2, 4, 3, 'W');
        } else if ((bx === 0 || bx === 7) && by === 2) {
          g.fill(col0 + 2, row0 + 2, 4, 3, 'W');
        } else if (by === 3 && (bx === 2 || bx === 5)) {
          g.fill(col0 + 3, row0 + 2, 2, 3, 'E');
        } else if (by === 0 && (bx === 3 || bx === 4)) {
          g.fill(col0 + 2, row0 + 2, 4, 2, 'S');
        } else {
          // Leave clean cross-lanes around a small 2x1 stone plinth
          g.fill(col0 + 3, row0 + 3, 2, 1, 'R');
        }
      }
    }
  }

  // Crisp narrow chess-rank walkways along horizontal & vertical seams for tank flow
  for (let row = 8; row <= 29; row += 7) {
    g.clear(2, row, 60, 1);
  }
  g.clear(15, 2, 2, 34);
  g.clear(47, 2, 2, 34);
  g.clear(31, 2, 2, 34);

  // Southern flank bunkers
  g.fillLayeredMirror(3, 37, 10, 4, 'B', 'R');
  g.fillMirror(15, 37, 8, 4, 'F');

  g.placeForwardHQScreen();
  g.placeBaseHQ(BASE_HQ.col, BASE_HQ.row);
  g.clearSpawnsWithExits(PLAYER_SPAWNS, ENEMY_SPAWNS_TOP_FLANK_8);
  return g.build();
}

/**
 * Stage 13: "13 洋葱嵌套堡" — Ultra-dense concentric layered fortress:
 * outer brick -> forest -> grey reinforced brick -> snow -> steel core!
 */
function buildStage13Grid(): readonly string[] {
  const g = new LocalGridBuilder();

  // Outer perimeter snow & water corner moats
  g.fill(0, 2, 64, 39, 'I');
  g.fillMirror(1, 2, 7, 5, 'W');
  g.fillMirror(1, 31, 8, 5, 'W');

  // Layer 1 (Outermost): Red Brick curtain wall
  g.fill(4, 3, 56, 33, 'B');
  g.clear(8, 6, 48, 27);

  // Layer 2: Dense Wildfire Forest belt
  g.fill(8, 6, 48, 27, 'F');
  g.fillLayeredMirror(9, 13, 3, 12, 'B', 'R');
  g.clear(14, 10, 36, 19);

  // Layer 3: Grey Reinforced Brick bastion ring
  g.fill(14, 10, 36, 19, 'R');
  g.clear(18, 13, 28, 13);

  // Layer 4: Snow moat-ring with Energy-wall corner bumpers
  g.fill(18, 13, 28, 13, 'I');
  g.fillMirror(19, 14, 2, 2, 'E');
  g.fillMirror(19, 23, 2, 2, 'E');

  // Layer 5 (Core): Steel Citadel with breachable grey inner vault
  g.fill(23, 16, 18, 7, 'S');
  g.fill(26, 18, 12, 3, 'I');
  g.fill(30, 18, 4, 3, 'E');
  // Breachable grey doors on East & West of Steel core
  g.fill(23, 18, 3, 3, 'R');
  g.fill(38, 18, 3, 3, 'R');

  // Cardinal sally ports piercing all 3 outer onion layers (2-3 half-tiles wide)
  g.clear(30, 2, 4, 14);
  g.clear(30, 23, 4, 13);
  g.clear(4, 18, 15, 3);
  g.clear(45, 18, 15, 3);

  // Destructible red-brick barricades inside the cardinal gates
  g.fill(30, 4, 4, 2, 'B');
  g.fill(30, 11, 4, 2, 'B');
  g.fill(30, 27, 4, 2, 'B');
  g.fillMirror(5, 18, 2, 3, 'B');
  g.fillMirror(15, 18, 2, 3, 'B');

  // Southern flank bastions
  g.fillLayeredMirror(2, 37, 12, 4, 'B', 'R');
  g.fillMirror(16, 37, 7, 4, 'F');

  g.placeForwardHQScreen();
  g.placeBaseHQ(BASE_HQ.col, BASE_HQ.row);
  g.clearSpawnsWithExits(PLAYER_SPAWNS, ENEMY_SPAWNS_TOP_FLANK_8);
  return g.build();
}

/**
 * Stage 14: "14 极速冰湖漂移" — OPEN-FEATURED ice arena (34%-42% non-empty)!
 * Vast central skating snow lake with Energy-wall bumper pillars & corner forest blinds!
 */
function buildStage14Grid(): readonly string[] {
  const g = new LocalGridBuilder();

  // Vast central oval skating Snow Lake (~540 cells)
  g.fillDisc(31.5, 18.5, 18.5, 10.5, 'I');

  // Central frozen meltwater eye ringed by 4 sleek Energy-wall drift bumpers
  g.fillDisc(31.5, 18.5, 3.6, 2.6, 'W');
  g.fillMirror(22, 13, 2, 3, 'E');
  g.fillMirror(22, 21, 2, 3, 'E');
  g.fill(30, 10, 4, 2, 'E');
  g.fill(30, 26, 4, 2, 'E');

  // 4 corner forest ambush blinds
  g.fillMirror(2, 4, 8, 6, 'F');
  g.fillMirror(2, 28, 9, 6, 'F');

  // Sparse high-speed tactical cover bunkers framing the ice arena
  g.fillLayeredMirror(12, 4, 6, 3, 'B', 'R');
  g.fillLayeredMirror(4, 17, 5, 4, 'B', 'R');
  g.fillMirror(11, 18, 2, 2, 'S');
  g.fillLayeredMirror(14, 31, 7, 3, 'B', 'R');
  g.fillMirror(26, 4, 4, 2, 'S');
  g.fill(28, 32, 8, 2, 'R');

  g.placeForwardHQScreen();
  g.placeBaseHQ(BASE_HQ.col, BASE_HQ.row);
  g.clearSpawnsWithExits(PLAYER_SPAWNS, ENEMY_SPAWNS_TOP_FLANK_10);
  return g.build();
}

/**
 * Stage 15: "15 九曲回廊" — Ultra-dense meandering S-curve river & brick canyon maze
 * + 2 AMPHIBIOUS crates near HQ!
 */
function buildStage15Grid(): readonly string[] {
  const g = new LocalGridBuilder();

  // Base dense canyon floor alternating snow and pine woods
  g.fill(0, 2, 64, 34, 'I');
  g.fill(0, 10, 64, 8, 'F');
  g.fill(0, 24, 64, 8, 'F');

  // 4 sweeping S-curve River switchbacks across the entire map
  // Bend 1 (rows 5..7, open on right)
  g.fill(0, 5, 54, 3, 'W');
  g.fillLayered(2, 3, 48, 2, 'B', 'R');
  g.fillLayered(6, 8, 48, 2, 'B', 'R');

  // Bend 2 (rows 13..15, open on left)
  g.fill(10, 13, 54, 3, 'W');
  g.fillLayered(10, 11, 50, 2, 'B', 'R');
  g.fillLayered(10, 16, 48, 2, 'B', 'R');

  // Bend 3 (rows 21..23, open on right)
  g.fill(0, 21, 54, 3, 'W');
  g.fillLayered(4, 19, 48, 2, 'B', 'R');
  g.fillLayered(4, 24, 48, 2, 'B', 'R');

  // Bend 4 (rows 29..31, open on left)
  g.fill(10, 29, 54, 3, 'W');
  g.fillLayered(12, 27, 48, 2, 'B', 'R');
  g.fillLayered(10, 32, 50, 2, 'B', 'R');

  // Narrow fortified bridges & shortcut gates piercing the bends (so land & amphibious both shine!)
  g.clear(24, 5, 4, 3);
  g.clear(38, 13, 4, 3);
  g.clear(18, 21, 4, 3);
  g.clear(30, 29, 4, 3);

  // Carve brick breachable cross-cuts in the canyon walls
  g.fill(24, 3, 4, 2, 'B');
  g.fill(24, 8, 4, 2, 'B');
  g.fill(38, 11, 4, 2, 'B');
  g.fill(38, 16, 4, 2, 'B');
  g.fill(18, 19, 4, 2, 'B');
  g.fill(18, 24, 4, 2, 'B');
  g.fill(30, 27, 4, 2, 'B');
  g.fill(30, 32, 4, 2, 'B');

  // Steel hairpin fortresses & Energy switchback posts
  g.fill(56, 5, 4, 3, 'S');
  g.fill(4, 13, 4, 3, 'S');
  g.fill(56, 21, 4, 3, 'S');
  g.fill(4, 29, 4, 3, 'S');
  g.fillMirror(28, 10, 2, 2, 'E');
  g.fillMirror(28, 26, 2, 2, 'E');

  // Southern flanks
  g.fillLayeredMirror(2, 36, 13, 4, 'B', 'R');
  g.fillMirror(16, 36, 5, 4, 'F');

  g.placeForwardHQScreen();
  g.placeBaseHQ(BASE_HQ.col, BASE_HQ.row);
  g.clearPickups(AMPHIBIOUS_DUAL_PICKUPS);
  g.clearSpawnsWithExits(PLAYER_SPAWNS, ENEMY_SPAWNS_TOP_FLANK_10);
  return g.build();
}

/**
 * Stage 16: "16 锯齿堑壕战" — Dense diagonal zigzag sawtooth trench lines
 * of layered brick/grey walls & steel apex bunkers!
 */
function buildStage16Grid(): readonly string[] {
  const g = new LocalGridBuilder();

  // Alternating snow & forest trench zones
  g.fill(0, 2, 64, 11, 'I');
  g.fill(0, 13, 64, 11, 'F');
  g.fill(0, 24, 64, 12, 'I');
  g.fillMirror(1, 35, 16, 6, 'F');

  // 3 giant full-width sawtooth zigzag ramparts (period 16, amplitude 4)
  const bands = [7, 17, 27];
  for (const baseRow of bands) {
    for (let c = 1; c < 63; c++) {
      const phase = c % 16;
      const offset = phase <= 8 ? phase : 16 - phase; // 0..8 triangle wave
      const rCenter = baseRow + Math.round((offset - 4) * 0.55);

      // Thick 4-row layered sawtooth wall (B outer, R inner core)
      g.set(c, rCenter - 1, 'B');
      g.set(c, rCenter, 'R');
      g.set(c, rCenter + 1, 'R');
      g.set(c, rCenter + 2, 'B');

      // Drainage river pools tucked into valleys on the middle sawtooth
      if (baseRow === 17 && (phase <= 2 || phase >= 14)) {
        g.set(c, rCenter + 3, 'W');
        g.set(c, rCenter + 4, 'W');
      }
    }

    // Steel pillboxes at peaks (c = 8, 24, 40, 56) & Energy slits at troughs (c = 16, 48)
    for (const peak of [8, 24, 40, 56]) {
      g.fill(peak - 1, baseRow + 1, 3, 2, 'S');
    }
    for (const trough of [16, 48]) {
      g.fill(trough - 1, baseRow - 2, 2, 2, 'E');
    }
    // Tactical breach gaps along the zigzag faces
    for (const gap of [12, 28, 36, 52]) {
      g.clear(gap, baseRow - 3, 2, 8);
    }
  }

  // Extra layered flank bastions & forward trench
  g.fillLayeredMirror(3, 35, 11, 3, 'B', 'R');
  g.fillLayeredMirror(17, 34, 7, 3, 'B', 'R');

  g.placeForwardHQScreen();
  g.placeBaseHQ(BASE_HQ.col, BASE_HQ.row);
  g.clearSpawnsWithExits(PLAYER_SPAWNS, ENEMY_SPAWNS_TOP_FLANK_10);
  return g.build();
}

/**
 * Stage 17: "17 丛林迷城" — 80%+ connected primeval forest & hidden grey-brick labyrinth
 * — wildfire chain-reaction paradise!
 */
function buildStage17Grid(): readonly string[] {
  const g = new LocalGridBuilder();

  // Blanket 85%+ of the battlefield in continuous emerald forest
  g.fill(0, 2, 64, 39, 'F');

  // Hidden ancient temple labyrinth walls (grey reinforced + red brick) embedded inside the forest
  g.fillLayeredMirror(5, 3, 9, 3, 'B', 'R');
  g.fillLayeredMirror(18, 3, 9, 3, 'B', 'R');
  g.fillLayered(28, 5, 8, 3, 'B', 'R');

  g.fillLayeredMirror(3, 10, 4, 9, 'B', 'R');
  g.fillLayeredMirror(11, 9, 11, 3, 'B', 'R');
  g.fillLayered(25, 11, 14, 3, 'B', 'R');

  g.fillLayeredMirror(10, 15, 4, 10, 'B', 'R');
  g.fillLayeredMirror(18, 17, 9, 3, 'B', 'R');
  g.fillLayered(28, 19, 8, 4, 'B', 'R');

  g.fillLayeredMirror(3, 23, 5, 8, 'B', 'R');
  g.fillLayeredMirror(17, 24, 8, 3, 'B', 'R');
  g.fillLayered(26, 27, 12, 3, 'B', 'R');

  g.fillLayeredMirror(11, 29, 10, 3, 'B', 'R');
  g.fillLayeredMirror(3, 35, 11, 3, 'B', 'R');
  g.fillLayeredMirror(17, 34, 7, 3, 'B', 'R');

  // Ancient sunken jungle cenotes (W), mossy steel altars (S), glowing runestones (E), misty snow glades (I)
  g.fillMirror(22, 14, 3, 3, 'W');
  g.fill(30, 15, 4, 3, 'W');
  g.fillMirror(6, 20, 3, 2, 'S');
  g.fillMirror(14, 21, 2, 2, 'E');
  g.fill(30, 2, 4, 2, 'E');
  g.fillMirror(22, 28, 3, 3, 'I');
  g.fillMirror(6, 6, 4, 3, 'I');

  // Narrow bare-dirt jungle trails & southern staging clearings (keeps density ~84%!)
  g.clear(30, 2, 4, 3);
  g.clearMirror(0, 8, 5, 2);
  g.clear(2, 39, 22, 3);
  g.clear(40, 39, 22, 3);
  g.clearMirror(15, 6, 2, 24);
  g.fillLayeredMirror(3, 35, 11, 3, 'B', 'R');

  g.placeForwardHQScreen();
  g.placeBaseHQ(BASE_HQ.col, BASE_HQ.row);
  g.clearSpawnsWithExits(PLAYER_SPAWNS, ENEMY_SPAWNS_TOP_FLANK_8);
  return g.build();
}

/**
 * Stage 18: "18 三叉能源谷" — Asymmetric 3-lane tri-biome valley:
 * Left = River delta, Center = Steel canyon, Right = Dense wildfire woods!
 */
function buildStage18Grid(): readonly string[] {
  const g = new LocalGridBuilder();

  // Glowing Energy-wall canyon spines dividing the map into 3 distinct valleys
  g.fill(20, 2, 2, 34, 'E');
  g.fill(42, 2, 2, 34, 'E');
  // Brick-plugged cross-over tunnels between valleys every 9 rows
  for (const gateRow of [6, 15, 24, 32]) {
    g.fill(20, gateRow, 2, 3, 'B');
    g.fill(42, gateRow, 2, 3, 'B');
  }

  // === LEFT VALLEY (cols 0..19): River Delta & Frozen Islands ===
  g.fill(0, 4, 20, 32, 'W');
  // Winding icy land bridge & fortified river islets
  g.fill(2, 4, 6, 30, 'I');
  g.fill(8, 10, 11, 5, 'I');
  g.fill(8, 22, 11, 6, 'I');
  g.fill(12, 31, 8, 5, 'I');
  g.fillLayered(3, 6, 5, 4, 'B', 'R');
  g.fillLayered(10, 11, 7, 3, 'B', 'R');
  g.fillLayered(3, 18, 6, 4, 'B', 'R');
  g.fillLayered(10, 23, 7, 4, 'B', 'R');
  g.fill(3, 30, 6, 3, 'S');
  g.fillLayered(2, 37, 13, 3, 'B', 'R');

  // === CENTER CANYON (cols 22..41): Heavy Steel & Grey-Brick Industrial Gauntlet ===
  g.fill(22, 3, 20, 31, 'I');
  g.fill(24, 5, 6, 3, 'S');
  g.fill(34, 5, 6, 3, 'S');
  g.fillLayered(26, 10, 12, 4, 'B', 'R');
  g.fill(23, 16, 5, 3, 'S');
  g.fill(36, 16, 5, 3, 'S');
  g.fill(29, 17, 6, 3, 'R');
  g.fillLayered(24, 22, 7, 4, 'B', 'R');
  g.fillLayered(33, 22, 7, 4, 'B', 'R');
  g.fill(27, 28, 10, 3, 'S');
  g.clear(30, 28, 4, 3);
  g.fill(30, 29, 4, 1, 'R');
  g.clear(22, 12, 2, 20);
  g.clear(40, 12, 2, 20);

  // === RIGHT VALLEY (cols 44..63): Dense Wildfire Pine Woods ===
  g.fill(44, 2, 20, 39, 'F');
  g.fillLayered(47, 4, 8, 4, 'B', 'R');
  g.fillLayered(55, 11, 7, 5, 'B', 'R');
  g.fillLayered(46, 14, 7, 5, 'B', 'R');
  g.fillLayered(52, 21, 9, 4, 'B', 'R');
  g.fillLayered(46, 27, 8, 4, 'B', 'R');
  g.fillLayered(54, 32, 8, 4, 'B', 'R');
  g.fillLayered(47, 37, 12, 3, 'B', 'R');

  g.placeForwardHQScreen();
  g.placeBaseHQ(BASE_HQ.col, BASE_HQ.row);
  g.clearPickups(AMPHIBIOUS_DUAL_PICKUPS);
  g.clearSpawnsWithExits(PLAYER_SPAWNS, ENEMY_SPAWNS_TOP_FLANK_8);
  return g.build();
}

/**
 * Stage 19: "19 红心要塞" — Giant unmistakable Pixel-Art layered Heart fortress
 * surrounded by a river & snow moat + lush outer forest gardens!
 */
function buildStage19Grid(): readonly string[] {
  const g = new LocalGridBuilder();

  // Outer lush forest gardens + corner masonry pavilions
  g.fill(0, 2, 64, 39, 'F');
  g.fillLayeredMirror(2, 3, 9, 4, 'B', 'R');
  g.fillLayeredMirror(2, 14, 7, 5, 'B', 'R');
  g.fillLayeredMirror(2, 26, 9, 5, 'B', 'R');
  g.fillLayeredMirror(3, 35, 12, 4, 'B', 'R');

  // Giant implicit Heart centered around (31.5, 18.5)
  // Using (x^2 + y^2 - 1)^3 - x^2 * y^3 <= 0, with y pointing UP
  const cx = 31.5;
  const cy = 18.0;
  const scaleX = 14.2;
  const scaleY = 12.6;

  const heartVal = (c: number, r: number, s = 1): number => {
    const x = (c - cx) / (scaleX * s);
    const y = (cy - r) / (scaleY * s);
    const a = x * x + y * y - 1;
    return a * a * a - x * x * y * y * y;
  };

  for (let r = 1; r <= 35; r++) {
    for (let c = 10; c <= 53; c++) {
      const vOuterSnow = heartVal(c, r, 1.30);
      const vMoat = heartVal(c, r, 1.18);
      const vRed = heartVal(c, r, 1.0);
      const vGrey = heartVal(c, r, 0.78);
      const vChamber = heartVal(c, r, 0.56);
      const vCore = heartVal(c, r, 0.28);

      if (vCore <= 0) {
        g.set(c, r, 'E');
      } else if (vChamber <= 0) {
        g.set(c, r, 'I');
      } else if (vGrey <= 0) {
        g.set(c, r, 'R');
      } else if (vRed <= 0) {
        g.set(c, r, 'B');
      } else if (vMoat <= 0) {
        g.set(c, r, 'W');
      } else if (vOuterSnow <= 0) {
        g.set(c, r, 'I');
      }
    }
  }

  // Steel heart-chamber guards + 4 cardinal causeways across the moat into the Heart
  g.fillMirror(26, 16, 2, 3, 'S');
  g.clear(30, 2, 4, 11);
  g.clear(30, 27, 4, 8);
  g.clear(13, 16, 7, 3);
  g.clear(44, 16, 7, 3);
  // Keep red brick bridge doors at heart entrances & clear outer staging lanes (~81% density)
  g.fill(30, 11, 4, 2, 'B');
  g.fill(30, 26, 4, 2, 'B');
  g.fillMirror(17, 16, 2, 3, 'B');
  g.clearMirror(10, 4, 2, 30);
  g.clear(0, 39, 25, 3);
  g.clear(39, 39, 25, 3);

  g.placeForwardHQScreen();
  g.placeBaseHQ(BASE_HQ.col, BASE_HQ.row);
  g.clearPickups(AMPHIBIOUS_DUAL_PICKUPS);
  g.clearSpawnsWithExits(PLAYER_SPAWNS, ENEMY_SPAWNS_TOP_FLANK_8);
  return g.build();
}

/**
 * Stage 20: "20 烈焰骷髅堡" — CHAPTER 2 BOSS!
 * Unmistakable giant Pixel-Art SKULL built from grey/red brick with glowing
 * Energy-wall eyes & wildfire forest jaws!
 */
function buildStage20Grid(): readonly string[] {
  const g = new LocalGridBuilder();

  // Flanking wildfire forest flames & river moat edges
  g.fill(0, 2, 64, 39, 'F');
  g.fillMirror(1, 12, 8, 12, 'W');
  g.fillMirror(9, 10, 4, 16, 'I');
  g.fillLayeredMirror(2, 3, 9, 5, 'B', 'R');
  g.fillLayeredMirror(2, 26, 10, 5, 'B', 'R');
  g.fillLayeredMirror(2, 34, 13, 4, 'B', 'R');

  // === GIANT PIXEL-ART SKULL ===
  // 1. Cranium Dome (bold B red outer rim + R grey skull bone)
  g.fillDisc(31.5, 13.5, 17.2, 10.6, 'B');
  g.fillDisc(31.5, 13.5, 15.2, 8.8, 'R');

  // 2. Cheekbones & Jawbone silhouette
  g.fill(16, 17, 32, 7, 'B');
  g.fill(18, 17, 28, 6, 'R');
  g.fill(20, 23, 24, 10, 'B');
  g.fill(22, 23, 20, 9, 'R');

  // Steel temple brow armor & cheekbone plates
  g.fill(24, 7, 16, 2, 'S');
  g.fillMirror(17, 19, 3, 3, 'S');

  // 3. Twin Glowing Energy-Wall Eye Sockets!
  g.fillMirror(20, 11, 7, 6, 'I');
  g.fillMirror(21, 12, 5, 4, 'E');
  g.fillMirror(23, 13, 2, 2, 'I');

  // 4. Inverted Triangular Nasal Cavity
  g.fill(30, 18, 4, 2, 'W');
  g.fill(29, 20, 6, 3, 'W');

  // 5. Grinning Teeth & Wildfire Forest Jaws (alternating bone teeth & blazing F gaps!)
  g.fill(21, 26, 22, 6, 'F');
  for (const toothCol of [22, 26, 30, 34, 38]) {
    g.fill(toothCol, 26, 2, 5, 'I');
    g.fill(toothCol, 25, 2, 1, 'R');
  }

  // Tactical breach lanes & silhouette framing alleys around the Skull (~82% density)
  g.clear(30, 2, 4, 5);
  g.clearMirror(13, 10, 2, 22);
  g.clearMirror(13, 15, 4, 3);
  g.clear(29, 32, 6, 3);
  g.clear(0, 38, 25, 4);
  g.clear(39, 38, 25, 4);

  g.placeForwardHQScreen();
  g.placeBaseHQ(BASE_HQ.col, BASE_HQ.row);
  g.clearSpawnsWithExits(PLAYER_SPAWNS, ENEMY_SPAWNS_TOP_FLANK_6);
  return g.build();
}

export const CHAPTER_2_STAGES: readonly LevelDefinition[] = [
  {
    id: 'stage-11',
    name: '11 太极阴阳',
    description: '巨幅太极阴阳奇观阵：左阴冰河渡水、右阳砖石堡垒，双鱼眼暗藏决胜通道（配双渡水装）',
    cols: GRAND_COLS,
    rows: GRAND_ROWS,
    grid: buildStage11Grid(),
    baseGrid: BASE_HQ,
    playerSpawns: PLAYER_SPAWNS,
    enemySpawns: ENEMY_SPAWNS_TOP_FLANK_8,
    maxActiveEnemies: 8,
    enemyWave: makeChapterWave(
      30,
      ['ASSAULT', 'FLAME', 'RAPID', 'STANDARD', 'DEMOLITION', 'ARMOR_PIERCING', 'MINELAYER', 'ASSAULT', 'FLAME'],
      true,
    ),
    initialPickups: AMPHIBIOUS_DUAL_PICKUPS,
  },
  {
    id: 'stage-12',
    name: '12 国际象棋',
    description: '全图 8×5 巨型黑白棋盘阵：红灰堡垒格与冰雪林地格交替棋布，步步为营争夺中盘王座',
    cols: GRAND_COLS,
    rows: GRAND_ROWS,
    grid: buildStage12Grid(),
    baseGrid: BASE_HQ,
    playerSpawns: PLAYER_SPAWNS,
    enemySpawns: ENEMY_SPAWNS_TOP_FLANK_8,
    maxActiveEnemies: 8,
    enemyWave: makeChapterWave(31, [
      'STANDARD',
      'ASSAULT',
      'RAPID',
      'DEMOLITION',
      'FLAME',
      'MINELAYER',
      'ARMOR_PIERCING',
      'ASSAULT',
      'DEMOLITION',
    ]),
    initialPickups: [],
  },
  {
    id: 'stage-13',
    name: '13 洋葱嵌套堡',
    description: '五重同心嵌套要塞：红砖外城→密林火环→灰砖重壁→雪原护城→钢铁核心，层层剥皮破城',
    cols: GRAND_COLS,
    rows: GRAND_ROWS,
    grid: buildStage13Grid(),
    baseGrid: BASE_HQ,
    playerSpawns: PLAYER_SPAWNS,
    enemySpawns: ENEMY_SPAWNS_TOP_FLANK_8,
    maxActiveEnemies: 8,
    enemyWave: makeChapterWave(32, [
      'DEMOLITION',
      'ARMOR_PIERCING',
      'ASSAULT',
      'FLAME',
      'STANDARD',
      'RAPID',
      'MINELAYER',
      'DEMOLITION',
      'ARMOR_PIERCING',
    ]),
    initialPickups: [],
  },
  {
    id: 'stage-14',
    name: '14 极速冰湖漂移',
    description: '开阔特色冰湖竞技场：辽阔打滑雪原搭配蓝晶能量碰撞柱与四角林间伏击点，极速漂移对决',
    cols: GRAND_COLS,
    rows: GRAND_ROWS,
    grid: buildStage14Grid(),
    baseGrid: BASE_HQ,
    playerSpawns: PLAYER_SPAWNS,
    enemySpawns: ENEMY_SPAWNS_TOP_FLANK_10,
    maxActiveEnemies: 8,
    enemyWave: makeChapterWave(32, [
      'RAPID',
      'ASSAULT',
      'MINELAYER',
      'STANDARD',
      'FLAME',
      'DEMOLITION',
      'ARMOR_PIERCING',
      'RAPID',
      'ASSAULT',
    ]),
    initialPickups: [],
  },
  {
    id: 'stage-15',
    name: '15 九曲回廊',
    description: '九曲十八弯 S 形河道与砖石峡谷迷宫：正面迂回或穿戴基地渡水装横渡切弯奇袭（配双渡水装）',
    cols: GRAND_COLS,
    rows: GRAND_ROWS,
    grid: buildStage15Grid(),
    baseGrid: BASE_HQ,
    playerSpawns: PLAYER_SPAWNS,
    enemySpawns: ENEMY_SPAWNS_TOP_FLANK_10,
    maxActiveEnemies: 8,
    enemyWave: makeChapterWave(
      33,
      ['ASSAULT', 'MINELAYER', 'RAPID', 'FLAME', 'STANDARD', 'DEMOLITION', 'ARMOR_PIERCING', 'ASSAULT', 'MINELAYER'],
      true,
    ),
    initialPickups: AMPHIBIOUS_DUAL_PICKUPS,
  },
  {
    id: 'stage-16',
    name: '16 锯齿堑壕战',
    description: '三道巨型锯齿斜向战壕：红灰夹心壁垒与钢板棱角碉堡层层阻截，经典破壕推进战',
    cols: GRAND_COLS,
    rows: GRAND_ROWS,
    grid: buildStage16Grid(),
    baseGrid: BASE_HQ,
    playerSpawns: PLAYER_SPAWNS,
    enemySpawns: ENEMY_SPAWNS_TOP_FLANK_10,
    maxActiveEnemies: 8,
    enemyWave: makeChapterWave(33, [
      'DEMOLITION',
      'ASSAULT',
      'MINELAYER',
      'STANDARD',
      'RAPID',
      'FLAME',
      'ARMOR_PIERCING',
      'DEMOLITION',
      'ASSAULT',
    ]),
    initialPickups: [],
  },
  {
    id: 'stage-17',
    name: '17 丛林迷城',
    description: '80%+ 超高密度原始密林与林中灰砖遗迹迷宫：一发燃烧弹引爆全图林火连锁狂潮！',
    cols: GRAND_COLS,
    rows: GRAND_ROWS,
    grid: buildStage17Grid(),
    baseGrid: BASE_HQ,
    playerSpawns: PLAYER_SPAWNS,
    enemySpawns: ENEMY_SPAWNS_TOP_FLANK_8,
    maxActiveEnemies: 8,
    enemyWave: makeChapterWave(34, [
      'FLAME',
      'ASSAULT',
      'RAPID',
      'MINELAYER',
      'STANDARD',
      'DEMOLITION',
      'ARMOR_PIERCING',
      'FLAME',
      'FLAME',
    ]),
    initialPickups: [],
  },
  {
    id: 'stage-18',
    name: '18 三叉能源谷',
    description: '非对称三路奇观峡谷：左路冰河三角洲、中路钢铁重装峡、右路烈火密林，双人分工绝佳战场',
    cols: GRAND_COLS,
    rows: GRAND_ROWS,
    grid: buildStage18Grid(),
    baseGrid: BASE_HQ,
    playerSpawns: PLAYER_SPAWNS,
    enemySpawns: ENEMY_SPAWNS_TOP_FLANK_8,
    maxActiveEnemies: 9,
    enemyWave: makeChapterWave(
      34,
      ['ARMOR_PIERCING', 'FLAME', 'RAPID', 'ASSAULT', 'DEMOLITION', 'MINELAYER', 'STANDARD', 'ARMOR_PIERCING', 'FLAME'],
      true,
    ),
    initialPickups: AMPHIBIOUS_DUAL_PICKUPS,
  },
  {
    id: 'stage-19',
    name: '19 红心要塞',
    description: '巨型像素红心多层要塞：护城心形河道与冰雪外环环绕红灰心堡，浪漫与炮火齐飞（配双渡水装）',
    cols: GRAND_COLS,
    rows: GRAND_ROWS,
    grid: buildStage19Grid(),
    baseGrid: BASE_HQ,
    playerSpawns: PLAYER_SPAWNS,
    enemySpawns: ENEMY_SPAWNS_TOP_FLANK_8,
    maxActiveEnemies: 9,
    enemyWave: makeChapterWave(
      35,
      ['FLAME', 'DEMOLITION', 'ASSAULT', 'RAPID', 'MINELAYER', 'ARMOR_PIERCING', 'STANDARD', 'FLAME', 'DEMOLITION'],
      true,
    ),
    initialPickups: AMPHIBIOUS_DUAL_PICKUPS,
  },
  {
    id: 'stage-20',
    name: '20 烈焰骷髅堡',
    description: '【第2章 BOSS】巨型像素烈焰骷髅堡垒：蓝晶能量双瞳凝视战场，燃林齿颚间重甲精锐汹涌出击！',
    cols: GRAND_COLS,
    rows: GRAND_ROWS,
    grid: buildStage20Grid(),
    baseGrid: BASE_HQ,
    playerSpawns: PLAYER_SPAWNS,
    enemySpawns: ENEMY_SPAWNS_TOP_FLANK_6,
    maxActiveEnemies: 9,
    enemyWave: makeChapterWave(36, [
      'FLAME',
      'DEMOLITION',
      'ARMOR_PIERCING',
      'ASSAULT',
      'MINELAYER',
      'RAPID',
      'STANDARD',
      'FLAME',
      'DEMOLITION',
      'ARMOR_PIERCING',
    ]),
    initialPickups: [],
  },
];
