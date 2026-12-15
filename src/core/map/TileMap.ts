import {
  BRICK_HP,
  HALF_TILE_SIZE,
  REINFORCED_BRICK_HP,
  SUB_ALL,
  SUB_BOTTOM,
  SUB_LEFT,
  SUB_RIGHT,
  SUB_TOP,
  TILE_SIZE,
} from '../config/constants.ts';
import { TILE_CHAR_MAP, type LevelDefinition } from '../config/levels.ts';
import type {
  Direction,
  EquipmentType,
  ProjectileKind,
  TileCell,
  TileMapSnapshot,
  TileType,
} from '../types.ts';

export type TileHitOutcome =
  | 'PASS'
  | 'DAMAGED'
  | 'DESTROYED'
  | 'BOUNCED'
  | 'BASE_HIT';

export interface TileHitResult {
  outcome: TileHitOutcome;
  tileType: TileType;
  remainingHp: number;
  col: number;
  row: number;
}

export interface ProjectileCellHitOptions {
  direction?: Direction;
  hitX?: number;
  hitY?: number;
  /** Lateral half-width perpendicular to travel axis for fine-grained sub-brick carving. */
  lateralHalf?: number;
  /** When true (e.g. centered PRIMARY shot across a solid 2-cell wall seam), chips the full front half-slice. */
  fullFrontSlice?: boolean;
}

function getDirectionalSlices(direction: Direction | undefined): {
  front: number;
  back: number;
} {
  switch (direction) {
    case 'DOWN':
      return { front: SUB_TOP, back: SUB_BOTTOM };
    case 'RIGHT':
      return { front: SUB_LEFT, back: SUB_RIGHT };
    case 'LEFT':
      return { front: SUB_RIGHT, back: SUB_LEFT };
    case 'UP':
    default:
      return { front: SUB_BOTTOM, back: SUB_TOP };
  }
}

/** Picks the single intact 8x8 sub-quadrant inside `stripMask` closest to (hitX, hitY). */
function pickSingleSubQuadrant(
  currentMask: number,
  stripMask: number,
  col: number,
  row: number,
  hitX?: number,
  hitY?: number,
): number {
  const candidates = currentMask & stripMask;
  const searchMask = candidates !== 0 ? candidates : currentMask;
  if (searchMask === 0) return 0;

  const cellX = col * HALF_TILE_SIZE;
  const cellY = row * HALF_TILE_SIZE;
  const qSize = HALF_TILE_SIZE * 0.5;
  const tx = hitX ?? cellX + HALF_TILE_SIZE * 0.5;
  const ty = hitY ?? cellY + HALF_TILE_SIZE * 0.5;

  let bestBit = 0;
  let bestDistSq = Number.POSITIVE_INFINITY;
  for (let q = 0; q < 4; q++) {
    const bit = 1 << q;
    if ((searchMask & bit) === 0) continue;
    const cx = cellX + ((q & 1) + 0.5) * qSize;
    const cy = cellY + (((q >> 1) & 1) + 0.5) * qSize;
    const dSq = (cx - tx) * (cx - tx) + (cy - ty) * (cy - ty);
    if (dSq < bestDistSq) {
      bestDistSq = dSq;
      bestBit = bit;
    }
  }
  return bestBit;
}

function popcount4(mask: number): number {
  let n = mask & SUB_ALL;
  let c = 0;
  while (n > 0) {
    c += n & 1;
    n >>= 1;
  }
  return c;
}

export function createTileCell(type: TileType): TileCell {
  if (type === 'BRICK') {
    return { type, hp: BRICK_HP, maxHp: BRICK_HP, subMask: SUB_ALL };
  }
  if (type === 'REINFORCED_BRICK') {
    return { type, hp: REINFORCED_BRICK_HP, maxHp: REINFORCED_BRICK_HP, subMask: SUB_ALL };
  }
  return { type, hp: 0, maxHp: 0 };
}

export class TileMap {
  readonly cols: number;
  readonly rows: number;
  readonly halfTileSize: number = HALF_TILE_SIZE;
  readonly tileSize: number = TILE_SIZE;
  readonly width: number;
  readonly height: number;
  private readonly cells: TileCell[];

