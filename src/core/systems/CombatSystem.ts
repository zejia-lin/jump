import {
  BULLET_CANCEL_DISTANCE,
  FIRE_EXPOSE_DURATION,
  FLAME_MAX_RANGE_PX,
  HALF_TILE_SIZE,
  MINE_DETECT_RADIUS_PX,
} from '../config/constants.ts';
import {
  SECONDARY_WEAPON_CONFIGS,
  getPrimaryWeaponConfig,
  isMineWeapon,
} from '../config/weapons.ts';
import type { BaseEagle } from '../entities/BaseEagle.ts';
import { Mine } from '../entities/Mine.ts';
import { Projectile, directionToVector } from '../entities/Projectile.ts';
import type { Tank } from '../entities/Tank.ts';
import type { EventQueue } from '../events.ts';
import type { FireSystem } from '../map/FireSystem.ts';
import type { TileMap } from '../map/TileMap.ts';
import type { Direction, PlayerId } from '../types.ts';
import { rectsOverlap } from './MovementSystem.ts';

export interface CombatStepOptions {
  friendlyFireBullets: boolean;
  mines?: Mine[];
  fireSystem?: FireSystem;
}

export interface CombatStepResult {
  destroyedTanks: Array<{ tank: Tank; killerPlayerId: PlayerId | null }>;
  baseDestroyed: boolean;
}

export function isOppositeDirection(a: Direction, b: Direction): boolean {
  return (
    (a === 'UP' && b === 'DOWN') ||
    (a === 'DOWN' && b === 'UP') ||
    (a === 'LEFT' && b === 'RIGHT') ||
    (a === 'RIGHT' && b === 'LEFT')
  );
}

