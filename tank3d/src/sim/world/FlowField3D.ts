import { CELL_SIZE } from '../constants.ts';
import type { VoxelMap3D } from './VoxelMap3D.ts';

const INF = 0x3fffffff;
const COST_OPEN = 1;
const COST_BRICK = 40;
const COST_REINFORCED_BRICK = 65;

const CARDINAL_DIRS: ReadonlyArray<readonly [number, number]> = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
];

const EIGHT_DIRS: ReadonlyArray<readonly [number, number]> = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
  [1, -1],
  [1, 1],
  [-1, 1],
  [-1, -1],
];

interface CachedField {
  dist: Int32Array;
  goalCol: number;
  goalRow: number;
  amphibious: boolean;
}

/**
 * Lightweight 64x42 Dijkstra/BFS distance-field pathfinder cached by `map.mapRevision`.
 * - Avoids STEEL, ENERGY_WALL, RIVER (unless amphibious), and non-goal BASE_EAGLE.
 * - Assigns high traversal cost to intact BRICK / REINFORCED_BRICK so enemies prefer open
 *   maze corridors around water & steel, yet still approach sealed walls and immediately
 *   reroute through newly blasted brick gaps once `mapRevision` increments.
 */
export class FlowField3D {
  private readonly map: VoxelMap3D;
  private defaultGoalCol: number;
  private defaultGoalRow: number;

  private cachedRevision = -1;
  private readonly cache = new Map<string, CachedField>();
  private readonly maxCacheEntries = 16;

  // Reusable binary min-heap buffers (zero GC allocation per rebuild)
  private readonly heapNodes: Int32Array;
  private readonly heapKeys: Int32Array;
  private heapSize = 0;

  constructor(map: VoxelMap3D, goalCol = 0, goalRow = 0) {
    this.map = map;
    this.defaultGoalCol = Math.max(0, Math.min(map.cols - 1, goalCol));
    this.defaultGoalRow = Math.max(0, Math.min(map.rows - 1, goalRow));

    const cap = Math.max(16, map.cols * map.rows * 4);
    this.heapNodes = new Int32Array(cap);
    this.heapKeys = new Int32Array(cap);
  }

  setGoal(goalCol: number, goalRow: number): void {
    this.defaultGoalCol = Math.max(0, Math.min(this.map.cols - 1, goalCol));
    this.defaultGoalRow = Math.max(0, Math.min(this.map.rows - 1, goalRow));
  }

  getCachedRevision(): number {
    return this.cachedRevision;
  }