  constructor(cols: number, rows: number, cells?: TileCell[]) {
    this.cols = cols;
    this.rows = rows;
    this.width = cols * HALF_TILE_SIZE;
    this.height = rows * HALF_TILE_SIZE;

    if (cells) {
      if (cells.length !== cols * rows) {
        throw new Error(`Expected ${cols * rows} cells, received ${cells.length}`);
      }
      this.cells = cells.map((c) => ({ ...c }));
    } else {
      this.cells = Array.from({ length: cols * rows }, () => createTileCell('EMPTY'));
    }
  }

  static fromGrid(grid: readonly string[]): TileMap {
    const rows = grid.length;
    if (rows === 0) {
      throw new Error('Grid must have at least one row');
    }
    const cols = grid[0].length;
    const cells: TileCell[] = [];
    for (let r = 0; r < rows; r++) {
      const line = grid[r];
      if (line.length !== cols) {
        throw new Error(`Grid row ${r} has length ${line.length}, expected ${cols}`);
      }
      for (let c = 0; c < cols; c++) {
        const ch = line[c];
        const type = TILE_CHAR_MAP[ch] ?? 'EMPTY';
        cells.push(createTileCell(type));
      }
    }
    return new TileMap(cols, rows, cells);
  }

  static fromLevel(level: LevelDefinition): TileMap {
    const map = TileMap.fromGrid(level.grid);
    if (map.cols !== level.cols || map.rows !== level.rows) {
      throw new Error(
        `Level ${level.id} grid dimensions (${map.cols}x${map.rows}) do not match declared (${level.cols}x${level.rows})`,
      );
    }
    // Ensure 2x2 BASE_EAGLE cells at baseGrid
    for (let dr = 0; dr < 2; dr++) {
      for (let dc = 0; dc < 2; dc++) {
        map.setCell(level.baseGrid.col + dc, level.baseGrid.row + dr, 'BASE_EAGLE');
      }
    }
    return map;
  }

  inBounds(col: number, row: number): boolean {
    return col >= 0 && col < this.cols && row >= 0 && row < this.rows;
  }

  getCell(col: number, row: number): TileCell | null {
    if (!this.inBounds(col, row)) {
      return null;
    }
    return this.cells[row * this.cols + col];
  }

  setCell(col: number, row: number, type: TileType): void {
    if (!this.inBounds(col, row)) {
      return;
    }
    this.cells[row * this.cols + col] = createTileCell(type);
  }

  setCellBurning(col: number, row: number, burning: boolean): void {
    const cell = this.getCell(col, row);
    if (!cell) {
      return;
    }
    cell.burning = burning;
  }

  scorchForestCell(col: number, row: number): boolean {
    const cell = this.getCell(col, row);
    if (!cell || cell.type !== 'FOREST') {
      return false;
    }
    this.cells[row * this.cols + col] = {
      ...createTileCell('SCORCHED_FOREST'),
      burning: false,
    };
    return true;
  }

  isTankInForest(tank: { x: number; y: number; width: number; height: number }): boolean {
    // Only dense FOREST provides concealment; SCORCHED_FOREST does NOT (GDD 3.3).
    return this.isRectTouchingType(tank.x, tank.y, tank.width, tank.height, 'FOREST');
  }

  isTankPassableCell(col: number, row: number, equipment: EquipmentType | null): boolean {
    const cell = this.getCell(col, row);
    if (!cell) {
      return false;
    }
    switch (cell.type) {
      case 'EMPTY':
      case 'FOREST':
      case 'SCORCHED_FOREST':
      case 'SNOW':
        return true;
      case 'RIVER':
        return equipment === 'AMPHIBIOUS';
      case 'BRICK':
      case 'REINFORCED_BRICK':
      case 'STEEL':
      case 'ENERGY_WALL':
      case 'BASE_EAGLE':
        return false;
    }
  }

