import {
  BRICK_HP,
  HALF_TILE_SIZE,
  REINFORCED_BRICK_HP,
  TILE_SIZE,
} from '../config/constants.ts';
import { TILE_CHAR_MAP, type LevelDefinition } from '../config/levels.ts';
import type {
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

export function createTileCell(type: TileType): TileCell {
  if (type === 'BRICK') {
    return { type, hp: BRICK_HP, maxHp: BRICK_HP };
  }
  if (type === 'REINFORCED_BRICK') {
    return { type, hp: REINFORCED_BRICK_HP, maxHp: REINFORCED_BRICK_HP };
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
      case 'STEEL':
      case 'ENERGY_WALL':
      case 'BASE_EAGLE':
        return true;
    }
  }

  applyProjectileHitToCell(
    col: number,
    row: number,
    projectileKind: ProjectileKind,
    damage: number,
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
        cell.hp = Math.max(0, Math.round((cell.hp - damage) * 2) / 2);
        if (cell.hp <= 0) {
          this.setCell(col, row, 'EMPTY');
          return { outcome: 'DESTROYED', tileType, remainingHp: 0, col, row };
        }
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

  /** Repairs missing/damaged base enclosure cells back to BRICK (preserving STEEL if fortified). */
  repairBaseEnclosure(baseCol: number, baseRow: number): void {
    for (const { col, row } of this.getBaseEnclosureCells(baseCol, baseRow)) {
      const cell = this.getCell(col, row);
      if (!cell) continue;
      if (
        cell.type !== 'STEEL' &&
        cell.type !== 'ENERGY_WALL' &&
        cell.type !== 'BASE_EAGLE'
      ) {
        this.setCell(col, row, 'BRICK');
      }
    }
  }

  /** Fortifies base enclosure cells to STEEL (SHOVEL powerup). */
  fortifyBaseEnclosure(baseCol: number, baseRow: number): void {
    for (const { col, row } of this.getBaseEnclosureCells(baseCol, baseRow)) {
      const cell = this.getCell(col, row);
      if (!cell) continue;
      if (cell.type !== 'ENERGY_WALL' && cell.type !== 'BASE_EAGLE') {
        this.setCell(col, row, 'STEEL');
      }
    }
  }

  /** Reverts STEEL base enclosure cells back to BRICK when SHOVEL timer expires. */
  unfortifyBaseEnclosure(baseCol: number, baseRow: number): void {
    for (const { col, row } of this.getBaseEnclosureCells(baseCol, baseRow)) {
      const cell = this.getCell(col, row);
      if (cell && cell.type === 'STEEL') {
        this.setCell(col, row, 'BRICK');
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
