import {
  CELL_SIZE,
  HALF_WALL_HEIGHT,
  SUB_ALL_8,
  SUB_VOXEL_SIZE,
  WALL_HEIGHT,
  subVoxelIndex,
} from '../constants.ts';
import type { CellSnapshot3D, LevelDefinition3D, TileType3D } from '../types.ts';

export interface MutableCell3D {
  col: number;
  row: number;
  type: TileType3D;
  hp: number;
  maxHp: number;
  subMask: number;
  subHp: number[];
  burning: boolean;
  burnTimer: number;
  scorched: boolean;
}

export interface CircleCollisionResult3D {
  x: number;
  z: number;
  collided: boolean;
}

export interface RaycastHit3D {
  hit: true;
  kind: 'CELL' | 'GROUND';
  x: number;
  y: number;
  z: number;
  col: number;
  row: number;
  subIndex: number;
  tileType: TileType3D;
  dist: number;
}

export interface DamageVoxelResult3D {
  changed: boolean;
  destroyed: boolean;
  bounced: boolean;
  tileType: TileType3D;
  x: number;
  y: number;
  z: number;
}

interface Aabb2D {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

const CHAR_TO_TILE: Record<string, TileType3D> = {
  '.': 'EMPTY',
  B: 'BRICK',
  R: 'REINFORCED_BRICK',
  S: 'STEEL',
  E: 'ENERGY_WALL',
  W: 'RIVER',
  F: 'FOREST',
  I: 'SNOW',
  Q: 'BASE_EAGLE',
};

const FOREST_BURN_DURATION = 3.5;

function createCell(col: number, row: number, ch: string): MutableCell3D {
  const type: TileType3D = CHAR_TO_TILE[ch] ?? 'EMPTY';
  if (type === 'BRICK') {
    return {
      col,
      row,
      type,
      hp: 8,
      maxHp: 8,
      subMask: SUB_ALL_8,
      subHp: [1, 1, 1, 1, 1, 1, 1, 1],
      burning: false,
      burnTimer: 0,
      scorched: false,
    };
  }
  if (type === 'REINFORCED_BRICK') {
    return {
      col,
      row,
      type,
      hp: 24,
      maxHp: 24,
      subMask: SUB_ALL_8,
      subHp: [3, 3, 3, 3, 3, 3, 3, 3],
      burning: false,
      burnTimer: 0,
      scorched: false,
    };
  }
  if (type === 'STEEL' || type === 'ENERGY_WALL') {
    return {
      col,
      row,
      type,
      hp: 999,
      maxHp: 999,
      subMask: 0,
      subHp: [0, 0, 0, 0, 0, 0, 0, 0],
      burning: false,
      burnTimer: 0,
      scorched: false,
    };
  }
  if (type === 'BASE_EAGLE') {
    return {
      col,
      row,
      type,
      hp: 2,
      maxHp: 2,
      subMask: 0,
      subHp: [0, 0, 0, 0, 0, 0, 0, 0],
      burning: false,
      burnTimer: 0,
      scorched: false,
    };
  }
  return {
    col,
    row,
    type,
    hp: 0,
    maxHp: 0,
    subMask: 0,
    subHp: [0, 0, 0, 0, 0, 0, 0, 0],
    burning: false,
    burnTimer: 0,
    scorched: false,
  };
}

function toCellSnapshot(cell: MutableCell3D): CellSnapshot3D {
  return {
    col: cell.col,
    row: cell.row,
    type: cell.type,
    hp: cell.hp,
    maxHp: cell.maxHp,
    subMask: cell.subMask,
    subHp: cell.subHp.slice(),
    burning: cell.burning,
    scorched: cell.scorched,
  };
}

export class VoxelMap3D {
  readonly cols: number;
  readonly rows: number;
  readonly worldWidth: number;
  readonly worldDepth: number;

  mapRevision = 1;
  readonly dirtyKeys = new Set<string>();

  private readonly cells: MutableCell3D[];
  private readonly snapshotCache: CellSnapshot3D[];
  private cachedAllSnapshots: readonly CellSnapshot3D[] | null = null;
  private readonly burningIndices = new Set<number>();