  canTankOccupy(
    x: number,
    y: number,
    width: number,
    height: number,
    equipment: EquipmentType | null,
  ): boolean {
    const eps = 0.001;
    if (x < -eps || y < -eps || x + width > this.width + eps || y + height > this.height + eps) {
      return false;
    }
    const minCol = Math.floor((x + eps) / HALF_TILE_SIZE);
    const maxCol = Math.floor((x + width - eps) / HALF_TILE_SIZE);
    const minRow = Math.floor((y + eps) / HALF_TILE_SIZE);
    const maxRow = Math.floor((y + height - eps) / HALF_TILE_SIZE);

    for (let r = minRow; r <= maxRow; r++) {
      for (let c = minCol; c <= maxCol; c++) {
        if (!this.isTankPassableCell(c, r, equipment)) {
          return false;
        }
      }
    }
    return true;
  }

  isRectTouchingType(
    x: number,
    y: number,
    width: number,
    height: number,
    targetType: TileType,
    inset = 2,
  ): boolean {
    const left = x + inset;
    const right = x + width - inset;
    const top = y + inset;
    const bottom = y + height - inset;
    const minCol = Math.floor(left / HALF_TILE_SIZE);
    const maxCol = Math.floor(right / HALF_TILE_SIZE);
    const minRow = Math.floor(top / HALF_TILE_SIZE);
    const maxRow = Math.floor(bottom / HALF_TILE_SIZE);

    for (let r = minRow; r <= maxRow; r++) {
      for (let c = minCol; c <= maxCol; c++) {
        const cell = this.getCell(c, r);
        if (cell && cell.type === targetType) {
          return true;
        }
      }
    }
    return false;
  }

  doesCellBlockBullet(col: number, row: number): boolean {
    const cell = this.getCell(col, row);
    if (!cell) {
      return true;
    }
    switch (cell.type) {
      case 'EMPTY':
      case 'FOREST':
      case 'SCORCHED_FOREST':
      case 'RIVER':
      case 'SNOW':
        return false;
      case 'BRICK':
      case 'REINFORCED_BRICK':
        return (cell.subMask ?? SUB_ALL) !== 0;
      case 'STEEL':
      case 'ENERGY_WALL':
      case 'BASE_EAGLE':
        return true;
    }
  }

  /**
   * Pixel-accurate sub-quadrant overlap test for projectiles against partially chipped
   * BRICK / REINFORCED_BRICK walls so bullets fly cleanly through blasted-away 8x8 gaps
   * and strike the exact remaining fragment edge!
   */
  doesRectOverlapCellGeometry(
    col: number,
    row: number,
    left: number,
    top: number,
    right: number,
    bottom: number,
  ): boolean {
    const cell = this.getCell(col, row);
    if (!cell) {
      return true;
    }
    switch (cell.type) {
      case 'EMPTY':
      case 'FOREST':
      case 'SCORCHED_FOREST':
      case 'RIVER':
      case 'SNOW':
        return false;
      case 'STEEL':
      case 'ENERGY_WALL':
      case 'BASE_EAGLE':
        return true;
      case 'BRICK':
      case 'REINFORCED_BRICK': {
        const mask = cell.subMask ?? SUB_ALL;
        if (mask === 0) return false;
        if (mask === SUB_ALL) return true;
        const cellX = col * HALF_TILE_SIZE;
        const cellY = row * HALF_TILE_SIZE;
        const qSize = HALF_TILE_SIZE * 0.5;
        for (let q = 0; q < 4; q++) {
          if ((mask & (1 << q)) === 0) continue;
          const qx = cellX + (q & 1) * qSize;
          const qy = cellY + ((q >> 1) & 1) * qSize;
          if (right > qx && left < qx + qSize && bottom > qy && top < qy + qSize) {
            return true;
          }
        }
        return false;
      }
    }
  }

