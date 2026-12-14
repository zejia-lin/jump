import {
  BULLET_CANCEL_DISTANCE,
  FIRE_EXPOSE_DURATION,
  HALF_TILE_SIZE,
} from '../config/constants.ts';
import { getPrimaryWeaponConfig } from '../config/weapons.ts';
import type { BaseEagle } from '../entities/BaseEagle.ts';
import { Projectile } from '../entities/Projectile.ts';
import type { Tank } from '../entities/Tank.ts';
import type { EventQueue } from '../events.ts';
import type { TileMap } from '../map/TileMap.ts';
import type { PlayerId } from '../types.ts';

export interface CombatStepOptions {
  friendlyFireBullets: boolean;
}

export interface CombatStepResult {
  destroyedTanks: Array<{ tank: Tank; killerPlayerId: PlayerId | null }>;
  baseDestroyed: boolean;
}

export class CombatSystem {
  private nextProjectileSeq = 1;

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
    let baseDestroyed = false;

    const substeps = 2;
    const subDt = dt / substeps;

    for (let stepIdx = 0; stepIdx < substeps; stepIdx++) {
      // 1. Advance alive projectiles
      for (const p of projectiles) {
        if (p.alive) {
          p.step(subDt);
        }
      }

      // 2. Bullet-vs-bullet cancellation (opposing teams)
      for (let i = 0; i < projectiles.length; i++) {
        const a = projectiles[i];
        if (!a.alive) continue;
        for (let j = i + 1; j < projectiles.length; j++) {
          const b = projectiles[j];
          if (!b.alive) continue;
          if (a.ownerTeam === b.ownerTeam) continue;

          const dx = a.x - b.x;
          const dy = a.y - b.y;
          if (dx * dx + dy * dy <= BULLET_CANCEL_DISTANCE * BULLET_CANCEL_DISTANCE) {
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

      // 3. Bullet-vs-map / tile / base collision
      for (const p of projectiles) {
        if (!p.alive) continue;

        // Out of map bounds
        if (p.x < 0 || p.y < 0 || p.x > map.width || p.y > map.height) {
          p.alive = false;
          events.emit({
            type: 'BULLET_BOUNCED',
            x: Math.max(0, Math.min(map.width, p.x)),
            y: Math.max(0, Math.min(map.height, p.y)),
            tileType: 'ENERGY_WALL',
          });
          continue;
        }

        const hitCells = this.getOverlappedBlockingCells(p, map);
        if (hitCells.length > 0) {
          p.alive = false;
          let hitBaseThisBullet = false;

          for (const { col, row } of hitCells) {
            const hit = map.applyProjectileHitToCell(col, row, p.kind, p.damage);
            const center = map.cellCenterWorld(col, row);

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
            const bc = base.getCenter();
            events.emit({ type: 'BASE_UNDER_ATTACK', x: bc.x, y: bc.y });
            if (base.destroy()) {
              baseDestroyed = true;
              events.emit({ type: 'BASE_DESTROYED', x: bc.x, y: bc.y });
            }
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
            const tc = tank.getCenter();
            const result = tank.applyDamage(p.damage);

            if (result === 'IMMUNE') {
              events.emit({
                type: 'BULLET_BOUNCED',
                x: p.x,
                y: p.y,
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
                killerPlayerId: p.ownerPlayerId,
              });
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

    return { destroyedTanks, baseDestroyed };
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