  constructor(level: LevelDefinition3D) {
    this.cols = level.cols;
    this.rows = level.rows;
    this.worldWidth = level.cols * CELL_SIZE;
    this.worldDepth = level.rows * CELL_SIZE;
    this.cells = new Array<MutableCell3D>(this.cols * this.rows);
    this.snapshotCache = new Array<CellSnapshot3D>(this.cols * this.rows);

    for (let row = 0; row < this.rows; row++) {
      const line = level.grid[row] ?? '';
      for (let col = 0; col < this.cols; col++) {
        const idx = row * this.cols + col;
        const cell = createCell(col, row, line[col] ?? '.');
        this.cells[idx] = cell;
        this.snapshotCache[idx] = toCellSnapshot(cell);
      }
    }
  }

  inBounds(col: number, row: number): boolean {
    return col >= 0 && col < this.cols && row >= 0 && row < this.rows;
  }

  getCell(col: number, row: number): MutableCell3D | null {
    if (!this.inBounds(col, row)) {
      return null;
    }
    return this.cells[row * this.cols + col];
  }

  worldToCell(x: number, z: number): { col: number; row: number } {
    return {
      col: Math.floor(x / CELL_SIZE),
      row: Math.floor(z / CELL_SIZE),
    };
  }

  cellToWorldCenter(col: number, row: number): { x: number; z: number } {
    return {
      x: (col + 0.5) * CELL_SIZE,
      z: (row + 0.5) * CELL_SIZE,
    };
  }

  subVoxelCenter(col: number, row: number, subIndex: number): { x: number; y: number; z: number } {
    const layer = (subIndex >> 2) & 1;
    const dz = (subIndex >> 1) & 1;
    const dx = subIndex & 1;
    return {
      x: col * CELL_SIZE + (dx + 0.5) * SUB_VOXEL_SIZE,
      y: (layer + 0.5) * HALF_WALL_HEIGHT,
      z: row * CELL_SIZE + (dz + 0.5) * SUB_VOXEL_SIZE,
    };
  }

  markDirty(col: number, row: number): void {
    if (!this.inBounds(col, row)) {
      return;
    }
    const idx = row * this.cols + col;
    this.snapshotCache[idx] = toCellSnapshot(this.cells[idx]);
    this.cachedAllSnapshots = null;
    this.dirtyKeys.add(`${col},${row}`);
    this.mapRevision += 1;
  }

  consumeDirtyCells(): CellSnapshot3D[] {
    if (this.dirtyKeys.size === 0) {
      return [];
    }
    const out: CellSnapshot3D[] = [];
    for (const key of this.dirtyKeys) {
      const comma = key.indexOf(',');
      const col = Number(key.slice(0, comma));
      const row = Number(key.slice(comma + 1));
      if (this.inBounds(col, row)) {
        out.push(this.snapshotCache[row * this.cols + col]);
      }
    }
    this.dirtyKeys.clear();
    return out;
  }

  toAllCellSnapshots(): readonly CellSnapshot3D[] {
    if (!this.cachedAllSnapshots) {
      this.cachedAllSnapshots = this.snapshotCache.slice();
    }
    return this.cachedAllSnapshots;
  }

  isPointInForest(x: number, z: number): boolean {
    const { col, row } = this.worldToCell(x, z);
    const cell = this.getCell(col, row);
    return cell !== null && cell.type === 'FOREST' && !cell.scorched;
  }

  isPointOnSnow(x: number, z: number): boolean {
    const { col, row } = this.worldToCell(x, z);
    const cell = this.getCell(col, row);
    return cell !== null && cell.type === 'SNOW';
  }

  isPointInBurningForest(x: number, z: number): boolean {
    const { col, row } = this.worldToCell(x, z);
    const cell = this.getCell(col, row);
    return cell !== null && cell.type === 'FOREST' && cell.burning;
  }