  applyProjectileHitToCell(
    col: number,
    row: number,
    projectileKind: ProjectileKind,
    damage: number,
    opts?: ProjectileCellHitOptions,
  ): TileHitResult {
    const cell = this.getCell(col, row);
    if (!cell) {
      return {
        outcome: 'BOUNCED',
        tileType: 'ENERGY_WALL',
        remainingHp: 0,
        col,
        row,
      };
    }

    const tileType = cell.type;
    switch (tileType) {
      case 'EMPTY':
      case 'FOREST':
      case 'SCORCHED_FOREST':
      case 'RIVER':
      case 'SNOW':
        return { outcome: 'PASS', tileType, remainingHp: 0, col, row };

      case 'BASE_EAGLE':
        return { outcome: 'BASE_HIT', tileType, remainingHp: 0, col, row };

      case 'ENERGY_WALL':
        // GDD 3.2: Energy wall is absolutely indestructible by all weapons.
        return { outcome: 'BOUNCED', tileType, remainingHp: 0, col, row };

      case 'STEEL':
        // GDD v1.3 Section 3.2 & 5.1 & 5.3:
        // Primary cannon, MACHINE_GUN, HE_SHELL, FLAME_SHELL, and MINE NEVER destroy steel.
        // ONLY AP_SHELL can destroy steel!
        if (projectileKind === 'AP_SHELL') {
          this.setCell(col, row, 'EMPTY');
          return { outcome: 'DESTROYED', tileType, remainingHp: 0, col, row };
        }
        return { outcome: 'BOUNCED', tileType, remainingHp: 0, col, row };

      case 'BRICK': {
        if (projectileKind === 'FLAME_SHELL') {
          return { outcome: 'BOUNCED', tileType, remainingHp: cell.hp, col, row };
        }
        // AP_SHELL punches cleanly through the entire 16x16 brick cell!
        if (projectileKind === 'AP_SHELL') {
          this.setCell(col, row, 'EMPTY');
          return { outcome: 'DESTROYED', tileType, remainingHp: 0, col, row };
        }

        const currentMask = cell.subMask ?? SUB_ALL;
        const { front, back } = getDirectionalSlices(opts?.direction);
        let nextMask = currentMask;

        if (projectileKind === 'MACHINE_GUN' || damage <= 0.5) {
          // Fine-grained nibble: MACHINE_GUN chips 1 single 8x8 sub-quadrant per hit!
          const bit = pickSingleSubQuadrant(
            currentMask,
            (currentMask & front) !== 0 ? front : back,
            col,
            row,
            opts?.hitX,
            opts?.hitY,
          );
          nextMask = currentMask & ~bit;
        } else if (
          !opts?.fullFrontSlice &&
          opts?.hitX !== undefined &&
          opts?.hitY !== undefined
        ) {
          // Fine-grained lateral sub-brick carving:
          // Check front strip first along the bullet's lateral lane; if that lane in `front`
          // was ALREADY cleared (e.g. BL gone, TL still ahead!), continue straight into `back`
          // along the SAME lateral lane instead of jumping sideways to an untouched side!
          const lateralHalf = opts.lateralHalf ?? 7.0;
          const isVertical =
            opts.direction === 'UP' ||
            opts.direction === 'DOWN' ||
            opts.direction === undefined;
          const cellOrigin = isVertical
            ? col * HALF_TILE_SIZE
            : row * HALF_TILE_SIZE;
          const hitCoord = isVertical ? opts.hitX : opts.hitY;
          const spanMin = hitCoord - lateralHalf;
          const spanMax = hitCoord + lateralHalf;
          const qSize = HALF_TILE_SIZE * 0.5;

          const collectOverlapped = (stripMask: number): number => {
            let bits = 0;
            for (let q = 0; q < 4; q++) {
              const bit = 1 << q;
              if ((currentMask & stripMask & bit) === 0) continue;
              const qIndex = isVertical ? (q & 1) : ((q >> 1) & 1);
              const qMin = cellOrigin + qIndex * qSize;
              const qMax = qMin + qSize;
              const overlap = Math.min(spanMax, qMax) - Math.max(spanMin, qMin);
              if (overlap >= 2.2) {
                bits |= bit;
              }
            }
            return bits;
          };

          let chipBits = collectOverlapped(front);
          if (chipBits === 0) {
            chipBits = collectOverlapped(back);
          }
          if (chipBits === 0) {
            chipBits = pickSingleSubQuadrant(
              currentMask,
              currentMask,
              col,
              row,
              opts.hitX,
              opts.hitY,
            );
          }
          nextMask = currentMask & ~chipBits;
        } else {
          // Centered tank shot across solid 2-cell seam (or unit test without hitX/hitY):
          // chips the impacted 16x8 / 8x16 front slice first, leaving back slice standing!
          if ((currentMask & front) !== 0) {
            nextMask = currentMask & ~front;
          } else {
            nextMask = currentMask & ~back;
          }
        }

        if (nextMask === 0) {
          this.setCell(col, row, 'EMPTY');
          return { outcome: 'DESTROYED', tileType, remainingHp: 0, col, row };
        }
        cell.subMask = nextMask;
        cell.hp = Math.max(0.25, popcount4(nextMask) * 0.25);
        return { outcome: 'DAMAGED', tileType, remainingHp: cell.hp, col, row };
      }

      case 'REINFORCED_BRICK': {
        if (projectileKind === 'FLAME_SHELL') {
          return { outcome: 'BOUNCED', tileType, remainingHp: cell.hp, col, row };
        }
        if (projectileKind === 'AP_SHELL' || projectileKind === 'HE_SHELL') {
          this.setCell(col, row, 'EMPTY');
          return { outcome: 'DESTROYED', tileType, remainingHp: 0, col, row };
        }

        cell.hp = Math.max(0, Math.round((cell.hp - damage) * 2) / 2);
        if (cell.hp <= 0) {
          this.setCell(col, row, 'EMPTY');
          return { outcome: 'DESTROYED', tileType, remainingHp: 0, col, row };
        }

        // Progressive visual & physical chipping on grey reinforced concrete as HP drops:
        // hp <= 2: chip 1 impacted front corner; hp <= 1: blast away entire front half-slice!
        const currentMask = cell.subMask ?? SUB_ALL;
        const { front } = getDirectionalSlices(opts?.direction);
        if (cell.hp <= 1.0) {
          const afterFront = currentMask & ~front;
          if (afterFront !== 0) {
            cell.subMask = afterFront;
          }
        } else if (cell.hp <= 2.0 && popcount4(currentMask) >= 4) {
          const bit = pickSingleSubQuadrant(
            currentMask,
            front,
            col,
            row,
            opts?.hitX,
            opts?.hitY,
          );
          if ((currentMask & ~bit) !== 0) {
            cell.subMask = currentMask & ~bit;
          }
        }
        return { outcome: 'DAMAGED', tileType, remainingHp: cell.hp, col, row };
      }
    }
  }