  private heapPush(node: number, key: number): void {
    let i = this.heapSize++;
    const nodes = this.heapNodes;
    const keys = this.heapKeys;
    nodes[i] = node;
    keys[i] = key;
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (keys[parent] <= keys[i]) break;
      const tmpN = nodes[parent];
      const tmpK = keys[parent];
      nodes[parent] = nodes[i];
      keys[parent] = keys[i];
      nodes[i] = tmpN;
      keys[i] = tmpK;
      i = parent;
    }
  }

  private heapPop(): { node: number; key: number } {
    const nodes = this.heapNodes;
    const keys = this.heapKeys;
    const topNode = nodes[0];
    const topKey = keys[0];
    const last = --this.heapSize;
    if (last > 0) {
      nodes[0] = nodes[last];
      keys[0] = keys[last];
      let i = 0;
      while (true) {
        const left = (i << 1) + 1;
        const right = left + 1;
        let smallest = i;
        if (left < last && keys[left] < keys[smallest]) {
          smallest = left;
        }
        if (right < last && keys[right] < keys[smallest]) {
          smallest = right;
        }
        if (smallest === i) break;
        const tmpN = nodes[i];
        const tmpK = keys[i];
        nodes[i] = nodes[smallest];
        keys[i] = keys[smallest];
        nodes[smallest] = tmpN;
        keys[smallest] = tmpK;
        i = smallest;
      }
    }
    return { node: topNode, key: topKey };
  }

  private getCellCost(col: number, row: number, amphibious: boolean): number {
    const cell = this.map.getCell(col, row);
    if (!cell) return INF;
    switch (cell.type) {
      case 'EMPTY':
      case 'FOREST':
      case 'SNOW':
        return COST_OPEN;
      case 'RIVER':
        return amphibious ? COST_OPEN : INF;
      case 'BRICK':
        return cell.subMask === 0 ? COST_OPEN : COST_BRICK;
      case 'REINFORCED_BRICK':
        return cell.subMask === 0 ? COST_OPEN : COST_REINFORCED_BRICK;
      case 'STEEL':
      case 'ENERGY_WALL':
      case 'BASE_EAGLE':
      default:
        return INF;
    }
  }

  private getOrBuildField(
    goalCol: number,
    goalRow: number,
    amphibious: boolean,
  ): CachedField {
    const rev = this.map.mapRevision;
    if (rev !== this.cachedRevision) {
      this.cache.clear();
      this.cachedRevision = rev;
    }

    const gCol = Math.max(0, Math.min(this.map.cols - 1, goalCol));
    const gRow = Math.max(0, Math.min(this.map.rows - 1, goalRow));
    const key = `${gCol},${gRow},${amphibious ? 1 : 0}`;
    const existing = this.cache.get(key);
    if (existing) {
      return existing;
    }

    const cols = this.map.cols;
    const rows = this.map.rows;
    const dist = new Int32Array(cols * rows);
    dist.fill(INF);
    this.heapSize = 0;

    // Seed goal cell (and contiguous 2x2 BASE_EAGLE footprint if goal is on Base Eagle)
    const goalCell = this.map.getCell(gCol, gRow);
    if (goalCell && goalCell.type === 'BASE_EAGLE') {
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          const nc = gCol + dc;
          const nr = gRow + dr;
          const c = this.map.getCell(nc, nr);
          if (c && c.type === 'BASE_EAGLE') {
            const idx = nr * cols + nc;
            if (dist[idx] !== 0) {
              dist[idx] = 0;
              this.heapPush(idx, 0);
            }
          }
        }
      }
    } else {
      const startIdx = gRow * cols + gCol;
      dist[startIdx] = 0;
      this.heapPush(startIdx, 0);
    }

    // Dijkstra outward from goal so dist[u] = minimum cost to enter cells leading to goal.
    while (this.heapSize > 0) {
      const { node: u, key: d } = this.heapPop();
      if (d > dist[u]) continue;

      const uRow = Math.floor(u / cols);
      const uCol = u - uRow * cols;

      for (let i = 0; i < 4; i++) {
        const nCol = uCol + CARDINAL_DIRS[i][0];
        const nRow = uRow + CARDINAL_DIRS[i][1];
        if (nCol < 0 || nCol >= cols || nRow < 0 || nRow >= rows) continue;

        const stepCost = this.getCellCost(nCol, nRow, amphibious);
        if (stepCost >= INF) continue;

        const v = nRow * cols + nCol;
        const nd = d + stepCost;
        if (nd < dist[v]) {
          dist[v] = nd;
          this.heapPush(v, nd);
        }
      }
    }

    if (this.cache.size >= this.maxCacheEntries) {
      const oldest = this.cache.keys().next().value;
      if (oldest !== undefined) {
        this.cache.delete(oldest);
      }
    }

    const built: CachedField = { dist, goalCol: gCol, goalRow: gRow, amphibious };
    this.cache.set(key, built);
    return built;
  }

  getDistance(
    col: number,
    row: number,
    amphibious: boolean,
    goalCol = this.defaultGoalCol,
    goalRow = this.defaultGoalRow,
  ): number {
    if (!this.map.inBounds(col, row)) {
      return INF;
    }
    const field = this.getOrBuildField(goalCol, goalRow, amphibious);
    return field.dist[row * this.map.cols + col];
  }

  /**
   * Samples a smooth unit heading vector `{ dx, dz }` steering from `(x, z)` toward the goal
   * around maze corridors, water, and steel obstacles without clipping corners.
   */
  sampleDirection(
    x: number,
    z: number,
    amphibious: boolean,
    goalCol = this.defaultGoalCol,
    goalRow = this.defaultGoalRow,
  ): { dx: number; dz: number } | null {
    const cols = this.map.cols;
    const rows = this.map.rows;
    const { col, row } = this.map.worldToCell(x, z);
    const c = Math.max(0, Math.min(cols - 1, col));
    const r = Math.max(0, Math.min(rows - 1, row));

    const field = this.getOrBuildField(goalCol, goalRow, amphibious);
    const dist = field.dist;
    const curIdx = r * cols + c;
    const curDist = dist[curIdx];

    if (curDist === 0) {
      const target = this.map.cellToWorldCenter(field.goalCol, field.goalRow);
      const dx = target.x - x;
      const dz = target.z - z;
      const len = Math.hypot(dx, dz);
      if (len < 1e-4) return null;
      return { dx: dx / len, dz: dz / len };
    }

    let bestCol = -1;
    let bestRow = -1;
    let bestScore = Number.POSITIVE_INFINITY;

    for (let i = 0; i < EIGHT_DIRS.length; i++) {
      const dc = EIGHT_DIRS[i][0];
      const dr = EIGHT_DIRS[i][1];
      const nc = c + dc;
      const nr = r + dr;
      if (nc < 0 || nc >= cols || nr < 0 || nr >= rows) continue;

      const nDist = dist[nr * cols + nc];
      if (nDist >= INF) continue;

      const isDiag = dc !== 0 && dr !== 0;
      if (isDiag) {
        // Prevent corner clipping: diagonal transition requires both orthogonal cells open.
        if (
          this.getCellCost(c + dc, r, amphibious) !== COST_OPEN ||
          this.getCellCost(c, r + dr, amphibious) !== COST_OPEN
        ) {
          continue;
        }
      }

      const score = nDist + (isDiag ? 0.42 : 0);
      if (score < bestScore) {
        bestScore = score;
        bestCol = nc;
        bestRow = nr;
      }
    }

    if (bestCol < 0 || bestRow < 0) {
      return null;
    }

    // Steer toward center of best neighbor; if already close to it, look one step ahead for smooth corners.
    let targetX = (bestCol + 0.5) * CELL_SIZE;
    let targetZ = (bestRow + 0.5) * CELL_SIZE;

    const toBestDist = Math.hypot(targetX - x, targetZ - z);
    if (toBestDist < CELL_SIZE * 0.65 && dist[bestRow * cols + bestCol] > 0) {
      let nextCol = -1;
      let nextRow = -1;
      let nextScore = dist[bestRow * cols + bestCol];
      for (let i = 0; i < 4; i++) {
        const nc = bestCol + CARDINAL_DIRS[i][0];
        const nr = bestRow + CARDINAL_DIRS[i][1];
        if (nc < 0 || nc >= cols || nr < 0 || nr >= rows) continue;
        const nd = dist[nr * cols + nc];
        if (nd < nextScore) {
          nextScore = nd;
          nextCol = nc;
          nextRow = nr;
        }
      }
      if (nextCol >= 0) {
        const nx = (nextCol + 0.5) * CELL_SIZE;
        const nz = (nextRow + 0.5) * CELL_SIZE;
        // Blend only if orthogonal path is clear
        if (this.getCellCost(bestCol, bestRow, amphibious) === COST_OPEN) {
          targetX = targetX * 0.55 + nx * 0.45;
          targetZ = targetZ * 0.55 + nz * 0.45;
        }
      }
    }

    const dx = targetX - x;
    const dz = targetZ - z;
    const len = Math.hypot(dx, dz);
    if (len < 1e-5) {
      return null;
    }
    return { dx: dx / len, dz: dz / len };
  }
}