  igniteForest(col: number, row: number): boolean {
    const cell = this.getCell(col, row);
    if (!cell || cell.type !== 'FOREST' || cell.scorched || cell.burning) {
      return false;
    }
    cell.burning = true;
    cell.burnTimer = FOREST_BURN_DURATION;
    this.burningIndices.add(row * this.cols + col);
    this.markDirty(col, row);
    return true;
  }

  updateBurningForests(dt: number): void {
    if (this.burningIndices.size === 0) {
      return;
    }
    for (const idx of Array.from(this.burningIndices)) {
      const cell = this.cells[idx];
      if (!cell.burning) {
        this.burningIndices.delete(idx);
        continue;
      }
      cell.burnTimer -= dt;
      if (cell.burnTimer <= 0) {
        cell.burning = false;
        cell.burnTimer = 0;
        cell.scorched = true;
        this.burningIndices.delete(idx);
        this.markDirty(cell.col, cell.row);
      }
    }
  }

  getBurningForestCells(): MutableCell3D[] {
    const out: MutableCell3D[] = [];
    for (const idx of this.burningIndices) {
      const cell = this.cells[idx];
      if (cell.burning) {
        out.push(cell);
      }
    }
    return out;
  }

  extinguishAllBurningForests(): number {
    if (this.burningIndices.size === 0) {
      return 0;
    }
    let cleared = 0;
    for (const idx of Array.from(this.burningIndices)) {
      const cell = this.cells[idx];
      if (cell.burning) {
        cell.burning = false;
        cell.burnTimer = 0;
        this.markDirty(cell.col, cell.row);
        cleared += 1;
      }
    }
    this.burningIndices.clear();
    return cleared;
  }

  /**
   * SHOVEL powerup: fortifies the 8-cell inner HQ enclosure (`dc=-1..2, dr=-1` and sides `dc=-1/+2, dr=0..1`)
   * into indestructible STEEL while active, or restores them to full 3HP REINFORCED_BRICK on expiry.
   */
  fortifyBaseRing(baseCol: number, baseRow: number, fortify: boolean): void {
    const ringOffsets: ReadonlyArray<readonly [number, number]> = [
      [-1, -1],
      [0, -1],
      [1, -1],
      [2, -1],
      [-1, 0],
      [2, 0],
      [-1, 1],
      [2, 1],
    ];

    for (let i = 0; i < ringOffsets.length; i++) {
      const col = baseCol + ringOffsets[i][0];
      const row = baseRow + ringOffsets[i][1];
      const cell = this.getCell(col, row);
      if (!cell || cell.type === 'BASE_EAGLE') {
        continue;
      }
      if (cell.burning) {
        this.burningIndices.delete(row * this.cols + col);
      }
      cell.burning = false;
      cell.burnTimer = 0;
      cell.scorched = false;

      if (fortify) {
        cell.type = 'STEEL';
        cell.hp = 999;
        cell.maxHp = 999;
        cell.subMask = 0;
        cell.subHp = [0, 0, 0, 0, 0, 0, 0, 0];
      } else {
        cell.type = 'REINFORCED_BRICK';
        cell.hp = 24;
        cell.maxHp = 24;
        cell.subMask = SUB_ALL_8;
        cell.subHp = [3, 3, 3, 3, 3, 3, 3, 3];
      }
      this.markDirty(col, row);
    }
  }