  /**
   * Chips ONLY the specified sub-quadrants (`chipMask`) off a BRICK / REINFORCED_BRICK cell
   * (used by HE_SHELL's compact blast rim so orthogonal edges get raggedly bitten instead of
   * vaporizing a massive 3x3 square!). Never breaks STEEL or ENERGY_WALL unless permitted.
   */
  applyExplosionChipToCell(
    col: number,
    row: number,
    chipMask: number,
    canBreakBrick: boolean,
    canBreakReinforced: boolean,
    canBreakSteel: boolean,
  ): TileHitResult {
    const cell = this.getCell(col, row);
    if (!cell) {
      return { outcome: 'PASS', tileType: 'EMPTY', remainingHp: 0, col, row };
    }

    const tileType = cell.type;
    switch (tileType) {
      case 'EMPTY':
      case 'FOREST':
      case 'SCORCHED_FOREST':
      case 'RIVER':
      case 'SNOW':
        return { outcome: 'PASS', tileType, remainingHp: 0, col, row };
      case 'BASE_EAGLE':
        return { outcome: 'BASE_HIT', tileType, remainingHp: 0, col, row };
      case 'ENERGY_WALL':
        return { outcome: 'BOUNCED', tileType, remainingHp: 0, col, row };
      case 'STEEL':
        if (canBreakSteel) {
          this.setCell(col, row, 'EMPTY');
          return { outcome: 'DESTROYED', tileType, remainingHp: 0, col, row };
        }
        return { outcome: 'BOUNCED', tileType, remainingHp: 0, col, row };
      case 'BRICK': {
        if (!canBreakBrick) {
          return { outcome: 'BOUNCED', tileType, remainingHp: cell.hp, col, row };
        }
        const currentMask = cell.subMask ?? SUB_ALL;
        const nextMask =
          (currentMask & chipMask) !== 0 ? currentMask & ~chipMask : 0;
        if (nextMask === 0) {
          this.setCell(col, row, 'EMPTY');
          return { outcome: 'DESTROYED', tileType, remainingHp: 0, col, row };
        }
        cell.subMask = nextMask;
        cell.hp = Math.max(0.25, popcount4(nextMask) * 0.25);
        return { outcome: 'DAMAGED', tileType, remainingHp: cell.hp, col, row };
      }
      case 'REINFORCED_BRICK': {
        if (!canBreakReinforced) {
          return { outcome: 'BOUNCED', tileType, remainingHp: cell.hp, col, row };
        }
        const currentMask = cell.subMask ?? SUB_ALL;
        const nextMask =
          (currentMask & chipMask) !== 0 ? currentMask & ~chipMask : 0;
        if (nextMask === 0 || cell.hp <= 1) {
          this.setCell(col, row, 'EMPTY');
          return { outcome: 'DESTROYED', tileType, remainingHp: 0, col, row };
        }
        cell.subMask = nextMask;
        cell.hp = Math.min(cell.hp - 1, 1);
        return { outcome: 'DAMAGED', tileType, remainingHp: cell.hp, col, row };
      }
    }
  }