function clampInt(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export class CombatSystem {
  private nextProjectileSeq = 1;
  private nextMineSeq = 1;

  tryFirePrimary(
    tank: Tank,
    projectiles: Projectile[],
    events: EventQueue,
  ): Projectile | null {
    if (!tank.alive || tank.fireCooldown > 0) {
      return null;
    }

    const cfg = getPrimaryWeaponConfig(tank.primaryLevel);
    let activePrimaryCount = 0;
    for (const p of projectiles) {
      if (p.alive && p.ownerId === tank.id && p.kind === 'PRIMARY') {
        activePrimaryCount++;
      }
    }
    if (activePrimaryCount >= cfg.maxActiveBullets) {
      return null;
    }

    const muzzle = tank.getMuzzlePosition();
    const projectile = new Projectile({
      id: `proj_${this.nextProjectileSeq++}`,
      ownerId: tank.id,
      ownerTeam: tank.team,
      ownerPlayerId: tank.playerId,
      kind: 'PRIMARY',
      x: muzzle.x,
      y: muzzle.y,
      direction: tank.direction,
      speed: cfg.bulletSpeed,
      damage: cfg.damage,
      powerLevel: cfg.level,
    });

    projectiles.push(projectile);
    tank.fireCooldown = cfg.cooldown;
    tank.fireExposeTimer = FIRE_EXPOSE_DURATION;

    events.emit({
      type: 'TANK_FIRED',
      tankId: tank.id,
      team: tank.team,
      kind: projectile.kind,
      x: muzzle.x,
      y: muzzle.y,
      direction: tank.direction,
    });

    return projectile;
  }

  tryFireSecondary(
    tank: Tank,
    projectiles: Projectile[],
    mines: Mine[],
    map: TileMap,
    events: EventQueue,
  ): Projectile | Mine | null {
    if (
      !tank.alive ||
      !tank.secondary ||
      tank.secondary.ammo <= 0 ||
      tank.secondaryCooldown > 0
    ) {
      return null;
    }

    const weaponType = tank.secondary.type;
    const cfg = SECONDARY_WEAPON_CONFIGS[weaponType];

    if (isMineWeapon(weaponType)) {
      const center = tank.getCenter();
      const col = clampInt(Math.floor(center.x / HALF_TILE_SIZE), 0, map.cols - 1);
      const row = clampInt(Math.floor(center.y / HALF_TILE_SIZE), 0, map.rows - 1);

      // Refuse if an active mine already occupies this exact cell
      for (const existing of mines) {
        if (existing.alive && existing.col === col && existing.row === row) {
          return null;
        }
      }

      const mine = new Mine({
        id: `mine_${this.nextMineSeq++}`,
        ownerId: tank.id,
        ownerTeam: tank.team,
        ownerPlayerId: tank.playerId,
        kind: weaponType,
        col,
        row,
      });

      mines.push(mine);
      tank.secondaryCooldown = cfg.cooldown;
      tank.secondary.ammo -= 1;
      if (tank.secondary.ammo <= 0) {
        tank.secondary = null;
      }

      events.emit({
        type: 'MINE_PLACED',
        mineId: mine.id,
        ownerTeam: mine.ownerTeam,
        kind: mine.kind,
        x: mine.x,
        y: mine.y,
      });

      return mine;
    }

    const muzzle = tank.getMuzzlePosition();
    let radius = 4;
    let maxRangePx = Number.POSITIVE_INFINITY;
    let pierceRemaining = 0;

    switch (weaponType) {
      case 'MACHINE_GUN':
        radius = 3;
        break;
      case 'AP_SHELL':
        radius = 4;
        pierceRemaining = 1;
        break;
      case 'HE_SHELL':
        radius = 5;
        break;
      case 'FLAME_SHELL':
        radius = 5;
        maxRangePx = FLAME_MAX_RANGE_PX;
        break;
    }

    const projectile = new Projectile({
      id: `proj_${this.nextProjectileSeq++}`,
      ownerId: tank.id,
      ownerTeam: tank.team,
      ownerPlayerId: tank.playerId,
      kind: weaponType,
      x: muzzle.x,
      y: muzzle.y,
      direction: tank.direction,
      speed: cfg.bulletSpeed,
      damage: cfg.damage,
      powerLevel: tank.primaryLevel,
      radius,
      maxRangePx,
      pierceRemaining,
    });

    projectiles.push(projectile);
    tank.secondaryCooldown = cfg.cooldown;
    tank.fireExposeTimer = FIRE_EXPOSE_DURATION;
    tank.secondary.ammo -= 1;
    if (tank.secondary.ammo <= 0) {
      tank.secondary = null;
    }

    events.emit({
      type: 'TANK_FIRED',
      tankId: tank.id,
      team: tank.team,
      kind: projectile.kind,
      x: muzzle.x,
      y: muzzle.y,
      direction: tank.direction,
    });

    return projectile;
  }

  stepProjectiles(
    dt: number,
    projectiles: Projectile[],
    map: TileMap,
    base: BaseEagle,
    tanks: readonly Tank[],
    events: EventQueue,
    options: CombatStepOptions,
  ): CombatStepResult {
    const destroyedTanks: Array<{ tank: Tank; killerPlayerId: PlayerId | null }> = [];
    const resultState = { baseDestroyed: false };
    const mines = options.mines ?? [];
    const fireSystem = options.fireSystem;

    const substeps = 2;
    const subDt = dt / substeps;

    for (let stepIdx = 0; stepIdx < substeps; stepIdx++) {
      // 1. Advance alive projectiles & check max range (FLAME_SHELL)
      for (const p of projectiles) {
        if (!p.alive) continue;
        p.step(subDt);

        if (p.kind === 'FLAME_SHELL' && p.hasReachedMaxRange()) {
          p.alive = false;
          const col = clampInt(Math.floor(p.x / HALF_TILE_SIZE), 0, map.cols - 1);
          const row = clampInt(Math.floor(p.y / HALF_TILE_SIZE), 0, map.rows - 1);
          const clampedX = Math.max(0, Math.min(map.width, p.x));
          const clampedY = Math.max(0, Math.min(map.height, p.y));
          events.emit({
            type: 'EXPLOSION',
            kind: 'FLAME_IMPACT',
            x: clampedX,
            y: clampedY,
            radiusPx: HALF_TILE_SIZE * 1.2,
          });
          fireSystem?.igniteAt(col, row, map, events, p.ownerPlayerId);
        }
      }

      // 2. Bullet-vs-bullet interception (GDD 5.3)
      // MACHINE_GUN intercepts ALL opposing projectiles; PRIMARY vs PRIMARY cancels as in M1.
      for (let i = 0; i < projectiles.length; i++) {
        const a = projectiles[i];
        if (!a.alive) continue;
        for (let j = i + 1; j < projectiles.length; j++) {
          const b = projectiles[j];
          if (!b.alive) continue;
          if (a.ownerTeam === b.ownerTeam) continue;

          const canIntercept =
            a.kind === 'MACHINE_GUN' ||
            b.kind === 'MACHINE_GUN' ||
            (a.kind === 'PRIMARY' && b.kind === 'PRIMARY');
          if (!canIntercept) continue;

          const dx = a.x - b.x;
          const dy = a.y - b.y;
          const cancelDist = Math.max(BULLET_CANCEL_DISTANCE, a.radius + b.radius + 2);
          if (dx * dx + dy * dy <= cancelDist * cancelDist) {
            a.alive = false;
            b.alive = false;
            events.emit({
              type: 'BULLET_CANCELLED',
              x: (a.x + b.x) / 2,
              y: (a.y + b.y) / 2,
            });
            break;
          }
        }
      }

      // 3. Bullet-vs-map / tile / forest / base collision
      for (const p of projectiles) {
        if (!p.alive) continue;

        // Out of map bounds
        if (p.x < 0 || p.y < 0 || p.x > map.width || p.y > map.height) {
          p.alive = false;
          const clampedX = Math.max(0, Math.min(map.width, p.x));
          const clampedY = Math.max(0, Math.min(map.height, p.y));
          const col = clampInt(Math.floor(clampedX / HALF_TILE_SIZE), 0, map.cols - 1);
          const row = clampInt(Math.floor(clampedY / HALF_TILE_SIZE), 0, map.rows - 1);

          if (p.kind === 'HE_SHELL') {
            this.triggerHeExplosion(
              col,
              row,
              p,
              map,
              base,
              tanks,
              mines,
              events,
              options,
              destroyedTanks,
              resultState,
              null,
            );
          } else if (p.kind === 'FLAME_SHELL') {
            events.emit({
              type: 'EXPLOSION',
              kind: 'FLAME_IMPACT',
              x: clampedX,
              y: clampedY,
              radiusPx: HALF_TILE_SIZE * 1.2,
            });
            fireSystem?.igniteAt(col, row, map, events, p.ownerPlayerId);
          } else {
            events.emit({
              type: 'BULLET_BOUNCED',
              x: clampedX,
              y: clampedY,
              tileType: 'ENERGY_WALL',
            });
          }
          continue;
        }

        // FLAME_SHELL ignites immediately upon entering a dense FOREST tile (GDD 3.3)
        if (p.kind === 'FLAME_SHELL') {
          const pCol = clampInt(Math.floor(p.x / HALF_TILE_SIZE), 0, map.cols - 1);
          const pRow = clampInt(Math.floor(p.y / HALF_TILE_SIZE), 0, map.rows - 1);
          if (map.getCell(pCol, pRow)?.type === 'FOREST') {
            p.alive = false;
            events.emit({
              type: 'EXPLOSION',
              kind: 'FLAME_IMPACT',
              x: p.x,
              y: p.y,
              radiusPx: HALF_TILE_SIZE * 1.2,
            });
            fireSystem?.igniteAt(pCol, pRow, map, events, p.ownerPlayerId);
            continue;
          }
        }

        const hitCells = this.getOverlappedBlockingCells(p, map);
        if (hitCells.length > 0) {
          if (p.kind === 'HE_SHELL') {
            p.alive = false;
            const impactCell = this.pickNearestCell(hitCells, p.x, p.y, map);
            let expCol = impactCell.col;
            let expRow = impactCell.row;
            // If HE_SHELL impacts an unbreakable ENERGY_WALL directly, detonate on its front face
            // so the explosion does not phase through the impenetrable barrier.
            if (map.getCell(expCol, expRow)?.type === 'ENERGY_WALL') {
              const { dx, dy } = directionToVector(p.direction);
              const frontCol = expCol - dx;
              const frontRow = expRow - dy;
              if (map.inBounds(frontCol, frontRow)) {
                expCol = frontCol;
                expRow = frontRow;
              }
            }
            this.triggerHeExplosion(
              expCol,
              expRow,
              p,
              map,
              base,
              tanks,
              mines,
              events,
              options,
              destroyedTanks,
              resultState,
              null,
            );
            continue;
          }

          if (p.kind === 'FLAME_SHELL') {
            p.alive = false;
            const impactCell = this.pickNearestCell(hitCells, p.x, p.y, map);
            const hitBase = hitCells.some(
              ({ col, row }) => map.getCell(col, row)?.type === 'BASE_EAGLE',
            );
            if (hitBase && base.alive) {
              this.destroyBase(base, events, resultState);
            }
            events.emit({
              type: 'EXPLOSION',
              kind: 'FLAME_IMPACT',
              x: p.x,
              y: p.y,
              radiusPx: HALF_TILE_SIZE * 1.2,
            });
            fireSystem?.igniteAt(
              impactCell.col,
              impactCell.row,
              map,
              events,
              p.ownerPlayerId,
            );
            continue;
          }

          // PRIMARY, MACHINE_GUN, AP_SHELL
          let hitBaseThisBullet = false;
          let allBrickDestroyed = true;

          for (const { col, row } of hitCells) {
            const hit = map.applyProjectileHitToCell(col, row, p.kind, p.damage);
            const center = map.cellCenterWorld(col, row);

            if (hit.outcome !== 'DESTROYED' || hit.tileType !== 'BRICK') {
              allBrickDestroyed = false;
            }

            if (hit.outcome === 'BASE_HIT') {
              hitBaseThisBullet = true;
            } else if (hit.outcome === 'DESTROYED') {
              events.emit({
                type: 'TILE_DESTROYED',
                col,
                row,
                tileType: hit.tileType,
                x: center.x,
                y: center.y,
              });
            } else if (hit.outcome === 'DAMAGED') {
              events.emit({
                type: 'TILE_DAMAGED',
                col,
                row,
                tileType: hit.tileType,
                remainingHp: hit.remainingHp,
                x: center.x,
                y: center.y,
              });
            } else if (hit.outcome === 'BOUNCED') {
              events.emit({
                type: 'BULLET_BOUNCED',
                x: p.x,
                y: p.y,
                tileType: hit.tileType,
              });
            }
          }

          if (hitBaseThisBullet && base.alive) {
            this.destroyBase(base, events, resultState);
          }

          // AP_SHELL penetrates thin normal brick walls (GDD 5.3), but stops on steel/reinforced/energy/base
          if (
            p.kind === 'AP_SHELL' &&
            p.pierceRemaining > 0 &&
            allBrickDestroyed &&
            !hitBaseThisBullet
          ) {
            p.pierceRemaining -= 1;
          } else {
            p.alive = false;
          }
          continue;
        }

        // 4. Bullet-vs-tank collision
        for (const tank of tanks) {
          if (!tank.alive || tank.id === p.ownerId) {
            continue;
          }
          // Friendly fire check (GDD 4.2: no 1P/2P bullet friendly fire by default; enemies never hurt enemies)
          if (tank.team === p.ownerTeam) {
            if (tank.team === 'ENEMY' || !options.friendlyFireBullets) {
              continue;
            }
          }

          if (
            p.x + p.radius >= tank.x &&
            p.x - p.radius <= tank.x + tank.width &&
            p.y + p.radius >= tank.y &&
            p.y - p.radius <= tank.y + tank.height
          ) {
            p.alive = false;

            // Frontal Armor directional check (GDD 5.3 & 5.4):
            // Blocks PRIMARY and MACHINE_GUN from front arc; AP_SHELL, HE_SHELL, FLAME_SHELL pierce!
            if (
              tank.equipment === 'FRONTAL_ARMOR' &&
              (p.kind === 'PRIMARY' || p.kind === 'MACHINE_GUN') &&
              isOppositeDirection(p.direction, tank.direction)
            ) {
              events.emit({
                type: 'ARMOR_BLOCKED',
                tankId: tank.id,
                x: p.x,
                y: p.y,
              });
              break;
            }

            if (p.kind === 'HE_SHELL') {
              const col = clampInt(Math.floor(p.x / HALF_TILE_SIZE), 0, map.cols - 1);
              const row = clampInt(Math.floor(p.y / HALF_TILE_SIZE), 0, map.rows - 1);
              this.triggerHeExplosion(
                col,
                row,
                p,
                map,
                base,
                tanks,
                mines,
                events,
                options,
                destroyedTanks,
                resultState,
                tank,
              );
              break;
            }

            this.applyProjectileDamageToTank(
              tank,
              p.damage,
              p.ownerPlayerId,
              p.x,
              p.y,
              events,
              destroyedTanks,
            );

            if (p.kind === 'FLAME_SHELL') {
              const tc = tank.getCenter();
              const col = clampInt(Math.floor(tc.x / HALF_TILE_SIZE), 0, map.cols - 1);
              const row = clampInt(Math.floor(tc.y / HALF_TILE_SIZE), 0, map.rows - 1);
              events.emit({
                type: 'EXPLOSION',
                kind: 'FLAME_IMPACT',
                x: tc.x,
                y: tc.y,
                radiusPx: HALF_TILE_SIZE * 1.2,
              });
              fireSystem?.igniteAt(col, row, map, events, p.ownerPlayerId);
            }
            break;
          }
        }
      }
    }

    // Prune dead projectiles in-place
    for (let i = projectiles.length - 1; i >= 0; i--) {
      if (!projectiles[i].alive) {
        projectiles.splice(i, 1);
      }
    }

    // Prune any mines cleared/detonated by HE_SHELL explosions
    for (let i = mines.length - 1; i >= 0; i--) {
      if (!mines[i].alive) {
        mines.splice(i, 1);
      }
    }

    return { destroyedTanks, baseDestroyed: resultState.baseDestroyed };
  }

  stepMines(
    dt: number,
    mines: Mine[],
    map: TileMap,
    base: BaseEagle,
    tanks: readonly Tank[],
    events: EventQueue,
  ): CombatStepResult {
    const destroyedTanks: Array<{ tank: Tank; killerPlayerId: PlayerId | null }> = [];
    const resultState = { baseDestroyed: false };

    if (mines.length === 0) {
      return { destroyedTanks, baseDestroyed: false };
    }

    // 1. Tick arm timers & proximity reveal for concealed enemy mines (GDD 5.3)
    for (const mine of mines) {
      if (!mine.alive) continue;

      if (mine.armTimer > 0) {
        mine.armTimer = Math.max(0, mine.armTimer - dt);
      }

      if (mine.ownerTeam === 'ENEMY' && !mine.detected) {
        for (const tank of tanks) {
          if (!tank.alive || tank.team !== 'PLAYER') continue;
          const tc = tank.getCenter();
          const dist = Math.hypot(tc.x - mine.x, tc.y - mine.y);
          if (dist <= MINE_DETECT_RADIUS_PX) {
            mine.detected = true;
            events.emit({
              type: 'MINE_DETECTED',
              mineId: mine.id,
              kind: mine.kind,
              x: mine.x,
              y: mine.y,
            });
            break;
          }
        }
      }
    }

    // 2. Check armed mine triggering against opposing-team tanks ONLY (zero friendly fire, GDD 4.2)
    for (const mine of mines) {
      if (!mine.alive || mine.armTimer > 0) continue;

      for (const tank of tanks) {
        if (!tank.alive || tank.team === mine.ownerTeam) continue;

        const tc = tank.getCenter();
        const dist = Math.hypot(tc.x - mine.x, tc.y - mine.y);
        if (dist <= mine.radius) {
          // GDD 5.3 & 5.4: SNOW_TREADS walks over ANY mine with zero effect and mine stays intact!
          if (tank.equipment === 'SNOW_TREADS') {
            continue;
          }

          this.detonateMines(
            [mine],
            mines,
            map,
            base,
            tanks,
            events,
            destroyedTanks,
            resultState,
            null,
          );
          break;
        }
      }
    }

    // 3. Prune detonated mines in-place
    for (let i = mines.length - 1; i >= 0; i--) {
      if (!mines[i].alive) {
        mines.splice(i, 1);
      }
    }

    return { destroyedTanks, baseDestroyed: resultState.baseDestroyed };
  }

  private triggerHeExplosion(
    impactCol: number,
    impactRow: number,
    p: Projectile,
    map: TileMap,
    base: BaseEagle,
    tanks: readonly Tank[],
    mines: Mine[],
    events: EventQueue,
    options: CombatStepOptions,
    destroyedTanks: Array<{ tank: Tank; killerPlayerId: PlayerId | null }>,
    resultState: { baseDestroyed: boolean },
    directHitTank: Tank | null,
  ): void {
    const center = map.cellCenterWorld(impactCol, impactRow);
    const blastRadiusPx = HALF_TILE_SIZE * 1.6;

    events.emit({
      type: 'EXPLOSION',
      kind: 'HE_SHELL',
      x: center.x,
      y: center.y,
      radiusPx: blastRadiusPx,
    });

    // 1. Damage all cells in 3x3 half-tiles (BRICK, REINFORCED_BRICK, STEEL, BASE_EAGLE; NEVER ENERGY_WALL)
    let hitBase = false;
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        const c = impactCol + dc;
        const r = impactRow + dr;
        const hit = map.applyExplosionDamageToCell(c, r, true, true, true);
        if (hit.outcome === 'DESTROYED') {
          const cc = map.cellCenterWorld(c, r);
          events.emit({
            type: 'TILE_DESTROYED',
            col: c,
            row: r,
            tileType: hit.tileType,
            x: cc.x,
            y: cc.y,
          });
        } else if (hit.outcome === 'BASE_HIT') {
          hitBase = true;
        } else if (hit.outcome === 'BOUNCED' && hit.tileType === 'ENERGY_WALL') {
          const cc = map.cellCenterWorld(c, r);
          events.emit({
            type: 'BULLET_BOUNCED',
            x: cc.x,
            y: cc.y,
            tileType: 'ENERGY_WALL',
          });
        }
      }
    }

    if (hitBase && base.alive) {
      this.destroyBase(base, events, resultState);
    }

    // 2. Damage opposing tanks overlapping the 3x3 blast box (piercing frontal armor!)
    const blastLeft = (impactCol - 1) * HALF_TILE_SIZE;
    const blastTop = (impactRow - 1) * HALF_TILE_SIZE;
    const blastSize = 3 * HALF_TILE_SIZE;

    for (const tank of tanks) {
      if (!tank.alive) continue;
      if (tank.team === p.ownerTeam) {
        if (
          tank.team === 'ENEMY' ||
          !options.friendlyFireBullets ||
          tank.id === p.ownerId
        ) {
          continue;
        }
      }

      const isHit =
        tank === directHitTank ||
        rectsOverlap(
          tank.x,
          tank.y,
          tank.width,
          tank.height,
          blastLeft,
          blastTop,
          blastSize,
          blastSize,
        );

      if (isHit) {
        this.applyProjectileDamageToTank(
          tank,
          p.damage,
          p.ownerPlayerId,
          center.x,
          center.y,
          events,
          destroyedTanks,
        );
      }
    }

    // 3. Detonate/clear any Mine (of either team) inside the blast radius (GDD 5.3)
    if (mines.length > 0) {
      const minesToDetonate: Mine[] = [];
      for (const mine of mines) {
        if (!mine.alive) continue;
        const inGridBlast =
          Math.abs(mine.col - impactCol) <= 1 && Math.abs(mine.row - impactRow) <= 1;
        const inWorldBlast =
          Math.hypot(mine.x - center.x, mine.y - center.y) <= blastRadiusPx + mine.radius;
        if (inGridBlast || inWorldBlast) {
          minesToDetonate.push(mine);
        }
      }
      if (minesToDetonate.length > 0) {
        this.detonateMines(
          minesToDetonate,
          mines,
          map,
          base,
          tanks,
          events,
          destroyedTanks,
          resultState,
          p.ownerPlayerId,
        );
      }
    }
  }

  /**
   * Iteratively detonates mines and any chain-triggered mines within blast radius.
   * Marks each mine `alive = false` before exploring neighbors so recursion/loops always terminate.
   */
  private detonateMines(
    initialMines: readonly Mine[],
    allMines: Mine[],
    map: TileMap,
    base: BaseEagle,
    tanks: readonly Tank[],
    events: EventQueue,
    destroyedTanks: Array<{ tank: Tank; killerPlayerId: PlayerId | null }>,
    resultState: { baseDestroyed: boolean },
    fallbackKillerPlayerId: PlayerId | null,
  ): void {
    const queue: Mine[] = [...initialMines];

    while (queue.length > 0) {
      const mine = queue.shift()!;
      if (!mine.alive) continue;

      mine.alive = false;
      mine.detected = true;

      const radiusPx = mine.getBlastRadiusPx();
      events.emit({
        type: 'MINE_DETONATED',
        mineId: mine.id,
        kind: mine.kind,
        x: mine.x,
        y: mine.y,
        radiusPx,
      });
      events.emit({
        type: 'EXPLOSION',
        kind: mine.kind,
        x: mine.x,
        y: mine.y,
        radiusPx,
      });

      // 1. Tile destruction by mine tier (NEVER breaks ENERGY_WALL)
      const canBreakBrick = mine.canBreakBrick();
      const canBreakReinforced = mine.canBreakReinforced();
      const canBreakSteel = mine.canBreakSteel();
      if (canBreakBrick || canBreakReinforced || canBreakSteel) {
        let hitBase = false;
        const rHalf = mine.blastRadiusHalfTiles;
        for (let dr = -rHalf; dr <= rHalf; dr++) {
          for (let dc = -rHalf; dc <= rHalf; dc++) {
            const c = mine.col + dc;
            const r = mine.row + dr;
            const hit = map.applyExplosionDamageToCell(
              c,
              r,
              canBreakBrick,
              canBreakReinforced,
              canBreakSteel,
            );
            if (hit.outcome === 'DESTROYED') {
              const cc = map.cellCenterWorld(c, r);
              events.emit({
                type: 'TILE_DESTROYED',
                col: c,
                row: r,
                tileType: hit.tileType,
                x: cc.x,
                y: cc.y,
              });
            } else if (hit.outcome === 'BASE_HIT') {
              hitBase = true;
            }
          }
        }
        if (hitBase && base.alive) {
          this.destroyBase(base, events, resultState);
        }
      }

      // 2. Blast damage to OPPOSING team tanks ONLY (GDD 4.2: ZERO friendly fire!)
      const halfExtent = mine.blastRadiusHalfTiles * HALF_TILE_SIZE;
      const blastLeft = mine.x - halfExtent;
      const blastTop = mine.y - halfExtent;
      const blastSize = halfExtent * 2;
      const killerPlayerId = mine.ownerPlayerId ?? fallbackKillerPlayerId;

      for (const tank of tanks) {
        if (!tank.alive || tank.team === mine.ownerTeam) continue;
        if (
          rectsOverlap(
            tank.x,
            tank.y,
            tank.width,
            tank.height,
            blastLeft,
            blastTop,
            blastSize,
            blastSize,
          )
        ) {
          this.applyProjectileDamageToTank(
            tank,
            mine.damage,
            killerPlayerId,
            mine.x,
            mine.y,
            events,
            destroyedTanks,
          );
        }
      }

      // 3. Chain-detonate nearby alive mines inside blast radius
      const chainRange = mine.blastRadiusHalfTiles;
      for (const other of allMines) {
        if (!other.alive) continue;
        if (
          Math.abs(other.col - mine.col) <= chainRange &&
          Math.abs(other.row - mine.row) <= chainRange
        ) {
          queue.push(other);
        }
      }
    }
  }

  private applyProjectileDamageToTank(
    tank: Tank,
    damage: number,
    killerPlayerId: PlayerId | null,
    hitX: number,
    hitY: number,
    events: EventQueue,
    destroyedTanks: Array<{ tank: Tank; killerPlayerId: PlayerId | null }>,
  ): void {
    const tc = tank.getCenter();
    const result = tank.applyDamage(damage);

    if (result === 'IMMUNE') {
      events.emit({
        type: 'BULLET_BOUNCED',
        x: hitX,
        y: hitY,
        tileType: 'ENERGY_WALL',
      });
    } else if (result === 'SHIELD_HIT') {
      events.emit({
        type: 'TANK_SHIELD_HIT',
        tankId: tank.id,
        team: tank.team,
        x: tc.x,
        y: tc.y,
        remainingShield: tank.shield,
      });
    } else if (result === 'DESTROYED') {
      events.emit({
        type: 'TANK_DESTROYED',
        tankId: tank.id,
        team: tank.team,
        playerId: tank.playerId,
        x: tc.x,
        y: tc.y,
      });
      destroyedTanks.push({
        tank,
        killerPlayerId,
      });
    }
  }

  private destroyBase(
    base: BaseEagle,
    events: EventQueue,
    resultState: { baseDestroyed: boolean },
  ): void {
    const bc = base.getCenter();
    events.emit({ type: 'BASE_UNDER_ATTACK', x: bc.x, y: bc.y });
    if (base.destroy()) {
      resultState.baseDestroyed = true;
      events.emit({ type: 'BASE_DESTROYED', x: bc.x, y: bc.y });
    }
  }

  private pickNearestCell(
    cells: ReadonlyArray<{ col: number; row: number }>,
    x: number,
    y: number,
    map: TileMap,
  ): { col: number; row: number } {
    let best = cells[0];
    let bestDistSq = Number.POSITIVE_INFINITY;
    for (const c of cells) {
      const center = map.cellCenterWorld(c.col, c.row);
      const dx = center.x - x;
      const dy = center.y - y;
      const dSq = dx * dx + dy * dy;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        best = c;
      }
    }
    return best;
  }

  private getOverlappedBlockingCells(
    p: Projectile,
    map: TileMap,
  ): Array<{ col: number; row: number }> {
    const r = p.radius;
    const minCol = Math.floor((p.x - r) / HALF_TILE_SIZE);
    const maxCol = Math.floor((p.x + r) / HALF_TILE_SIZE);
    const minRow = Math.floor((p.y - r) / HALF_TILE_SIZE);
    const maxRow = Math.floor((p.y + r) / HALF_TILE_SIZE);

    const hits: Array<{ col: number; row: number }> = [];
    for (let row = minRow; row <= maxRow; row++) {
      for (let col = minCol; col <= maxCol; col++) {
        if (map.inBounds(col, row) && map.doesCellBlockBullet(col, row)) {
          hits.push({ col, row });
        }
      }
    }
    return hits;
  }
}
