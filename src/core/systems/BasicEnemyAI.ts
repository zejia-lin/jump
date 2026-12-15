import {
  CAMO_DETECT_RADIUS_PX,
  ENEMY_MAX_MINES,
  ENEMY_NEAR_BASE_DISTANCE_PX,
  ENEMY_SPAWN_INTERVAL,
  FLAME_MAX_RANGE_PX,
  HALF_TILE_SIZE,
  PLAYER_MAX_SHIELD,
} from '../config/constants.ts';
import type { EnemyWaveEntry, GridPoint, LevelDefinition } from '../config/levels.ts';
import { SECONDARY_WEAPON_CONFIGS } from '../config/weapons.ts';
import type { BaseEagle } from '../entities/BaseEagle.ts';
import type { Mine } from '../entities/Mine.ts';
import { directionToVector, type Projectile } from '../entities/Projectile.ts';
import { Tank } from '../entities/Tank.ts';
import type { EventQueue } from '../events.ts';
import type { TileMap } from '../map/TileMap.ts';
import type {
  Direction,
  EnemyType,
  SecondaryWeaponState,
  SecondaryWeaponType,
} from '../types.ts';
import type { CombatSystem } from './CombatSystem.ts';
import { canTankPlaceAt, moveTank } from './MovementSystem.ts';

const ALL_DIRECTIONS: readonly Direction[] = ['UP', 'DOWN', 'LEFT', 'RIGHT'];

function getSignatureEnemySecondary(
  enemyType: EnemyType,
): SecondaryWeaponState | null {
  let weaponType: SecondaryWeaponType | null = null;
  switch (enemyType) {
    case 'ASSAULT':
      weaponType = 'MACHINE_GUN';
      break;
    case 'FLAME':
      weaponType = 'FLAME_SHELL';
      break;
    case 'DEMOLITION':
      weaponType = 'HE_SHELL';
      break;
    case 'ARMOR_PIERCING':
      weaponType = 'AP_SHELL';
      break;
    case 'MINELAYER':
      weaponType = 'MINE';
      break;
    case 'STANDARD':
    case 'RAPID':
    default:
      return null;
  }

  const cfg = SECONDARY_WEAPON_CONFIGS[weaponType];
  return {
    type: weaponType,
    ammo: cfg.maxAmmo,
    maxAmmo: cfg.maxAmmo,
  };
}

/**
 * Determines whether an enemy tank can detect a player tank (GDD v1.3 Section 5.4):
 * Players wearing CAMOUFLAGE inside dense FOREST with fireExposeTimer <= 0 are hidden
 * from enemies unless within CAMO_DETECT_RADIUS_PX (64px / 2 full tiles).
 */
export function isPlayerDetectableByEnemy(enemy: Tank, player: Tank): boolean {
  if (!player.alive) {
    return false;
  }
  if (
    player.equipment === 'CAMOUFLAGE' &&
    player.inForest &&
    player.fireExposeTimer <= 0
  ) {
    const ec = enemy.getCenter();
    const pc = player.getCenter();
    const dist = Math.hypot(ec.x - pc.x, ec.y - pc.y);
    return dist <= CAMO_DETECT_RADIUS_PX;
  }
  return true;
}

class SeededRng {
  private state: number;

  constructor(seed: number) {
    this.state = seed >>> 0 || 0x9e3779b9;
  }