  applyExplosionDamageToCell(
    col: number,
    row: number,
    canBreakBrick: boolean,
    canBreakReinforced: boolean,
    canBreakSteel: boolean,
  ): TileHitResult {
    const cell = this.getCell(col, row);
    if (!cell) {
      return { outcome: 'PASS', tileType: 'EMPTY', remainingHp: 0, col, row };
    }

    const tileType = cell.type;
    switch (tileType) {
      case 'EMPTY':
      case 'FOREST':
      case 'SCORCHED_FOREST':
      case 'RIVER':
      case 'SNOW':
        return { outcome: 'PASS', tileType, remainingHp: 0, col, row };

      case 'ENERGY_WALL':
        // GDD 3.2: Energy wall is absolutely indestructible by all weapons, mines, and explosions.
        return { outcome: 'BOUNCED', tileType, remainingHp: 0, col, row };

      case 'BASE_EAGLE':
        if (canBreakBrick || canBreakReinforced || canBreakSteel) {
          return { outcome: 'BASE_HIT', tileType, remainingHp: 0, col, row };
        }
        return { outcome: 'BOUNCED', tileType, remainingHp: 0, col, row };

      case 'BRICK':
        if (canBreakBrick) {
          this.setCell(col, row, 'EMPTY');
          return { outcome: 'DESTROYED', tileType, remainingHp: 0, col, row };
        }
        return { outcome: 'BOUNCED', tileType, remainingHp: cell.hp, col, row };

      case 'REINFORCED_BRICK':
        if (canBreakReinforced) {
          this.setCell(col, row, 'EMPTY');
          return { outcome: 'DESTROYED', tileType, remainingHp: 0, col, row };
        }
        return { outcome: 'BOUNCED', tileType, remainingHp: cell.hp, col, row };

      case 'STEEL':
        if (canBreakSteel) {
          this.setCell(col, row, 'EMPTY');
          return { outcome: 'DESTROYED', tileType, remainingHp: 0, col, row };
        }
        return { outcome: 'BOUNCED', tileType, remainingHp: 0, col, row };
    }
  }

  getBaseEnclosureCells(
    baseCol: number,
    baseRow: number,
  ): Array<{ col: number; row: number }> {
    const coords: Array<{ col: number; row: number }> = [
      { col: baseCol - 1, row: baseRow - 1 },
      { col: baseCol, row: baseRow - 1 },
      { col: baseCol + 1, row: baseRow - 1 },
      { col: baseCol + 2, row: baseRow - 1 },
      { col: baseCol - 1, row: baseRow },
      { col: baseCol - 1, row: baseRow + 1 },
      { col: baseCol + 2, row: baseRow },
      { col: baseCol + 2, row: baseRow + 1 },
    ];
    return coords.filter((p) => this.inBounds(p.col, p.row));
  }