  findSafePoint(
    rng: () => number,
    radius: number,
    amphibious: boolean,
    avoidPoints?: readonly { x: number; z: number; minDist?: number }[],
    range?: { originX: number; originZ: number; minDist: number; maxDist: number },
  ): { x: number; z: number } | null {
    const defaultMinAvoid = Math.max(radius * 2.4, 2.2);

    const isClearOfAvoid = (x: number, z: number): boolean => {
      if (!avoidPoints || avoidPoints.length === 0) {
        return true;
      }
      for (let i = 0; i < avoidPoints.length; i++) {
        const pt = avoidPoints[i];
        const minD = pt.minDist ?? defaultMinAvoid;
        const dx = x - pt.x;
        const dz = z - pt.z;
        if (dx * dx + dz * dz < minD * minD) {
          return false;
        }
      }
      return true;
    };

    const isValid = (x: number, z: number, checkAvoid: boolean): boolean => {
      if (range) {
        const d = Math.hypot(x - range.originX, z - range.originZ);
        if (d < range.minDist || d > range.maxDist) {
          return false;
        }
      }
      if (!this.canCircleOccupy(x, z, radius, amphibious)) {
        return false;
      }
      if (checkAvoid && !isClearOfAvoid(x, z)) {
        return false;
      }
      return true;
    };

    // 1. Fast randomized sampling
    const maxAttempts = 100;
    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      let x: number;
      let z: number;
      if (range) {
        const angle = rng() * Math.PI * 2;
        const dist = range.minDist + rng() * Math.max(0, range.maxDist - range.minDist);
        x = range.originX + Math.cos(angle) * dist;
        z = range.originZ + Math.sin(angle) * dist;
      } else {
        const col = Math.floor(rng() * this.cols);
        const row = Math.floor(rng() * this.rows);
        x = (col + 0.5) * CELL_SIZE;
        z = (row + 0.5) * CELL_SIZE;
      }
      if (isValid(x, z, true)) {
        return { x, z };
      }
    }

    // 2. Deterministic fallback grid scan (with randomized starting offset)
    const total = this.cols * this.rows;
    const startIdx = Math.floor(rng() * total);
    for (let pass = 0; pass < 2; pass++) {
      const checkAvoid = pass === 0;
      for (let step = 0; step < total; step++) {
        const idx = (startIdx + step) % total;
        const row = Math.floor(idx / this.cols);
        const col = idx - row * this.cols;
        const x = (col + 0.5) * CELL_SIZE;
        const z = (row + 0.5) * CELL_SIZE;
        if (isValid(x, z, checkAvoid)) {
          return { x, z };
        }
      }
    }

    return null;
  }

  private collectBlockingBoxes(
    cx: number,
    cz: number,
    radius: number,
    amphibious: boolean,
    out: Aabb2D[],
  ): void {
    const minCol = Math.max(0, Math.floor((cx - radius) / CELL_SIZE));
    const maxCol = Math.min(this.cols - 1, Math.floor((cx + radius) / CELL_SIZE));
    const minRow = Math.max(0, Math.floor((cz - radius) / CELL_SIZE));
    const maxRow = Math.min(this.rows - 1, Math.floor((cz + radius) / CELL_SIZE));

    for (let row = minRow; row <= maxRow; row++) {
      const cellZ0 = row * CELL_SIZE;
      const cellZ1 = cellZ0 + CELL_SIZE;
      for (let col = minCol; col <= maxCol; col++) {
        const cell = this.cells[row * this.cols + col];
        if (cell.type === 'EMPTY' || cell.type === 'FOREST' || cell.type === 'SNOW') {
          continue;
        }
        if (cell.type === 'RIVER' && amphibious) {
          continue;
        }
        const cellX0 = col * CELL_SIZE;
        const cellX1 = cellX0 + CELL_SIZE;

        if (cell.type === 'BRICK' || cell.type === 'REINFORCED_BRICK') {
          const mask = cell.subMask;
          if (mask === 0) {
            continue;
          }
          // Check each of the 4 horizontal 0.75m x 0.75m sub-columns.
          // A sub-column blocks tanks if EITHER lower bit i OR upper bit i+4 is set.
          for (let dz = 0 as 0 | 1; dz <= 1; dz = (dz + 1) as 0 | 1) {
            for (let dx = 0 as 0 | 1; dx <= 1; dx = (dx + 1) as 0 | 1) {
              const lowerBit = 1 << subVoxelIndex(dx, dz, 0);
              const upperBit = 1 << subVoxelIndex(dx, dz, 1);
              if ((mask & (lowerBit | upperBit)) !== 0) {
                const bx0 = cellX0 + dx * SUB_VOXEL_SIZE;
                const bz0 = cellZ0 + dz * SUB_VOXEL_SIZE;
                out.push({
                  minX: bx0,
                  maxX: bx0 + SUB_VOXEL_SIZE,
                  minZ: bz0,
                  maxZ: bz0 + SUB_VOXEL_SIZE,
                });
              }
            }
          }
        } else {
          // STEEL, ENERGY_WALL, RIVER (non-amphibious), BASE_EAGLE
          out.push({
            minX: cellX0,
            maxX: cellX1,
            minZ: cellZ0,
            maxZ: cellZ1,
          });
        }
      }
    }
  }

