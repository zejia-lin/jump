import {
  ENEMY_MAX_MINES,
  ENEMY_NEAR_BASE_DISTANCE_PX,
  ENEMY_SPAWN_INTERVAL,
  HALF_TILE_SIZE,
} from '../config/constants.ts';
import type { EnemyWaveEntry, GridPoint, LevelDefinition } from '../config/levels.ts';
import { SECONDARY_WEAPON_CONFIGS } from '../config/weapons.ts';
import type { BaseEagle } from '../entities/BaseEagle.ts';
import type { Mine } from '../entities/Mine.ts';
import type { Projectile } from '../entities/Projectile.ts';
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
  colorVariant: number,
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
      if (colorVariant % 3 === 2) {
        weaponType = 'MINE_SUPER';
      } else if (colorVariant % 3 === 1) {
        weaponType = 'MINE_HEAVY';
      } else {
        weaponType = 'MINE_NORMAL';
      }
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
  ): void {
    // 1. Spawn enemies up to maxActiveEnemies
    const aliveCount = enemies.reduce((acc, e) => acc + (e.alive ? 1 : 0), 0);
    if (this.spawnQueue.length > 0 && aliveCount < this.maxActiveEnemies) {
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0) {
        const spawned = this.trySpawnNext(enemies, allTanks, map, events);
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

      enemy.aiTurnTimer -= dt;
      enemy.aiFireTimer -= dt;
      enemy.aiSecondaryTimer -= dt;

      if (enemy.aiTurnTimer <= 0) {
        enemy.direction = this.pickDirection(enemy, baseCenter, false);
        enemy.aiTurnTimer = this.rng.range(1.1, 2.8);
      }

      const moveRes = moveTank(enemy, enemy.direction, dt, map, allTanks);
      if (moveRes.blocked) {
        enemy.direction = this.pickDirection(enemy, baseCenter, true);
        enemy.aiTurnTimer = this.rng.range(0.8, 2.0);
      }

      // Main combat firing (signature M2 weapons for specialist enemy classes, GDD 6.1)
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

      // MINELAYER periodically lays concealed 3-tier mines along paths (respecting global ENEMY_MAX_MINES cap)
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
      enemy.secondary = getSignatureEnemySecondary(enemy.enemyType, enemy.colorVariant);
      return;
    }
    if (enemy.secondary.ammo <= 1) {
      enemy.secondary.ammo = enemy.secondary.maxAmmo;
    }
  }

  private trySpawnNext(
    enemies: Tank[],
    allTanks: readonly Tank[],
    map: TileMap,
    events: EventQueue,
  ): boolean {
    if (this.spawnQueue.length === 0 || this.spawnPoints.length === 0) {
      return false;
    }

    for (let attempt = 0; attempt < this.spawnPoints.length; attempt++) {
      const idx = (this.nextSpawnIdx + attempt) % this.spawnPoints.length;
      const sp = this.spawnPoints[idx];
      const x = sp.col * HALF_TILE_SIZE;
      const y = sp.row * HALF_TILE_SIZE;

      const entry = this.spawnQueue[0];
      const colorVariant = entry.colorVariant ?? 0;
      const signatureSecondary = getSignatureEnemySecondary(entry.enemyType, colorVariant);

      const candidate = new Tank({
        id: `enemy_${this.nextEnemySeq}`,
        team: 'ENEMY',
        enemyType: entry.enemyType,
        colorVariant,
        x,
        y,
        direction: 'DOWN',
        lives: 1,
        shield: entry.shield ?? 0,
        invulnerableTimer: 0.6,
        primaryLevel: entry.primaryLevel ?? 0,
        speedLevel: entry.speedLevel ?? 0,
        secondary: signatureSecondary,
      });

      if (canTankPlaceAt(candidate, x, y, map, allTanks)) {
        this.spawnQueue.shift();
        this.nextEnemySeq++;
        this.nextSpawnIdx = (idx + 1) % this.spawnPoints.length;
        candidate.aiTurnTimer = this.rng.range(1.0, 2.2);
        candidate.aiFireTimer = this.rng.range(0.8, 1.8);
        candidate.aiSecondaryTimer = this.rng.range(2.2, 4.2);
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
    }

    return false;
  }

  private pickDirection(
    enemy: Tank,
    baseCenter: { x: number; y: number },
    avoidCurrent: boolean,
  ): Direction {
    // 55% bias toward Base Eagle, 45% random exploration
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
      if (filtered.length > 0) {
        return filtered[Math.floor(this.rng.next() * filtered.length)];
      }
    }

    const pool = avoidCurrent
      ? ALL_DIRECTIONS.filter((d) => d !== enemy.direction)
      : ALL_DIRECTIONS;
    return pool[Math.floor(this.rng.next() * pool.length)];
  }
}