  /** Second top-armor roof layer above the Eagle HQ: [R, S, S, R] at row = baseRow - 2. */
  getBaseTopCapCells(
    baseCol: number,
    baseRow: number,
  ): Array<{ col: number; row: number; defaultType: TileType }> {
    const coords: Array<{ col: number; row: number; defaultType: TileType }> = [
      { col: baseCol - 1, row: baseRow - 2, defaultType: 'REINFORCED_BRICK' },
      { col: baseCol, row: baseRow - 2, defaultType: 'STEEL' },
      { col: baseCol + 1, row: baseRow - 2, defaultType: 'STEEL' },
      { col: baseCol + 2, row: baseRow - 2, defaultType: 'REINFORCED_BRICK' },
    ];
    return coords.filter((p) => this.inBounds(p.col, p.row));
  }

  /** Repairs missing/damaged base enclosure back to 3HP REINFORCED_BRICK + reinforced top roof cap. */
  repairBaseEnclosure(baseCol: number, baseRow: number): void {
    for (const { col, row } of this.getBaseEnclosureCells(baseCol, baseRow)) {
      const cell = this.getCell(col, row);
      if (!cell) continue;
      if (
        cell.type !== 'STEEL' &&
        cell.type !== 'ENERGY_WALL' &&
        cell.type !== 'BASE_EAGLE'
      ) {
        this.setCell(col, row, 'REINFORCED_BRICK');
      }
    }
    for (const { col, row, defaultType } of this.getBaseTopCapCells(baseCol, baseRow)) {
      const cell = this.getCell(col, row);
      if (!cell) continue;
      if (cell.type !== 'ENERGY_WALL' && cell.type !== 'BASE_EAGLE' && cell.type !== 'STEEL') {
        this.setCell(col, row, defaultType);
      }
    }
  }

  /** Fortifies base enclosure + top roof cap to STEEL (SHOVEL / Golden Eagle Shield powerup). */
  fortifyBaseEnclosure(baseCol: number, baseRow: number): void {
    for (const { col, row } of this.getBaseEnclosureCells(baseCol, baseRow)) {
      const cell = this.getCell(col, row);
      if (!cell) continue;
      if (cell.type !== 'ENERGY_WALL' && cell.type !== 'BASE_EAGLE') {
        this.setCell(col, row, 'STEEL');
      }
    }
    for (const { col, row } of this.getBaseTopCapCells(baseCol, baseRow)) {
      const cell = this.getCell(col, row);
      if (!cell) continue;
      if (cell.type !== 'ENERGY_WALL' && cell.type !== 'BASE_EAGLE') {
        this.setCell(col, row, 'STEEL');
      }
    }
  }

  /** Reverts temporary SHOVEL STEEL enclosure back to 3HP REINFORCED_BRICK while preserving top-center steel roof plates. */
  unfortifyBaseEnclosure(baseCol: number, baseRow: number): void {
    for (const { col, row } of this.getBaseEnclosureCells(baseCol, baseRow)) {
      const cell = this.getCell(col, row);
      if (cell && cell.type === 'STEEL') {
        this.setCell(col, row, 'REINFORCED_BRICK');
      }
    }
    for (const { col, row, defaultType } of this.getBaseTopCapCells(baseCol, baseRow)) {
      const cell = this.getCell(col, row);
      if (cell && cell.type === 'STEEL' && defaultType !== 'STEEL') {
        this.setCell(col, row, defaultType);
      }
    }
  }

  cellCenterWorld(col: number, row: number): { x: number; y: number } {
    return {
      x: col * HALF_TILE_SIZE + HALF_TILE_SIZE / 2,
      y: row * HALF_TILE_SIZE + HALF_TILE_SIZE / 2,
    };
  }

  toSnapshot(): TileMapSnapshot {
    return {
      cols: this.cols,
      rows: this.rows,
      halfTileSize: this.halfTileSize,
      tileSize: this.tileSize,
      width: this.width,
      height: this.height,
      cells: this.cells.map((c) => ({ ...c })),
    };
  }
}