  resolveCircleCollision(
    x: number,
    z: number,
    radius: number,
    amphibious: boolean,
  ): CircleCollisionResult3D {
    let cx = x;
    let cz = z;
    let collided = false;
    const boxes: Aabb2D[] = [];
    const rSq = radius * radius;

    for (let iter = 0; iter < 3; iter++) {
      boxes.length = 0;
      this.collectBlockingBoxes(cx, cz, radius, amphibious, boxes);

      // Sort by closest distance squared so flat wall faces resolve before corner seams.
      if (boxes.length > 1) {
        boxes.sort((a, b) => {
          const ax = Math.max(a.minX, Math.min(cx, a.maxX));
          const az = Math.max(a.minZ, Math.min(cz, a.maxZ));
          const bx = Math.max(b.minX, Math.min(cx, b.maxX));
          const bz = Math.max(b.minZ, Math.min(cz, b.maxZ));
          const da = (cx - ax) * (cx - ax) + (cz - az) * (cz - az);
          const db = (cx - bx) * (cx - bx) + (cz - bz) * (cz - bz);
          return da - db;
        });
      }

      for (let i = 0; i < boxes.length; i++) {
        const box = boxes[i];
        const closestX = Math.max(box.minX, Math.min(cx, box.maxX));
        const closestZ = Math.max(box.minZ, Math.min(cz, box.maxZ));
        const dx = cx - closestX;
        const dz = cz - closestZ;
        const distSq = dx * dx + dz * dz;

        if (distSq >= rSq) {
          continue;
        }

        collided = true;
        if (distSq > 1e-10) {
          const dist = Math.sqrt(distSq);
          const push = radius - dist;
          cx += (dx / dist) * push;
          cz += (dz / dist) * push;
        } else {
          // Circle center is inside the AABB: push out along nearest edge.
          const penLeft = cx - box.minX;
          const penRight = box.maxX - cx;
          const penTop = cz - box.minZ;
          const penBottom = box.maxZ - cz;
          const minPen = Math.min(penLeft, penRight, penTop, penBottom);
          if (minPen === penLeft) {
            cx = box.minX - radius;
          } else if (minPen === penRight) {
            cx = box.maxX + radius;
          } else if (minPen === penTop) {
            cz = box.minZ - radius;
          } else {
            cz = box.maxZ + radius;
          }
        }
      }

      // Clamp to arena bounds
      const clampedX = Math.max(radius, Math.min(this.worldWidth - radius, cx));
      const clampedZ = Math.max(radius, Math.min(this.worldDepth - radius, cz));
      if (clampedX !== cx || clampedZ !== cz) {
        cx = clampedX;
        cz = clampedZ;
        collided = true;
      }
    }

    return { x: cx, z: cz, collided };
  }

  canCircleOccupy(x: number, z: number, radius: number, amphibious: boolean): boolean {
    if (
      x < radius - 1e-4 ||
      x > this.worldWidth - radius + 1e-4 ||
      z < radius - 1e-4 ||
      z > this.worldDepth - radius + 1e-4
    ) {
      return false;
    }
    const boxes: Aabb2D[] = [];
    this.collectBlockingBoxes(x, z, radius, amphibious, boxes);
    const epsR = Math.max(0, radius - 1e-4);
    const epsRSq = epsR * epsR;
    for (let i = 0; i < boxes.length; i++) {
      const box = boxes[i];
      const closestX = Math.max(box.minX, Math.min(x, box.maxX));
      const closestZ = Math.max(box.minZ, Math.min(z, box.maxZ));
      const dx = x - closestX;
      const dz = z - closestZ;
      if (dx * dx + dz * dz < epsRSq) {
        return false;
      }
    }
    return true;
  }

