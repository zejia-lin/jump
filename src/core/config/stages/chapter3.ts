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

const ENEMY_SPAWNS_TOP_FLANK_6: readonly GridPoint[] = [
  { col: 0, row: 0 },
  { col: 30, row: 0 },
  { col: 62, row: 0 },
  { col: 0, row: 6 },
  { col: 62, row: 6 },
];

const ENEMY_SPAWNS_TOP_FLANK_4: readonly GridPoint[] = [
  { col: 0, row: 0 },
  { col: 30, row: 0 },
  { col: 62, row: 0 },
  { col: 0, row: 4 },
  { col: 62, row: 4 },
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
 * Stage 21: "21 长城烽火台" — PIXEL ART PATTERN!
 * Winding Great Wall ramparts snaking across snowy northern ridges & dense southern pine mountains,
 * crowned with 4 fortified square Beacon Towers (烽火台)!
 */
function buildStage21Grid(): readonly string[] {
  const g = new LocalGridBuilder();

  // Mountain split: Northern snowy highland (I) above the Great Wall, Southern mountain forests (F) below
  const wallCenter = (c: number): number =>
    Math.round(16 + 5.5 * Math.sin((c - 4) * 0.145) + 1.8 * Math.cos(c * 0.08));

  for (let c = 0; c < GRAND_COLS; c++) {
    const wy = wallCenter(c);
    for (let r = 2; r < 37; r++) {
      if (r < wy - 2) {
        g.set(c, r, 'I');
      } else if (r > wy + 2) {
        g.set(c, r, 'F');
      }
    }
  }

  // Mountain streams tucked in the gorges
  g.fill(13, 3, 6, 4, 'W');
  g.fill(44, 4, 6, 4, 'W');
  g.fill(26, 25, 12, 3, 'W');
  g.clear(30, 25, 4, 3);

  // Winding Great Wall Rampart: Brick battlements (B) + Grey stone parapet (R) + Steel spine (S)
  for (let c = 0; c < GRAND_COLS; c++) {
    const wy = wallCenter(c);
    // Battlement crenellations on north face
    g.set(c, wy - 2, c % 2 === 0 ? 'B' : 'R');
    g.set(c, wy - 1, 'R');
    g.set(c, wy, c % 4 === 0 ? 'S' : 'R');
    g.set(c, wy + 1, 'R');
    g.set(c, wy + 2, 'B');
  }

  // 4 Iconic Square Beacon Towers (烽火台) seated astride the winding wall
  const towerCols = [7, 22, 37, 52];
  for (const tc of towerCols) {
    const ty = wallCenter(tc + 3);
    g.fill(tc, ty - 4, 7, 9, 'B');
    g.fill(tc + 1, ty - 3, 5, 7, 'R');
    g.fill(tc + 2, ty - 2, 3, 5, 'S');
    // Glowing Energy beacon fire at the heart of every tower!
    g.fill(tc + 2, ty - 1, 3, 3, 'E');
    // South garrison doorway
    g.fill(tc + 3, ty + 2, 1, 3, 'B');
  }

  // 3 Fortified Mountain Pass Gateways piercing the Great Wall between beacon towers
  for (const passCol of [16, 31, 46]) {
    const py = wallCenter(passCol + 1);
    g.clear(passCol, py - 3, 3, 7);
    g.fill(passCol, py, 3, 1, 'B'); // destructible wooden pass gate
  }

  // Northern frontier watchposts & Southern mountain garrison forts
  g.fillLayered(4, 3, 7, 3, 'B', 'R');
  g.fillLayered(28, 4, 8, 3, 'B', 'R');
  g.fillLayered(53, 3, 7, 3, 'B', 'R');

  g.fillLayeredMirror(4, 28, 9, 4, 'B', 'R');
  g.fillLayeredMirror(16, 29, 7, 4, 'B', 'R');
  g.fillLayered(27, 29, 10, 4, 'B', 'R');
  g.fillLayeredMirror(3, 35, 13, 4, 'B', 'R');
  g.fillMirror(17, 36, 6, 4, 'F');

  g.placeForwardHQScreen();
  g.placeBaseHQ(BASE_HQ.col, BASE_HQ.row);
  g.clearSpawnsWithExits(PLAYER_SPAWNS, ENEMY_SPAWNS_TOP_FLANK_6);
  return g.build();
}

/**
 * Stage 22: "22 冰面推箱迷阵" — Dense sliding snow puzzle arena!
 * Glistening ice field studded with precision Energy-wall stoppers & frosted brick rooms.
 */
function buildStage22Grid(): readonly string[] {
  const g = new LocalGridBuilder();

  // Vast glistening Snow puzzle rink filling the arena
  g.fill(1, 2, 62, 36, 'I');
  // Frosted evergreen border woods
  g.fillMirror(0, 12, 4, 24, 'F');
  g.fillMirror(4, 34, 15, 6, 'F');

  // Precision Energy-wall sliding stoppers arranged at offset puzzle grid coordinates
  const stoppers: readonly [number, number][] = [
    [9, 5],
    [21, 7],
    [31, 4],
    [41, 7],
    [53, 5],
    [13, 12],
    [25, 11],
    [37, 11],
    [49, 12],
    [7, 18],
    [19, 17],
    [31, 18],
    [43, 17],
    [55, 18],
    [13, 24],
    [25, 23],
    [37, 23],
    [49, 24],
    [9, 30],
    [21, 29],
    [41, 29],
    [53, 30],
  ];
  for (const [c, r] of stoppers) {
    g.fill(c, r, 2, 2, 'E');
  }

  // Interlocking frosted brick/grey-brick ice boxes & frozen ice-hole hazards (W)
  g.fillLayeredMirror(5, 3, 6, 3, 'B', 'R');
  g.fillLayeredMirror(14, 4, 5, 3, 'B', 'R');
  g.fillLayered(27, 8, 10, 2, 'B', 'R');
  g.fillLayeredMirror(5, 12, 6, 4, 'B', 'R');
  g.fillLayeredMirror(15, 14, 5, 3, 'B', 'R');
  g.fillLayered(28, 14, 8, 3, 'B', 'R');
  g.fillLayeredMirror(10, 20, 6, 3, 'B', 'R');
  g.fillLayered(26, 21, 12, 2, 'B', 'R');
  g.fillLayeredMirror(5, 25, 6, 4, 'B', 'R');
  g.fillLayeredMirror(16, 26, 6, 3, 'B', 'R');
  g.fillLayered(28, 28, 8, 4, 'B', 'R');
  g.fillLayeredMirror(5, 35, 11, 3, 'B', 'R');

  // Frozen glacial meltwater ice-holes & steel anchor bumpers
  g.fillMirror(21, 13, 3, 3, 'W');
  g.fillMirror(21, 25, 3, 3, 'W');
  g.fillMirror(11, 17, 2, 2, 'S');
  g.fill(30, 25, 4, 2, 'S');

  // Crisp dry-rock braking pads (.) at key puzzle junctions
  g.clearMirror(16, 10, 3, 2);
  g.clearMirror(16, 22, 3, 2);
  g.clear(30, 11, 4, 2);

  g.placeForwardHQScreen();
  g.placeBaseHQ(BASE_HQ.col, BASE_HQ.row);
  g.clearSpawnsWithExits(PLAYER_SPAWNS, ENEMY_SPAWNS_TOP_FLANK_8);
  return g.build();
}

/**
 * Stage 23: "23 钢铁蜂巢" — High-density hexagonal-feel staggered Steel & Grey-Brick cells
 * demanding Armor-Piercing breaching & tactical hive navigation!
 */
function buildStage23Grid(): readonly string[] {
  const g = new LocalGridBuilder();

  // Fill entire hive interior with snow & forest cell bases
  g.fill(1, 2, 62, 35, 'I');

  // Tessellate staggered hexagonal pods (10 cols wide x 8 rows tall, offset by 5 cols on odd rows!)
  for (let hr = 0; hr < 4; hr++) {
    const r0 = 3 + hr * 8;
    const xOffset = hr % 2 === 0 ? 2 : 7;
    const hexCount = hr % 2 === 0 ? 6 : 5;

    for (let hc = 0; hc < hexCount; hc++) {
      const c0 = xOffset + hc * 10;
      // Hexagonal chamber outline (angled chamfered 10x8 cell!)
      // Top & bottom horizontal edges: Steel + Reinforced Brick
      g.fill(c0 + 2, r0, 6, 1, (hc + hr) % 2 === 0 ? 'S' : 'R');
      g.fill(c0 + 2, r0 + 7, 6, 1, (hc + hr) % 2 === 1 ? 'S' : 'R');
      // Angled shoulders
      g.set(c0 + 1, r0 + 1, 'R');
      g.set(c0 + 8, r0 + 1, 'R');
      g.set(c0 + 1, r0 + 6, 'R');
      g.set(c0 + 8, r0 + 6, 'R');
      // Vertical side walls: breakable Brick/Grey wax gates so tanks can breach cell-to-cell!
      g.fill(c0, r0 + 2, 1, 4, 'B');
      g.fill(c0 + 9, r0 + 2, 1, 4, 'B');
      g.fill(c0 + 1, r0 + 2, 1, 4, 'R');
      g.fill(c0 + 8, r0 + 2, 1, 4, 'R');

      // Rich interior hive biomes
      const kind = (hc * 3 + hr * 2) % 5;
      if (kind === 0) {
        g.fill(c0 + 2, r0 + 2, 6, 4, 'F');
      } else if (kind === 1) {
        g.fill(c0 + 2, r0 + 2, 6, 4, 'I');
        g.fill(c0 + 4, r0 + 3, 2, 2, 'E');
      } else if (kind === 2) {
        g.fill(c0 + 3, r0 + 2, 4, 4, 'W');
      } else if (kind === 3) {
        g.fill(c0 + 2, r0 + 2, 6, 4, '.');
        g.fill(c0 + 4, r0 + 3, 2, 2, 'S');
      } else {
        g.fill(c0 + 2, r0 + 2, 6, 4, 'F');
        g.fill(c0 + 4, r0 + 3, 2, 2, 'B');
      }

      // Open vertical hex doorways on top/bottom center for smooth AI & player traversal
      g.fill(c0 + 4, r0, 2, 1, 'B');
      g.fill(c0 + 4, r0 + 7, 2, 1, 'B');
    }
  }

  // Ensure vertical flank avenues & clean central breach lane
  g.clear(31, 2, 2, 33);
  g.fillLayeredMirror(3, 36, 12, 4, 'B', 'R');
  g.fillMirror(16, 36, 7, 4, 'F');

  g.placeForwardHQScreen();
  g.placeBaseHQ(BASE_HQ.col, BASE_HQ.row);
  g.clearSpawnsWithExits(PLAYER_SPAWNS, ENEMY_SPAWNS_TOP_FLANK_8);
  return g.build();
}

/**
 * Stage 24: "24 风车阵" — PIXEL ART PATTERN!
 * Giant 4-blade Windmill built from red+grey brick blades spinning clockwise around a steel hub!
 */
function buildStage24Grid(): readonly string[] {
  const g = new LocalGridBuilder();

  // 4 alternating quadrant countryside meadows (Forest & Snow) with millrace creeks
  g.fill(0, 2, 32, 17, 'F');
  g.fill(32, 2, 32, 17, 'I');
  g.fill(0, 19, 32, 18, 'I');
  g.fill(32, 19, 32, 18, 'F');

  // Corner millrace ponds & countryside stone farmhouses
  g.fillMirror(3, 27, 7, 5, 'W');
  g.fillMirror(4, 3, 8, 4, 'B');
  g.fillLayeredMirror(4, 3, 8, 4, 'B', 'R');
  g.fillLayeredMirror(3, 35, 11, 4, 'B', 'R');
  g.fillMirror(50, 10, 6, 3, 'W');

  // Clear crisp arena ring around the Windmill blades so the silhouette pops!
  g.fillDisc(31.5, 18.5, 22, 15, '.');
  // Soft inner grass/snow quadrants inside the rotor circle
  for (let r = 4; r <= 33; r++) {
    for (let c = 10; c <= 53; c++) {
      const dist = Math.hypot((c - 31.5) / 21, (r - 18.5) / 14.5);
      if (dist <= 1 && dist > 0.72) {
        g.set(c, r, (c < 32) === (r < 19) ? 'F' : 'I');
      }
    }
  }

  // === GIANT 4-BLADE CLOCKWISE WINDMILL ===
  // 1. North Blade (vertical arm + eastward swept brick/grey sail)
  g.fill(30, 3, 4, 13, 'R');
  g.fill(31, 4, 2, 11, 'S');
  g.fillLayered(34, 3, 10, 6, 'B', 'R');
  g.fill(34, 9, 6, 3, 'B');
  g.fill(44, 3, 2, 6, 'E'); // glowing wingtip

  // 2. East Blade (horizontal arm + southward swept sail)
  g.fill(35, 17, 21, 4, 'R');
  g.fill(36, 18, 19, 2, 'S');
  g.fillLayered(44, 21, 12, 8, 'B', 'R');
  g.fill(39, 21, 5, 5, 'B');
  g.fill(44, 29, 12, 2, 'E');

  // 3. South Blade (vertical arm + westward swept sail)
  g.fill(30, 22, 4, 12, 'R');
  g.fill(31, 23, 2, 10, 'S');
  g.fillLayered(20, 27, 10, 6, 'B', 'R');
  g.fill(24, 24, 6, 3, 'B');
  g.fill(18, 27, 2, 6, 'E');

  // 4. West Blade (horizontal arm + northward swept sail)
  g.fill(8, 17, 21, 4, 'R');
  g.fill(9, 18, 19, 2, 'S');
  g.fillLayered(8, 9, 12, 8, 'B', 'R');
  g.fill(20, 12, 5, 5, 'B');
  g.fill(8, 7, 12, 2, 'E');

  // 5. Central Armored Steel Rotor Hub (8x8) with glowing dynamo core
  g.fill(28, 15, 8, 8, 'S');
  g.fill(29, 16, 6, 6, 'R');
  g.fill(30, 17, 4, 4, 'E');
  // Breachable red-brick axle maintenance hatches
  g.fill(31, 15, 2, 1, 'B');
  g.fill(31, 22, 2, 1, 'B');
  g.fill(28, 18, 1, 2, 'B');
  g.fill(35, 18, 1, 2, 'B');

  g.placeForwardHQScreen();
  g.placeBaseHQ(BASE_HQ.col, BASE_HQ.row);
  g.clearSpawnsWithExits(PLAYER_SPAWNS, ENEMY_SPAWNS_TOP_FLANK_8);
  return g.build();
}

/**
 * Stage 25: "25 跨海群岛炮战" — OPEN-FEATURED naval archipelago (34%-42% non-empty)!
 * Expansive river ocean lagoons with scattered fortified brick/forest islands
 * + 2 AMPHIBIOUS crates + amphibious enemy fleet!
 */
function buildStage25Grid(): readonly string[] {
  const g = new LocalGridBuilder();

  // Expansive sweeping River Sea basins (open coastal beaches & shallow straits keep density ~39%!)
  g.fillDisc(18, 15, 14, 8, 'W');
  g.fillDisc(46, 15, 14, 8, 'W');
  g.fillDisc(32, 24, 19, 7, 'W');

  // Open sandbar straits slicing gently between lagoons so land & amphibious tanks both maneuver freely
  g.clear(30, 8, 4, 12);
  g.clear(12, 21, 4, 10);
  g.clear(48, 21, 4, 10);

  // 7 Scattered Fortified Archipelago Islands rising from the sea!
  // NW Fortress Island
  g.fill(9, 10, 8, 6, 'F');
  g.fillLayered(11, 11, 5, 4, 'B', 'R');
  g.fill(10, 15, 3, 1, 'I');

  // NE Fortress Island
  g.fill(47, 10, 8, 6, 'F');
  g.fillLayered(48, 11, 5, 4, 'B', 'R');
  g.fill(51, 15, 3, 1, 'I');

  // Central Lighthouse Atoll
  g.fill(27, 21, 10, 6, 'I');
  g.fillLayered(28, 22, 8, 4, 'B', 'R');
  g.fill(31, 23, 2, 2, 'E');

  // West Artillery Cay
  g.fill(18, 23, 6, 4, 'B');
  g.fill(19, 24, 4, 2, 'S');
  g.fill(16, 24, 2, 3, 'F');

  // East Artillery Cay
  g.fill(40, 23, 6, 4, 'B');
  g.fill(41, 24, 4, 2, 'S');
  g.fill(46, 24, 2, 3, 'F');

  // Twin Northern Escort Reefs
  g.fillMirror(23, 5, 5, 3, 'B');
  g.fillMirror(24, 6, 3, 1, 'R');
  g.fillMirror(4, 28, 6, 4, 'F');

  g.placeForwardHQScreen();
  g.placeBaseHQ(BASE_HQ.col, BASE_HQ.row);
  g.clearPickups(AMPHIBIOUS_DUAL_PICKUPS);
  g.clearSpawnsWithExits(PLAYER_SPAWNS, ENEMY_SPAWNS_TOP_FLANK_8);
  return g.build();
}

/**
 * Stage 26: "26 斜角断层" — ASYMMETRIC 45-degree diagonal canyon splitting the map
 * into a Northern Glacial Ice Fortress & Southern Tropical Jungle Ruins!
 */
function buildStage26Grid(): readonly string[] {
  const g = new LocalGridBuilder();

  // Diagonal split line: d = (c - 32) + 1.45 * (r - 19)
  // d < -4 => Northwest Arctic Ice Fortress (I + S + R)
  // -4 <= d <= 4 => Diagonal Fault Canyon (W river rift + E tectonic energy pillars)
  // d > 4 => Southeast Tropical Jungle Ruins (F + B + R)
  for (let r = 2; r < 37; r++) {
    for (let c = 0; c < GRAND_COLS; c++) {
      const d = (c - 32) + 1.45 * (r - 19);
      if (d < -4.2) {
        g.set(c, r, 'I');
      } else if (d > 4.2) {
        g.set(c, r, 'F');
      } else {
        // Diagonal tectonic river rift
        g.set(c, r, 'W');
      }
    }
  }

  // Tectonic Energy-wall pillars lining the diagonal fault cliff
  for (const [ec, er] of [
    [13, 30],
    [22, 24],
    [34, 16],
    [43, 10],
    [52, 4],
  ] as const) {
    g.fill(ec, er, 2, 2, 'E');
  }

  // 3 Wide Diagonal Canyon Bridges spanning the fault line!
  g.clear(14, 27, 6, 6);
  g.clear(29, 17, 6, 6);
  g.clear(44, 7, 6, 6);
  g.fill(30, 19, 4, 2, 'B'); // center bridge toll gate

  // === NORTHWEST HALF: ARCTIC STEEL & GREY-BRICK FORTRESS ===
  g.fillLayered(4, 3, 10, 4, 'R', 'S');
  g.fillLayered(17, 3, 9, 4, 'B', 'R');
  g.fill(29, 3, 10, 3, 'S');
  g.fillLayered(4, 10, 9, 4, 'B', 'R');
  g.fill(16, 10, 8, 3, 'S');
  g.fillLayered(27, 9, 8, 4, 'B', 'R');
  g.fillLayered(4, 17, 8, 5, 'R', 'S');
  g.fillLayered(15, 17, 8, 4, 'B', 'R');
  g.fillLayered(3, 25, 8, 4, 'B', 'R');

  // === SOUTHEAST HALF: TROPICAL JUNGLE BRICK RUINS ===
  g.fillLayered(50, 12, 10, 4, 'B', 'R');
  g.fillLayered(41, 18, 9, 4, 'B', 'R');
  g.fillLayered(53, 19, 8, 5, 'B', 'R');
  g.fillLayered(33, 24, 10, 4, 'B', 'R');
  g.fillLayered(46, 26, 11, 4, 'B', 'R');
  g.fillLayered(24, 30, 10, 3, 'B', 'R');
  g.fillLayered(38, 32, 9, 4, 'B', 'R');
  g.fillLayered(50, 33, 10, 4, 'B', 'R');

  // Southern flank cover
  g.fillLayered(3, 35, 12, 4, 'B', 'R');
  g.fill(16, 36, 7, 4, 'I');

  g.placeForwardHQScreen();
  g.placeBaseHQ(BASE_HQ.col, BASE_HQ.row);
  g.clearSpawnsWithExits(PLAYER_SPAWNS, ENEMY_SPAWNS_TOP_FLANK_8);
  return g.build();
}

/**
 * Stage 27: "27 地雷海峡" — Dense narrow choke straits guarded by brick pillboxes
 * & heavy Minelayer waves (+ 2 AMPHIBIOUS crates + amphibious mine-fleet)!
 */
function buildStage27Grid(): readonly string[] {
  const g = new LocalGridBuilder();

  // Deep Strait waters squeezing the battlefield from West & East
  g.fill(0, 10, 64, 17, 'W');

  // Northern & Southern fortified peninsula shorelands
  g.fill(0, 2, 64, 8, 'F');
  g.fill(0, 27, 64, 14, 'F');

  // 3 Narrow Fortified Causeway Straits cutting north-south across the sea!
  // West Strait (cols 9..16), Center Grand Strait (cols 27..36), East Strait (cols 47..54)
  g.fill(9, 10, 8, 17, 'I');
  g.fill(27, 10, 10, 17, 'I');
  g.fill(47, 10, 8, 17, 'I');

  // Cross-island horizontal steel causeway connecting all 3 straits at mid-sea (rows 17..20)
  g.fill(8, 17, 48, 4, 'I');
  g.fillMirror(19, 17, 6, 4, 'R');
  g.clearMirror(21, 18, 2, 2);

  // Guard Pillboxes & Mine-Choke Bunkers along every strait!
  g.fillLayeredMirror(10, 12, 6, 3, 'B', 'R');
  g.fillLayeredMirror(10, 22, 6, 3, 'B', 'R');
  g.fill(29, 11, 6, 3, 'S');
  g.clear(31, 11, 2, 3);
  g.fillLayered(28, 17, 8, 4, 'B', 'R');
  g.fill(29, 23, 6, 3, 'S');
  g.clear(31, 23, 2, 3);

  // Glowing Energy mine-buoy channel markers
  g.fillMirror(7, 13, 2, 2, 'E');
  g.fillMirror(7, 22, 2, 2, 'E');
  g.fillMirror(25, 13, 2, 2, 'E');
  g.fillMirror(25, 22, 2, 2, 'E');

  // Dense Northern & Southern coastal defense belts
  g.fillLayeredMirror(4, 3, 9, 4, 'B', 'R');
  g.fillLayeredMirror(16, 3, 9, 4, 'B', 'R');
  g.fillLayered(27, 3, 10, 4, 'B', 'R');

  g.fillLayeredMirror(3, 28, 10, 4, 'B', 'R');
  g.fillLayeredMirror(16, 28, 8, 4, 'B', 'R');
  g.fillLayered(26, 29, 12, 4, 'B', 'R');
  g.fillLayeredMirror(3, 35, 12, 3, 'B', 'R');

  // Clear coastal approach roads & southern staging apron (~81% density)
  g.clear(2, 8, 60, 2);
  g.clear(0, 38, 25, 4);
  g.clear(39, 38, 25, 4);

  g.placeForwardHQScreen();
  g.placeBaseHQ(BASE_HQ.col, BASE_HQ.row);
  g.clearPickups(AMPHIBIOUS_DUAL_PICKUPS);
  g.clearSpawnsWithExits(PLAYER_SPAWNS, ENEMY_SPAWNS_TOP_FLANK_4);
  return g.build();
}

/**
 * Stage 28: "28 十字城堡" — Massive dense Maltese-Cross fortified castle
 * surrounded by a river moat & dense royal hunting forests!
 */
function buildStage28Grid(): readonly string[] {
  const g = new LocalGridBuilder();

  // Royal hunting forest blanketing all 4 outer corners
  g.fill(0, 2, 64, 39, 'F');

  // Corner watchtowers tucked into the hunting forest
  g.fillLayeredMirror(3, 3, 9, 5, 'B', 'R');
  g.fillLayeredMirror(3, 29, 10, 5, 'B', 'R');
  g.fillLayeredMirror(3, 36, 12, 4, 'B', 'R');

  // Castle Moat hugging the 4 recessed corners of the Maltese Cross
  g.fillMirror(14, 6, 9, 8, 'W');
  g.fillMirror(14, 24, 9, 8, 'W');

  // === GIANT MALTESE CROSS FORTIFIED CASTLE (centered at 31.5, 18.5) ===
  // Vertical Cross Arm (flared at North & South tips!)
  g.fill(23, 3, 18, 31, 'B');
  g.fill(25, 4, 14, 29, 'R');
  g.fill(27, 6, 10, 25, 'I');
  // Flared North & South bastion horns
  g.fill(20, 3, 24, 4, 'B');
  g.fill(22, 4, 20, 2, 'R');
  g.fillMirror(20, 3, 3, 3, 'S');
  g.fill(20, 30, 24, 4, 'B');
  g.fill(22, 31, 20, 2, 'R');
  g.fillMirror(20, 31, 3, 3, 'S');

  // Horizontal Cross Arm (flared at West & East tips!)
  g.fill(10, 13, 44, 12, 'B');
  g.fill(12, 15, 40, 8, 'R');
  g.fill(14, 16, 36, 6, 'I');
  // Flared West & East bastion horns
  g.fillMirror(10, 10, 4, 18, 'B');
  g.fillMirror(11, 12, 2, 14, 'R');
  g.fillMirror(10, 10, 3, 3, 'S');
  g.fillMirror(10, 25, 3, 3, 'S');

  // Inner Sanctuary Keep at the intersection of the Cross
  g.fill(27, 15, 10, 8, 'S');
  g.fill(29, 17, 6, 4, 'I');
  g.fill(31, 18, 2, 2, 'E');
  // Energy sanctuary archways & interior barrack walls
  g.fillMirror(24, 17, 2, 4, 'E');
  g.fill(30, 13, 4, 2, 'E');
  g.fill(30, 23, 4, 2, 'E');
  g.fill(29, 8, 6, 3, 'B');
  g.fill(29, 27, 6, 3, 'B');
  g.fillMirror(17, 17, 4, 4, 'B');

  // 4 Cardinal Castle Drawbridge Gates
  g.clear(30, 3, 4, 4);
  g.clear(30, 30, 4, 5);
  g.clear(10, 17, 5, 4);
  g.clear(49, 17, 5, 4);

  g.placeForwardHQScreen();
  g.placeBaseHQ(BASE_HQ.col, BASE_HQ.row);
  g.clearSpawnsWithExits(PLAYER_SPAWNS, ENEMY_SPAWNS_TOP_FLANK_8);
  return g.build();
}

/**
 * Stage 29: "29 火焰迷宫" — Interlocking brick/grey-brick corridors stuffed with
 * ONE continuous connected wildfire forest ribbon — one flame shot lights the whole maze!
 */
function buildStage29Grid(): readonly string[] {
  const g = new LocalGridBuilder();

  // Fill entire maze corridor network with continuous connected Forest ('F')!
  g.fill(1, 2, 62, 35, 'F');

  // Interlocking symmetrical masonry labyrinth walls (2-3 cell wide burning corridors between every wall!)
  // Row band 1 (rows 4..6)
  g.fillLayeredMirror(4, 4, 12, 3, 'B', 'R');
  g.fillLayeredMirror(19, 4, 9, 3, 'B', 'R');
  g.fill(31, 4, 2, 8, 'S');

  // Row band 2 (rows 10..12)
  g.fillLayeredMirror(3, 10, 8, 3, 'B', 'R');
  g.fillLayeredMirror(14, 9, 3, 9, 'B', 'R');
  g.fillLayeredMirror(20, 10, 8, 3, 'B', 'R');

  // Row band 3 (rows 16..18)
  g.fillLayeredMirror(4, 16, 7, 3, 'B', 'R');
  g.fillLayeredMirror(20, 16, 9, 3, 'B', 'R');
  g.fill(29, 15, 6, 5, 'S');
  g.fill(30, 16, 4, 3, 'F'); // burning center heart!

  // Row band 4 (rows 22..24)
  g.fillLayeredMirror(3, 22, 10, 3, 'B', 'R');
  g.fillLayeredMirror(16, 21, 3, 8, 'B', 'R');
  g.fillLayeredMirror(22, 22, 8, 3, 'B', 'R');

  // Row band 5 (rows 28..30)
  g.fillLayeredMirror(4, 28, 9, 3, 'B', 'R');
  g.fillLayeredMirror(21, 28, 10, 3, 'B', 'R');

  // Strategic Energy fire-gates, small firebreak water basins & cool snow pockets
  g.fillMirror(11, 13, 2, 3, 'E');
  g.fillMirror(11, 25, 2, 3, 'E');
  g.fillMirror(27, 25, 2, 3, 'E');
  g.fillMirror(5, 19, 4, 2, 'W');
  g.fillMirror(24, 13, 4, 2, 'I');
  g.fillMirror(14, 32, 5, 3, 'I');

  // Southern timber ramparts
  g.fillLayeredMirror(3, 34, 10, 4, 'B', 'R');
  g.fillLayeredMirror(16, 35, 7, 3, 'B', 'R');

  g.placeForwardHQScreen();
  g.placeBaseHQ(BASE_HQ.col, BASE_HQ.row);
  g.clearSpawnsWithExits(PLAYER_SPAWNS, ENEMY_SPAWNS_TOP_FLANK_8);
  return g.build();
}

/**
 * Stage 30: "30 怒海航母" — CHAPTER 3 BOSS!
 * Unmistakable giant Pixel-Art AIRCRAFT CARRIER floating in a huge river ocean
 * with armored flight deck, runway markings, electromagnetic catapults, starboard control tower
 * + 2 AMPHIBIOUS crates + elite amphibious fleet!
 */
function buildStage30Grid(): readonly string[] {
  const g = new LocalGridBuilder();

  // Vast deep River Ocean covering rows 3..34
  g.fill(0, 3, 64, 32, 'W');

  // Northern naval dock staging strip (rows 0..2 open pier tarmac) & Southern beachhead (rows 35..41)
  g.clear(0, 0, 64, 3);
  g.clear(0, 35, 64, 7);
  // Crisp coastal snow breakwaters & lush escort islands in all 4 map corners
  g.fillMirror(4, 1, 14, 1, 'I');
  g.fillMirror(1, 3, 6, 4, 'F');
  g.fillMirror(1, 31, 8, 5, 'F');
  g.fillLayeredMirror(2, 36, 12, 4, 'B', 'R');
  g.fillMirror(15, 36, 6, 2, 'I');

  // === GIANT PIXEL-ART AIRCRAFT CARRIER (cols 6..57, rows 9..28) ===
  // 1. Armored Steel Outer Hull & Flight Deck Silhouette
  // Main broad hull (cols 7..49, rows 11..27)
  g.fill(7, 11, 43, 17, 'S');
  // Flight deck main surface (grey reinforced steel/decking 'R')
  g.fill(8, 12, 41, 15, 'R');
  // Angled flight deck overhang (port-side sponson, rows 24..28, cols 14..38)
  g.fill(13, 25, 26, 4, 'S');
  g.fill(15, 25, 22, 3, 'R');

  // Tapered Armored Bow pointing East (cols 49..58)
  g.fill(49, 13, 4, 13, 'S');
  g.fill(49, 14, 3, 11, 'R');
  g.fill(53, 15, 3, 9, 'S');
  g.fill(53, 16, 2, 7, 'R');
  g.fill(56, 17, 2, 5, 'S');
  g.fill(58, 18, 1, 3, 'S');

  // 2. Crisp Runway Centerline & Angled Landing Deck Markings (tarmac '.' + white 'I' stripes!)
  g.clear(9, 18, 45, 3); // main axial dark tarmac runway
  g.fill(9, 17, 45, 1, 'I'); // north runway boundary line
  g.fill(9, 21, 45, 1, 'I'); // south runway boundary line
  g.fill(11, 15, 34, 2, 'I'); // upper taxi lane
  g.fill(16, 22, 26, 2, 'I'); // angled landing deck lane
  // Runway dashed centerline bricks / arresting wire barricades
  for (let c = 12; c <= 46; c += 6) {
    g.fill(c, 19, 3, 1, 'B');
  }

  // 3. Electromagnetic Catapult Rails (glowing blue 'E' Energy walls on bow & waist!)
  g.fill(40, 14, 11, 1, 'E');
  g.fill(40, 23, 9, 1, 'E');
  g.fill(10, 13, 9, 1, 'E');

  // 4. Starboard Control Island / Superstructure Tower (cols 27..37, rows 8..13)
  g.fill(26, 8, 12, 6, 'S');
  g.fill(28, 9, 8, 4, 'R');
  g.fill(30, 10, 4, 2, 'E'); // bridge radar core

  // 5. Deck Hangar Munition Crates (breakable B+R tactical cover on deck)
  g.fillLayered(12, 21, 5, 3, 'B', 'R');
  g.fillLayered(21, 13, 4, 3, 'B', 'R');
  g.fillLayered(38, 16, 5, 2, 'B', 'R');
  g.fillLayered(28, 24, 6, 3, 'B', 'R');

  // 6. Armored Naval Boarding Ramps (North & South gangways so non-amphibious tanks can also storm the carrier!)
  g.fill(15, 3, 4, 9, 'I');
  g.fill(45, 3, 4, 10, 'I');
  g.fill(19, 28, 4, 7, 'I');
  g.fill(41, 26, 4, 9, 'I');
  // Breakable boarding ramp barriers
  g.fill(15, 7, 4, 2, 'B');
  g.fill(45, 7, 4, 2, 'B');
  g.fill(19, 31, 4, 2, 'B');
  g.fill(41, 31, 4, 2, 'B');

  g.placeForwardHQScreen();
  g.placeBaseHQ(BASE_HQ.col, BASE_HQ.row);
  g.clearPickups(AMPHIBIOUS_DUAL_PICKUPS);
  g.clearSpawnsWithExits(PLAYER_SPAWNS, ENEMY_SPAWNS_TOP_FLANK_4);
  return g.build();
}

export const CHAPTER_3_STAGES: readonly LevelDefinition[] = [
  {
    id: 'stage-21',
    name: '21 长城烽火台',
    description: '蜿蜒万里长城与四座方形蓝晶烽火台：北坡冰雪险岭、南坡苍翠松林，守关破隘气势恢宏',
    cols: GRAND_COLS,
    rows: GRAND_ROWS,
    grid: buildStage21Grid(),
    baseGrid: BASE_HQ,
    playerSpawns: PLAYER_SPAWNS,
    enemySpawns: ENEMY_SPAWNS_TOP_FLANK_6,
    maxActiveEnemies: 8,
    enemyWave: makeChapterWave(34, [
      'DEMOLITION',
      'ASSAULT',
      'ARMOR_PIERCING',
      'FLAME',
      'MINELAYER',
      'RAPID',
      'STANDARD',
      'DEMOLITION',
      'ASSAULT',
    ]),
    initialPickups: [],
  },
  {
    id: 'stage-22',
    name: '22 冰面推箱迷阵',
    description: '高密度冰雪滑行益智迷阵：蓝晶能量阻挡柱构成错位滑行折返道，极速漂移与精准卡位试炼',
    cols: GRAND_COLS,
    rows: GRAND_ROWS,
    grid: buildStage22Grid(),
    baseGrid: BASE_HQ,
    playerSpawns: PLAYER_SPAWNS,
    enemySpawns: ENEMY_SPAWNS_TOP_FLANK_8,
    maxActiveEnemies: 8,
    enemyWave: makeChapterWave(35, [
      'RAPID',
      'MINELAYER',
      'ASSAULT',
      'FLAME',
      'STANDARD',
      'DEMOLITION',
      'ARMOR_PIERCING',
      'RAPID',
      'MINELAYER',
    ]),
    initialPickups: [],
  },
  {
    id: 'stage-23',
    name: '23 钢铁蜂巢',
    description: '错位六边形钢铁灰砖蜂巢要塞：密布重甲蜂室，唯有穿甲弹与爆破弹方能打通蜂窝血路！',
    cols: GRAND_COLS,
    rows: GRAND_ROWS,
    grid: buildStage23Grid(),
    baseGrid: BASE_HQ,
    playerSpawns: PLAYER_SPAWNS,
    enemySpawns: ENEMY_SPAWNS_TOP_FLANK_8,
    maxActiveEnemies: 9,
    enemyWave: makeChapterWave(36, [
      'ARMOR_PIERCING',
      'DEMOLITION',
      'ASSAULT',
      'MINELAYER',
      'FLAME',
      'RAPID',
      'STANDARD',
      'ARMOR_PIERCING',
      'DEMOLITION',
    ]),
    initialPickups: [],
  },
  {
    id: 'stage-24',
    name: '24 风车阵',
    description: '巨型像素四叶风车奇观阵：红灰双层风帆环绕中央钢铁轮毂顺时针旋展，四象限风场大混战',
    cols: GRAND_COLS,
    rows: GRAND_ROWS,
    grid: buildStage24Grid(),
    baseGrid: BASE_HQ,
    playerSpawns: PLAYER_SPAWNS,
    enemySpawns: ENEMY_SPAWNS_TOP_FLANK_8,
    maxActiveEnemies: 9,
    enemyWave: makeChapterWave(36, [
      'RAPID',
      'ASSAULT',
      'FLAME',
      'DEMOLITION',
      'MINELAYER',
      'ARMOR_PIERCING',
      'STANDARD',
      'RAPID',
      'ASSAULT',
    ]),
    initialPickups: [],
  },
  {
    id: 'stage-25',
    name: '25 跨海群岛炮战',
    description: '开阔特色海上群岛战场：浩瀚海湾与七座要塞孤岛星罗棋布，穿戴渡水装迎战两栖舰队！（配双渡水装）',
    cols: GRAND_COLS,
    rows: GRAND_ROWS,
    grid: buildStage25Grid(),
    baseGrid: BASE_HQ,
    playerSpawns: PLAYER_SPAWNS,
    enemySpawns: ENEMY_SPAWNS_TOP_FLANK_8,
    maxActiveEnemies: 9,
    enemyWave: makeChapterWave(
      37,
      ['ASSAULT', 'ARMOR_PIERCING', 'RAPID', 'DEMOLITION', 'FLAME', 'MINELAYER', 'STANDARD', 'ASSAULT', 'RAPID'],
      true,
    ),
    initialPickups: AMPHIBIOUS_DUAL_PICKUPS,
  },
  {
    id: 'stage-26',
    name: '26 斜角断层',
    description: '非对称 45° 斜向地质大裂谷：西北极寒钢铁雪堡与东南热带密林砖墟隔河对峙，三桥定胜负',
    cols: GRAND_COLS,
    rows: GRAND_ROWS,
    grid: buildStage26Grid(),
    baseGrid: BASE_HQ,
    playerSpawns: PLAYER_SPAWNS,
    enemySpawns: ENEMY_SPAWNS_TOP_FLANK_8,
    maxActiveEnemies: 9,
    enemyWave: makeChapterWave(37, [
      'FLAME',
      'ARMOR_PIERCING',
      'DEMOLITION',
      'ASSAULT',
      'RAPID',
      'MINELAYER',
      'STANDARD',
      'FLAME',
      'ARMOR_PIERCING',
    ]),
    initialPickups: [],
  },
  {
    id: 'stage-27',
    name: '27 地雷海峡',
    description: '危机四伏的狭窄海上地峡：三条砖钢堡垒堤道暗藏布雷坦伏兵，渡水包抄或扫雷强攻！（配双渡水装）',
    cols: GRAND_COLS,
    rows: GRAND_ROWS,
    grid: buildStage27Grid(),
    baseGrid: BASE_HQ,
    playerSpawns: PLAYER_SPAWNS,
    enemySpawns: ENEMY_SPAWNS_TOP_FLANK_4,
    maxActiveEnemies: 9,
    enemyWave: makeChapterWave(
      38,
      ['MINELAYER', 'DEMOLITION', 'ASSAULT', 'ARMOR_PIERCING', 'FLAME', 'RAPID', 'STANDARD', 'MINELAYER', 'MINELAYER'],
      true,
    ),
    initialPickups: AMPHIBIOUS_DUAL_PICKUPS,
  },
  {
    id: 'stage-28',
    name: '28 十字城堡',
    description: '雄伟巨型马耳他十字重装城堡：四翼钢角棱堡与护城河密林环抱圣殿核心，经典攻城血战',
    cols: GRAND_COLS,
    rows: GRAND_ROWS,
    grid: buildStage28Grid(),
    baseGrid: BASE_HQ,
    playerSpawns: PLAYER_SPAWNS,
    enemySpawns: ENEMY_SPAWNS_TOP_FLANK_8,
    maxActiveEnemies: 9,
    enemyWave: makeChapterWave(38, [
      'DEMOLITION',
      'ARMOR_PIERCING',
      'ASSAULT',
      'FLAME',
      'MINELAYER',
      'RAPID',
      'STANDARD',
      'DEMOLITION',
      'ARMOR_PIERCING',
    ]),
    initialPickups: [],
  },
  {
    id: 'stage-29',
    name: '29 火焰迷宫',
    description: '纵横交错的砖石走廊塞满连绵通林火道：一发烈焰弹即可点燃整座迷宫上演多米诺火海！',
    cols: GRAND_COLS,
    rows: GRAND_ROWS,
    grid: buildStage29Grid(),
    baseGrid: BASE_HQ,
    playerSpawns: PLAYER_SPAWNS,
    enemySpawns: ENEMY_SPAWNS_TOP_FLANK_8,
    maxActiveEnemies: 9,
    enemyWave: makeChapterWave(39, [
      'FLAME',
      'DEMOLITION',
      'ASSAULT',
      'RAPID',
      'MINELAYER',
      'ARMOR_PIERCING',
      'STANDARD',
      'FLAME',
      'DEMOLITION',
    ]),
    initialPickups: [],
  },
  {
    id: 'stage-30',
    name: '30 怒海航母',
    description: '【第3章 BOSS】巨型像素航空母舰雄踞怒海：钢甲飞行甲板、电磁弹射轨与舰岛塔台决战两栖重甲军团！（配双渡水装）',
    cols: GRAND_COLS,
    rows: GRAND_ROWS,
    grid: buildStage30Grid(),
    baseGrid: BASE_HQ,
    playerSpawns: PLAYER_SPAWNS,
    enemySpawns: ENEMY_SPAWNS_TOP_FLANK_4,
    maxActiveEnemies: 10,
    enemyWave: makeChapterWave(
      40,
      ['ARMOR_PIERCING', 'DEMOLITION', 'FLAME', 'ASSAULT', 'MINELAYER', 'RAPID', 'STANDARD', 'ARMOR_PIERCING', 'DEMOLITION', 'FLAME'],
      true,
    ),
    initialPickups: AMPHIBIOUS_DUAL_PICKUPS,
  },
];