  next(): number {
    // Mulberry32
    let t = (this.state += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  range(min: number, max: number): number {
    return min + this.next() * (max - min);
  }
}

export class BasicEnemyAI {
  private readonly rng: SeededRng;
  private readonly spawnPoints: readonly GridPoint[];
  private readonly maxActiveEnemies: number;
  private spawnQueue: EnemyWaveEntry[];
  private spawnTimer = 0.2;
  private nextSpawnIdx = 0;
  private lastSpawnCol: number | null = null;
  private nextEnemySeq = 1;
  private nearBaseCooldowns = new Map<string, number>();

  constructor(level: LevelDefinition, seed = 2004) {
    this.rng = new SeededRng(seed);
    this.spawnPoints = level.enemySpawns;
    this.maxActiveEnemies = level.maxActiveEnemies;
    this.spawnQueue = level.enemyWave.map((e) => ({ ...e }));
  }

  getRemainingSpawns(): number {
    return this.spawnQueue.length;
  }

  step(
    dt: number,
    enemies: Tank[],
    allTanks: readonly Tank[],
    map: TileMap,
    base: BaseEagle,
    projectiles: Projectile[],
    combat: CombatSystem,
    events: EventQueue,
    mines: Mine[] = [],
    spiderWebTimer = 0,
  ): void {
    // 1. Spawn enemies up to maxActiveEnemies
    const aliveCount = enemies.reduce((acc, e) => acc + (e.alive ? 1 : 0), 0);
    if (this.spawnQueue.length > 0 && aliveCount < this.maxActiveEnemies) {
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0) {
        const spawned = this.trySpawnNext(
          enemies,
          allTanks,
          map,
          events,
          spiderWebTimer,
        );
        if (spawned) {
          this.spawnTimer = ENEMY_SPAWN_INTERVAL;
        } else {
          // Spawn spots temporarily blocked; retry shortly
          this.spawnTimer = 0.4;
        }
      }
    }

    // 2. Drive each alive enemy
    const baseCenter = base.getCenter();
    const players = allTanks.filter((t) => t.team === 'PLAYER' && t.alive);
    let activeEnemyMines = 0;
    for (const m of mines) {
      if (m.alive && m.ownerTeam === 'ENEMY') {
        activeEnemyMines++;
      }
    }

    for (const enemy of enemies) {
      if (!enemy.alive) {
        continue;
      }

      // SPIDER_WEB freeze: webbed enemies cannot move, turn, fire, or lay mines!
      if (enemy.webbedTimer > 0) {
        enemy.moving = false;
        enemy.sliding = false;
        continue;
      }

      enemy.aiTurnTimer -= dt;
      enemy.aiFireTimer -= dt;
      enemy.aiSecondaryTimer -= dt;

      // Check for cardinal line-of-sight to a DETECTABLE player (respects CAMOUFLAGE stealth!)
      const alignedPlayerDir = this.findCardinalPlayerDirection(enemy, players, map);

      // Specialist tactical overrides
      const steelAheadDir =
        enemy.enemyType === 'ARMOR_PIERCING'
          ? this.findAheadTileDirection(enemy, map, 'STEEL', 3)
          : null;
      const forestTargetDir =
        enemy.enemyType === 'FLAME'
          ? this.findForestTargetDirection(enemy, map)
          : null;

      if (enemy.aiTurnTimer <= 0) {
        if (alignedPlayerDir !== null && this.rng.next() < 0.7) {
          enemy.direction = alignedPlayerDir;
        } else if (forestTargetDir !== null && this.rng.next() < 0.55) {
          enemy.direction = forestTargetDir;
        } else {
          enemy.direction = this.pickDirection(enemy, baseCenter, map, allTanks, false);
        }
        enemy.aiTurnTimer = this.rng.range(1.1, 2.8);
      }

      const moveRes = moveTank(enemy, enemy.direction, dt, map, allTanks);
      if (moveRes.blocked) {
        // ARMOR_PIERCING facing a STEEL wall keeps facing it to punch a shortcut!
        if (steelAheadDir !== null && steelAheadDir === enemy.direction) {
          enemy.aiFireTimer = Math.min(enemy.aiFireTimer, 0.12);
        } else {
          enemy.direction = this.pickDirection(enemy, baseCenter, map, allTanks, true);
          enemy.aiTurnTimer = this.rng.range(0.8, 2.0);
        }
      }

      // Accelerate firing slightly when locked on a detectable player or forest target (for FLAME)
      if (alignedPlayerDir !== null && alignedPlayerDir === enemy.direction) {
        enemy.aiFireTimer = Math.min(enemy.aiFireTimer, 0.25);
      } else if (forestTargetDir !== null && forestTargetDir === enemy.direction) {
        enemy.aiFireTimer = Math.min(enemy.aiFireTimer, 0.45);
      }

      // Main combat firing (signature weapons for specialist enemy classes, GDD 6.1)
      if (enemy.aiFireTimer <= 0) {
        const usesSecondaryCannon =
          enemy.enemyType === 'ASSAULT' ||
          enemy.enemyType === 'FLAME' ||
          enemy.enemyType === 'DEMOLITION' ||
          enemy.enemyType === 'ARMOR_PIERCING';

        if (usesSecondaryCannon) {
          this.ensureEnemySecondaryAmmo(enemy);
          combat.tryFireSecondary(enemy, projectiles, mines, map, events);
          // Replenish immediately if ammo ran out so AI never permanently loses its signature weapon
          this.ensureEnemySecondaryAmmo(enemy);
        } else {
          combat.tryFirePrimary(enemy, projectiles, events);
        }

        let minCd = 1.05;
        let maxCd = 2.1;
        switch (enemy.enemyType) {
          case 'ASSAULT':
            minCd = 0.14;
            maxCd = 0.32;
            break;
          case 'RAPID':
            minCd = 0.48;
            maxCd = 0.92;
            break;
          case 'FLAME':
            minCd = 0.95;
            maxCd = 1.75;
            break;
          case 'ARMOR_PIERCING':
            minCd = 1.05;
            maxCd = 1.9;
            break;
          case 'DEMOLITION':
            minCd = 1.4;
            maxCd = 2.4;
            break;
          case 'MINELAYER':
            minCd = 1.2;
            maxCd = 2.2;
            break;
          default:
            break;
        }
        enemy.aiFireTimer = this.rng.range(minCd, maxCd);
      }

      // MINELAYER periodically lays unified concealed MINE along paths (respecting global ENEMY_MAX_MINES cap)
      if (enemy.enemyType === 'MINELAYER' && enemy.aiSecondaryTimer <= 0) {
        if (activeEnemyMines < ENEMY_MAX_MINES) {
          this.ensureEnemySecondaryAmmo(enemy);
          const laid = combat.tryFireSecondary(enemy, projectiles, mines, map, events);
          if (laid) {
            activeEnemyMines++;
          }
          this.ensureEnemySecondaryAmmo(enemy);
        }
        enemy.aiSecondaryTimer = this.rng.range(3.2, 5.8);
      }

      // Situational awareness event: ENEMY_NEAR_BASE (GDD 8.3)
      const prevCd = Math.max(0, (this.nearBaseCooldowns.get(enemy.id) ?? 0) - dt);
      this.nearBaseCooldowns.set(enemy.id, prevCd);
      if (base.alive && prevCd <= 0) {
        const ec = enemy.getCenter();
        const dist = Math.hypot(ec.x - baseCenter.x, ec.y - baseCenter.y);
        if (dist <= ENEMY_NEAR_BASE_DISTANCE_PX) {
          events.emit({
            type: 'ENEMY_NEAR_BASE',
            tankId: enemy.id,
            x: ec.x,
            y: ec.y,
          });
          this.nearBaseCooldowns.set(enemy.id, 4.0);
        }
      }
    }
  }

  private ensureEnemySecondaryAmmo(enemy: Tank): void {
    if (!enemy.enemyType) return;
    if (!enemy.secondary) {
      enemy.secondary = getSignatureEnemySecondary(enemy.enemyType);
      return;
    }
    if (enemy.secondary.ammo <= 1) {
      enemy.secondary.ammo = enemy.secondary.maxAmmo;
    }
  }

  /**
   * Ensures a spawn cell at (col, row) is not sealed inside an indestructible
   * 2x2 pocket (STEEL / ENERGY_WALL / BASE_EAGLE / non-amphibious RIVER).
   * At least one neighbor step (DOWN, LEFT, RIGHT) must be either directly
   * occupiable or only blocked by destructible BRICK / REINFORCED_BRICK.
   */
  private hasEscapableExit(
    col: number,
    row: number,
    candidate: Tank,
    map: TileMap,
  ): boolean {
    const steps: ReadonlyArray<readonly [number, number]> = [
      [0, 1],
      [-1, 0],
      [1, 0],
    ];
    for (const [dc, dr] of steps) {
      const nc = col + dc;
      const nr = row + dr;
      if (nc < 0 || nr < 0 || nc + 1 >= map.cols || nr + 1 >= map.rows) {
        continue;
      }
      const nx = nc * HALF_TILE_SIZE;
      const ny = nr * HALF_TILE_SIZE;
      if (
        map.canTankOccupy(
          nx,
          ny,
          candidate.width,
          candidate.height,
          candidate.equipment,
        )
      ) {
        return true;
      }
      let allTraversableOrBreakable = true;
      for (let r = nr; r < nr + 2 && allTraversableOrBreakable; r++) {
        for (let c = nc; c < nc + 2; c++) {
          const cell = map.getCell(c, r);
          if (!cell) {
            allTraversableOrBreakable = false;
            break;
          }
          const t = cell.type;
          const ok =
            t === 'EMPTY' ||
            t === 'FOREST' ||
            t === 'SCORCHED_FOREST' ||
            t === 'SNOW' ||
            t === 'BRICK' ||
            t === 'REINFORCED_BRICK' ||
            (t === 'RIVER' && candidate.equipment === 'AMPHIBIOUS');
          if (!ok) {
            allTraversableOrBreakable = false;
            break;
          }
        }
      }
      if (allTraversableOrBreakable) {
        return true;
      }
    }
    return false;
  }

  private trySpawnNext(
    enemies: Tank[],
    allTanks: readonly Tank[],
    map: TileMap,
    events: EventQueue,
    spiderWebTimer = 0,
  ): boolean {
    if (this.spawnQueue.length === 0) {
      return false;
    }

    const entry = this.spawnQueue[0];
    const colorVariant = entry.colorVariant ?? 0;
    const signatureSecondary = getSignatureEnemySecondary(entry.enemyType);

    const candidate = new Tank({
      id: `enemy_${this.nextEnemySeq}`,
      team: 'ENEMY',
      enemyType: entry.enemyType,
      colorVariant,
      isElite: entry.isElite ?? false,
      x: 0,
      y: 0,
      direction: 'DOWN',
      lives: 1,
      shield: entry.shield ?? 0,
      maxShield: PLAYER_MAX_SHIELD,
      invulnerableTimer: 0.6,
      primaryLevel: entry.primaryLevel ?? 0,
      speedLevel: entry.speedLevel ?? 0,
      secondary: signatureSecondary,
      equipment: entry.equipment ?? null,
    });

    // 1. Dynamic arbitrary top-row spawning: scan all even-aligned cols at row = 0
    // (enabled for all standard levels with top-row spawns; preserves explicit mid-map test spawns)
    const allowDynamicTopRow =
      this.spawnPoints.length === 0 ||
      this.spawnPoints.some((sp) => sp.row === 0);
    const topCols: number[] = [];
    if (allowDynamicTopRow) {
      for (let col = 0; col <= map.cols - 2; col += 2) {
        const x = col * HALF_TILE_SIZE;
        if (
          canTankPlaceAt(candidate, x, 0, map, allTanks) &&
          this.hasEscapableExit(col, 0, candidate, map)
        ) {
          topCols.push(col);
        }
      }
    }

    let chosenX: number | null = null;
    let chosenY: number | null = null;

    if (topCols.length > 0) {
      const pool =
        topCols.length > 1 && this.lastSpawnCol !== null
          ? topCols.filter((c) => c !== this.lastSpawnCol)
          : topCols;
      const chosenCol = pool[Math.floor(this.rng.next() * pool.length)];
      chosenX = chosenCol * HALF_TILE_SIZE;
      chosenY = 0;
      this.lastSpawnCol = chosenCol;
    } else if (this.spawnPoints.length > 0) {
      // 2. Fallback to configured spawnPoints if every top-row slot is temporarily blocked
      for (let attempt = 0; attempt < this.spawnPoints.length; attempt++) {
        const idx = (this.nextSpawnIdx + attempt) % this.spawnPoints.length;
        const sp = this.spawnPoints[idx];
        const x = sp.col * HALF_TILE_SIZE;
        const y = sp.row * HALF_TILE_SIZE;
        if (canTankPlaceAt(candidate, x, y, map, allTanks)) {
          chosenX = x;
          chosenY = y;
          this.nextSpawnIdx = (idx + 1) % this.spawnPoints.length;
          this.lastSpawnCol = sp.col;
          break;
        }
      }
    }

    if (chosenX === null || chosenY === null) {
      return false;
    }

    candidate.x = chosenX;
    candidate.y = chosenY;
    this.spawnQueue.shift();
    this.nextEnemySeq++;
    candidate.aiTurnTimer = this.rng.range(1.0, 2.2);
    candidate.aiFireTimer = this.rng.range(0.8, 1.8);
    candidate.aiSecondaryTimer = this.rng.range(2.2, 4.2);

    // SPIDER_WEB freezes newly spawned enemies for the remaining web duration
    if (spiderWebTimer > 0) {
      candidate.webbedTimer = spiderWebTimer;
    }

    enemies.push(candidate);

    const c = candidate.getCenter();
    events.emit({
      type: 'TANK_SPAWNED',
      tankId: candidate.id,
      team: 'ENEMY',
      x: c.x,
      y: c.y,
    });
    return true;
  }

  private findCardinalPlayerDirection(
    enemy: Tank,
    players: readonly Tank[],
    map: TileMap,
  ): Direction | null {
    const ec = enemy.getCenter();
    const canPierceSteel = enemy.enemyType === 'ARMOR_PIERCING';

    for (const player of players) {
      if (!isPlayerDetectableByEnemy(enemy, player)) {
        continue;
      }
      const pc = player.getCenter();
      const dx = pc.x - ec.x;
      const dy = pc.y - ec.y;

      let dir: Direction | null = null;
      if (Math.abs(dx) <= HALF_TILE_SIZE) {
        dir = dy < 0 ? 'UP' : 'DOWN';
      } else if (Math.abs(dy) <= HALF_TILE_SIZE) {
        dir = dx < 0 ? 'LEFT' : 'RIGHT';
      }
      if (!dir) continue;

      // Verify line isn't blocked by an impassable ENERGY_WALL (or STEEL for non-AP enemies)
      const vec = directionToVector(dir);
      const distHalfTiles = Math.floor(
        Math.hypot(dx, dy) / HALF_TILE_SIZE,
      );
      const startCol = Math.floor(ec.x / HALF_TILE_SIZE);
      const startRow = Math.floor(ec.y / HALF_TILE_SIZE);
      let blocked = false;
      for (let step = 1; step < distHalfTiles; step++) {
        const cell = map.getCell(startCol + vec.dx * step, startRow + vec.dy * step);
        if (!cell) {
          blocked = true;
          break;
        }
        if (
          cell.type === 'ENERGY_WALL' ||
          (cell.type === 'STEEL' && !canPierceSteel)
        ) {
          blocked = true;
          break;
        }
      }
      if (!blocked) {
        return dir;
      }
    }
    return null;
  }

  private findAheadTileDirection(
    enemy: Tank,
    map: TileMap,
    tileType: 'STEEL' | 'FOREST',
    maxSteps: number,
  ): Direction | null {
    const ec = enemy.getCenter();
    const startCol = Math.floor(ec.x / HALF_TILE_SIZE);
    const startRow = Math.floor(ec.y / HALF_TILE_SIZE);
    const vec = directionToVector(enemy.direction);

    for (let step = 1; step <= maxSteps; step++) {
      const cell = map.getCell(startCol + vec.dx * step, startRow + vec.dy * step);
      if (!cell || cell.type === 'ENERGY_WALL') {
        return null;
      }
      if (cell.type === tileType) {
        return enemy.direction;
      }
    }
    return null;
  }

  private findForestTargetDirection(enemy: Tank, map: TileMap): Direction | null {
    const ec = enemy.getCenter();
    const startCol = Math.floor(ec.x / HALF_TILE_SIZE);
    const startRow = Math.floor(ec.y / HALF_TILE_SIZE);
    const maxSteps = Math.floor(FLAME_MAX_RANGE_PX / HALF_TILE_SIZE);

    for (const dir of ALL_DIRECTIONS) {
      const vec = directionToVector(dir);
      for (let step = 2; step <= maxSteps; step++) {
        const cell = map.getCell(startCol + vec.dx * step, startRow + vec.dy * step);
        if (!cell) break;
        if (cell.type === 'ENERGY_WALL' || cell.type === 'STEEL' || cell.type === 'BRICK' || cell.type === 'REINFORCED_BRICK') {
          break;
        }
        if (cell.type === 'FOREST' && !cell.burning) {
          return dir;
        }
      }
    }
    return null;
  }

  private pickDirection(
    enemy: Tank,
    baseCenter: { x: number; y: number },
    map: TileMap,
    allTanks: readonly Tank[],
    avoidCurrent: boolean,
  ): Direction {
    const pool = avoidCurrent
      ? ALL_DIRECTIONS.filter((d) => d !== enemy.direction)
      : ALL_DIRECTIONS;

    // CAMOUFLAGE enemies strongly bias pathing toward dense FOREST tiles (GDD 6.2)
    if (enemy.equipment === 'CAMOUFLAGE' && this.rng.next() < 0.65) {
      const forestDirs: Direction[] = [];
      for (const dir of pool) {
        const { dx, dy } = directionToVector(dir);
        const nx = enemy.x + dx * HALF_TILE_SIZE;
        const ny = enemy.y + dy * HALF_TILE_SIZE;
        if (
          canTankPlaceAt(enemy, nx, ny, map, allTanks) &&
          map.isRectTouchingType(nx, ny, enemy.width, enemy.height, 'FOREST')
        ) {
          forestDirs.push(dir);
        }
      }
      if (forestDirs.length > 0) {
        return forestDirs[Math.floor(this.rng.next() * forestDirs.length)];
      }
    }

    // 55% bias toward Base Eagle, 45% random exploration (preferring passable directions)
    const roll = this.rng.next();
    if (roll < 0.55) {
      const ec = enemy.getCenter();
      const dx = baseCenter.x - ec.x;
      const dy = baseCenter.y - ec.y;
      const preferred: Direction[] = [];
      if (dy > 8) preferred.push('DOWN');
      if (dx > 8) preferred.push('RIGHT');
      if (dx < -8) preferred.push('LEFT');
      if (dy < -8) preferred.push('UP');

      const filtered = avoidCurrent
        ? preferred.filter((d) => d !== enemy.direction)
        : preferred;
      const passablePreferred = filtered.filter((dir) => {
        const v = directionToVector(dir);
        return canTankPlaceAt(
          enemy,
          enemy.x + v.dx * 4,
          enemy.y + v.dy * 4,
          map,
          allTanks,
        );
      });
      if (passablePreferred.length > 0) {
        return passablePreferred[Math.floor(this.rng.next() * passablePreferred.length)];
      }
      if (filtered.length > 0) {
        return filtered[Math.floor(this.rng.next() * filtered.length)];
      }
    }

    const passablePool = pool.filter((dir) => {
      const v = directionToVector(dir);
      return canTankPlaceAt(
        enemy,
        enemy.x + v.dx * 4,
        enemy.y + v.dy * 4,
        map,
        allTanks,
      );
    });
    if (passablePool.length > 0) {
      return passablePool[Math.floor(this.rng.next() * passablePool.length)];
    }

    return pool[Math.floor(this.rng.next() * pool.length)];
  }
}