  raycastSegment(
    x0: number,
    y0: number,
    z0: number,
    x1: number,
    y1: number,
    z1: number,
    ignoreWater = true,
  ): RaycastHit3D | null {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const dz = z1 - z0;
    const totalDist = Math.hypot(dx, dy, dz);
    const steps = Math.max(1, Math.ceil(totalDist / 0.12));

    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      const px = x0 + dx * t;
      const py = y0 + dy * t;
      const pz = z0 + dz * t;
      const dist = totalDist * t;

      if (py <= 0.02) {
        return {
          hit: true,
          kind: 'GROUND',
          x: px,
          y: Math.max(0, py),
          z: pz,
          col: Math.floor(px / CELL_SIZE),
          row: Math.floor(pz / CELL_SIZE),
          subIndex: -1,
          tileType: 'EMPTY',
          dist,
        };
      }

      if (py > WALL_HEIGHT) {
        continue;
      }

      const col = Math.floor(px / CELL_SIZE);
      const row = Math.floor(pz / CELL_SIZE);
      if (!this.inBounds(col, row)) {
        continue;
      }

      const cell = this.cells[row * this.cols + col];
      if (cell.type === 'BRICK' || cell.type === 'REINFORCED_BRICK') {
        if (cell.subMask === 0) {
          continue;
        }
        const localX = px - col * CELL_SIZE;
        const localZ = pz - row * CELL_SIZE;
        const sdx: 0 | 1 = localX < SUB_VOXEL_SIZE ? 0 : 1;
        const sdz: 0 | 1 = localZ < SUB_VOXEL_SIZE ? 0 : 1;
        const layer: 0 | 1 = py < HALF_WALL_HEIGHT ? 0 : 1;
        const subIndex = subVoxelIndex(sdx, sdz, layer);
        if ((cell.subMask & (1 << subIndex)) !== 0) {
          return {
            hit: true,
            kind: 'CELL',
            x: px,
            y: py,
            z: pz,
            col,
            row,
            subIndex,
            tileType: cell.type,
            dist,
          };
        }
      } else if (cell.type === 'STEEL' || cell.type === 'ENERGY_WALL') {
        return {
          hit: true,
          kind: 'CELL',
          x: px,
          y: py,
          z: pz,
          col,
          row,
          subIndex: -1,
          tileType: cell.type,
          dist,
        };
      } else if (cell.type === 'BASE_EAGLE') {
        if (py <= 2.0) {
          return {
            hit: true,
            kind: 'CELL',
            x: px,
            y: py,
            z: pz,
            col,
            row,
            subIndex: -1,
            tileType: cell.type,
            dist,
          };
        }
      } else if (cell.type === 'RIVER' && !ignoreWater && py <= 0.15) {
        return {
          hit: true,
          kind: 'CELL',
          x: px,
          y: py,
          z: pz,
          col,
          row,
          subIndex: -1,
          tileType: cell.type,
          dist,
        };
      }
    }

    return null;
  }

  damageSubVoxel(
    col: number,
    row: number,
    subIndex: number,
    dmg: number,
    canBreakSteel: boolean,
  ): DamageVoxelResult3D {
    const cell = this.getCell(col, row);
    if (!cell) {
      return {
        changed: false,
        destroyed: false,
        bounced: false,
        tileType: 'EMPTY',
        x: (col + 0.5) * CELL_SIZE,
        y: HALF_WALL_HEIGHT,
        z: (row + 0.5) * CELL_SIZE,
      };
    }

    if (cell.type === 'BRICK' || cell.type === 'REINFORCED_BRICK') {
      if (subIndex < 0 || subIndex > 7 || (cell.subMask & (1 << subIndex)) === 0) {
        return {
          changed: false,
          destroyed: false,
          bounced: false,
          tileType: cell.type,
          x: (col + 0.5) * CELL_SIZE,
          y: HALF_WALL_HEIGHT,
          z: (row + 0.5) * CELL_SIZE,
        };
      }

      const prevType = cell.type;
      const center = this.subVoxelCenter(col, row, subIndex);
      cell.subHp[subIndex] = Math.max(0, cell.subHp[subIndex] - dmg);
      let destroyed = false;
      if (cell.subHp[subIndex] <= 0) {
        cell.subMask &= ~(1 << subIndex);
        destroyed = true;
      }

      let totalHp = 0;
      for (let i = 0; i < 8; i++) {
        totalHp += cell.subHp[i];
      }
      cell.hp = totalHp;

      if (cell.subMask === 0) {
        cell.type = 'EMPTY';
        cell.hp = 0;
        cell.maxHp = 0;
      }

      this.markDirty(col, row);
      return {
        changed: true,
        destroyed,
        bounced: false,
        tileType: prevType,
        x: center.x,
        y: center.y,
        z: center.z,
      };
    }

    const center = this.cellToWorldCenter(col, row);
    if (cell.type === 'STEEL') {
      if (canBreakSteel) {
        cell.type = 'EMPTY';
        cell.hp = 0;
        cell.maxHp = 0;
        cell.subMask = 0;
        this.markDirty(col, row);
        return {
          changed: true,
          destroyed: true,
          bounced: false,
          tileType: 'STEEL',
          x: center.x,
          y: HALF_WALL_HEIGHT,
          z: center.z,
        };
      }
      return {
        changed: false,
        destroyed: false,
        bounced: true,
        tileType: 'STEEL',
        x: center.x,
        y: HALF_WALL_HEIGHT,
        z: center.z,
      };
    }

    if (cell.type === 'ENERGY_WALL') {
      return {
        changed: false,
        destroyed: false,
        bounced: true,
        tileType: 'ENERGY_WALL',
        x: center.x,
        y: HALF_WALL_HEIGHT,
        z: center.z,
      };
    }

    return {
      changed: false,
      destroyed: false,
      bounced: false,
      tileType: cell.type,
      x: center.x,
      y: HALF_WALL_HEIGHT,
      z: center.z,
    };
  }

  raycastCamera(
    ox: number,
    oy: number,
    oz: number,
    dx: number,
    dy: number,
    dz: number,
    maxDist: number,
  ): number {
    const minDist = Math.min(1.2, maxDist);
    const len = Math.hypot(dx, dy, dz);
    if (len < 1e-6 || maxDist <= minDist) {
      return Math.max(minDist, maxDist);
    }
    const ux = dx / len;
    const uy = dy / len;
    const uz = dz / len;
    const wallMargin = 0.35;
    const step = 0.14;

    for (let d = 0.2; d <= maxDist; d += step) {
      const px = ox + ux * d;
      const py = oy + uy * d;
      const pz = oz + uz * d;

      if (
        px <= wallMargin ||
        px >= this.worldWidth - wallMargin ||
        pz <= wallMargin ||
        pz >= this.worldDepth - wallMargin ||
        py <= wallMargin
      ) {
        return Math.max(minDist, Math.min(maxDist, d - wallMargin));
      }

      if (py <= WALL_HEIGHT) {
        const col = Math.floor(px / CELL_SIZE);
        const row = Math.floor(pz / CELL_SIZE);
        const cell = this.getCell(col, row);
        if (cell) {
          if (cell.type === 'STEEL' || cell.type === 'ENERGY_WALL') {
            return Math.max(minDist, Math.min(maxDist, d - wallMargin));
          }
          if ((cell.type === 'BRICK' || cell.type === 'REINFORCED_BRICK') && cell.subMask !== 0) {
            const localX = px - col * CELL_SIZE;
            const localZ = pz - row * CELL_SIZE;
            const sdx: 0 | 1 = localX < SUB_VOXEL_SIZE ? 0 : 1;
            const sdz: 0 | 1 = localZ < SUB_VOXEL_SIZE ? 0 : 1;
            const layer: 0 | 1 = py < HALF_WALL_HEIGHT ? 0 : 1;
            const subIndex = subVoxelIndex(sdx, sdz, layer);
            if ((cell.subMask & (1 << subIndex)) !== 0) {
              return Math.max(minDist, Math.min(maxDist, d - wallMargin));
            }
          }
        }
      }
    }

    return Math.max(minDist, maxDist);
  }
}
