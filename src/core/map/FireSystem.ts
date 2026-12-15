import {
  FIRE_BURN_DURATION,
  FIRE_DAMAGE_TICK,
  FIRE_SPREAD_DELAY,
  GROUND_FIRE_DURATION,
  HALF_TILE_SIZE,
} from '../config/constants.ts';
import type { BaseEagle } from '../entities/BaseEagle.ts';
import type { Tank } from '../entities/Tank.ts';
import type { EventQueue } from '../events.ts';
import { rectsOverlap } from '../systems/MovementSystem.ts';
import type { EquipmentType, FireZoneState, PlayerId } from '../types.ts';
import type { TileMap } from './TileMap.ts';

interface ActiveFireZone {
  id: string;
  col: number;
  row: number;
  x: number;
  y: number;
  remaining: number;
  duration: number;
  isForestFire: boolean;
  spreadTimer: number;
  hasSpread: boolean;
  ownerPlayerId: PlayerId | null;
}

export interface FireEquipmentDrop {
  equipment: EquipmentType;
  fromTankId: string;
  x: number;
  y: number;
}

export interface FireStepResult {
  destroyedTanks: Array<{ tank: Tank; killerPlayerId: PlayerId | null }>;
  equipmentDrops: FireEquipmentDrop[];
  baseHitOutcome: 'NONE' | 'LIFE_LOST' | 'DESTROYED';
  baseDestroyed: boolean;
}

const ORTHOGONAL_OFFSETS: ReadonlyArray<readonly [number, number]> = [
  [0, -1],
  [0, 1],
  [-1, 0],
  [1, 0],
];

const EPSILON = 1e-9;

function cellKey(col: number, row: number): string {
  return `${col},${row}`;
}

/**
 * Spreading Forest Fire & Continuous Burn Zone System (GDD v1.3 Section 3.3 & 4.2).
 * - Forest cells ignite for FIRE_BURN_DURATION (3.5s), spread orthogonally after FIRE_SPREAD_DELAY (0.55s),
 *   and permanently turn into SCORCHED_FOREST upon burnout (non-reignitable, breaks camouflage).
 * - Active fire deals 1 damage every FIRE_DAMAGE_TICK (0.4s) to BOTH PLAYER and ENEMY tanks.
 * - Never ignites SCORCHED_FOREST or RIVER.
 * - FIRE_EXTINGUISHER can extinguish all active fires immediately without scorching unburned forest.
 */
export class FireSystem {
  private readonly zones = new Map<string, ActiveFireZone>();
  private nextZoneSeq = 1;

  clear(): void {
    this.zones.clear();
  }

  /**
   * Extinguishes all active fires cleanly (FIRE_EXTINGUISHER powerup).
   * Resets `burning = false` on affected cells without scorching them.
   */
  extinguishAll(map: TileMap): number {
    const count = this.zones.size;
    for (const zone of this.zones.values()) {
      map.setCellBurning(zone.col, zone.row, false);
    }
    this.zones.clear();
    return count;
  }

  getActiveCount(): number {
    return this.zones.size;
  }

  hasFireAt(col: number, row: number): boolean {
    return this.zones.has(cellKey(col, row));
  }

  getStates(): FireZoneState[] {
    const out: FireZoneState[] = [];
    for (const z of this.zones.values()) {
      out.push({
        id: z.id,
        col: z.col,
        row: z.row,
        x: z.x,
        y: z.y,
        remaining: Math.max(0, z.remaining),
        duration: z.duration,
        isForestFire: z.isForestFire,
      });
    }
    return out;
  }

  /**
   * Ignites a cell (col, row).
   * - Never ignites SCORCHED_FOREST or RIVER.
   * - If cell is FOREST: starts a forest fire at (col, row) (spreads orthogonally after FIRE_SPREAD_DELAY).
   * - If cell is non-forest ground/wall: creates a ground fire zone AND immediately ignites any
   *   4-adjacent FOREST cell (GDD 3.3: "当燃烧区覆盖或邻接茂密树林格子时，将其点燃").
   */
  igniteAt(
    col: number,
    row: number,
    map: TileMap,
    events: EventQueue,
    ownerPlayerId: PlayerId | null = null,
  ): boolean {
    const cell = map.getCell(col, row);
    if (!cell) {
      return false;
    }

    // Never ignite SCORCHED_FOREST or RIVER
    if (cell.type === 'SCORCHED_FOREST' || cell.type === 'RIVER') {
      return false;
    }

    const key = cellKey(col, row);
    const center = map.cellCenterWorld(col, row);

    if (cell.type === 'FOREST') {
      return this.igniteForestCell(col, row, map, events, ownerPlayerId);
    }

    // Non-forest ground / wall / base impact
    const existing = this.zones.get(key);
    if (existing) {
      existing.remaining = Math.max(existing.remaining, GROUND_FIRE_DURATION);
    } else {
      this.zones.set(key, {
        id: `fire_${this.nextZoneSeq++}`,
        col,
        row,
        x: center.x,
        y: center.y,
        remaining: GROUND_FIRE_DURATION,
        duration: GROUND_FIRE_DURATION,
        isForestFire: false,
        spreadTimer: 0,
        hasSpread: true,
        ownerPlayerId,
      });
    }

    // Ignite any 4-adjacent dense FOREST cells touching this ground/wall burn zone
    for (const [dc, dr] of ORTHOGONAL_OFFSETS) {
      const nc = col + dc;
      const nr = row + dr;
      const neighbor = map.getCell(nc, nr);
      if (neighbor && neighbor.type === 'FOREST') {
        this.igniteForestCell(nc, nr, map, events, ownerPlayerId);
      }
    }

    return true;
  }

  /**
   * Expands a FLAME_SHELL impact into a burning area of fire (e.g. 3x3 half-tile zone)
   * that burns for GROUND_FIRE_DURATION (4.0s) dealing continuous DoT damage to any tank
   * inside, and ignites any FOREST tiles within or adjacent to the blazing area!
   * Never ignites RIVER, SCORCHED_FOREST, or ENERGY_WALL; skips BASE_EAGLE unless allowBase.
   */
  igniteArea(
    centerCol: number,
    centerRow: number,
    radiusHalfTiles: number,
    map: TileMap,
    events: EventQueue,
    ownerPlayerId: PlayerId | null = null,
    options?: { allowBase?: boolean },
  ): number {
    const r = Math.max(0, Math.floor(radiusHalfTiles));
    const allowBase = options?.allowBase ?? false;
    let count = 0;

    for (let dr = -r; dr <= r; dr++) {
      for (let dc = -r; dc <= r; dc++) {
        const c = centerCol + dc;
        const row = centerRow + dr;
        const cell = map.getCell(c, row);
        if (!cell) continue;
        if (
          cell.type === 'RIVER' ||
          cell.type === 'SCORCHED_FOREST' ||
          cell.type === 'ENERGY_WALL'
        ) {
          continue;
        }
        if (cell.type === 'BASE_EAGLE' && !allowBase) {
          continue;
        }
        if (this.igniteAt(c, row, map, events, ownerPlayerId)) {
          count++;
        }
      }
    }
    return count;
  }

  private igniteForestCell(
    col: number,
    row: number,
    map: TileMap,
    events: EventQueue,
    ownerPlayerId: PlayerId | null,
  ): boolean {
    const cell = map.getCell(col, row);
    if (!cell || cell.type !== 'FOREST') {
      return false;
    }
    const key = cellKey(col, row);
    if (this.zones.has(key)) {
      return false;
    }

    const center = map.cellCenterWorld(col, row);
    map.setCellBurning(col, row, true);
    this.zones.set(key, {
      id: `fire_${this.nextZoneSeq++}`,
      col,
      row,
      x: center.x,
      y: center.y,
      remaining: FIRE_BURN_DURATION,
      duration: FIRE_BURN_DURATION,
      isForestFire: true,
      spreadTimer: FIRE_SPREAD_DELAY,
      hasSpread: false,
      ownerPlayerId,
    });

    events.emit({
      type: 'FOREST_IGNITED',
      col,
      row,
      x: center.x,
      y: center.y,
    });

    return true;
  }

  step(
    dt: number,
    map: TileMap,
    base: BaseEagle,
    tanks: readonly Tank[],
    events: EventQueue,
  ): FireStepResult {
    const destroyedTanks: Array<{ tank: Tank; killerPlayerId: PlayerId | null }> = [];
    const equipmentDrops: FireEquipmentDrop[] = [];
    let baseHitOutcome: 'NONE' | 'LIFE_LOST' | 'DESTROYED' = 'NONE';
    let baseDestroyed = false;

    if (this.zones.size === 0) {
      for (const tank of tanks) {
        tank.fireDamageTimer = 0;
      }
      return { destroyedTanks, equipmentDrops, baseHitOutcome, baseDestroyed };
    }

    const pendingSpreads: Array<{ col: number; row: number; ownerPlayerId: PlayerId | null }> = [];
    const expiredZones: ActiveFireZone[] = [];

    // 1. Advance burn & spread timers on existing zones
    for (const zone of this.zones.values()) {
      zone.remaining -= dt;

      if (zone.isForestFire && !zone.hasSpread) {
        zone.spreadTimer -= dt;
        if (zone.spreadTimer <= EPSILON) {
          zone.hasSpread = true;
          for (const [dc, dr] of ORTHOGONAL_OFFSETS) {
            pendingSpreads.push({
              col: zone.col + dc,
              row: zone.row + dr,
              ownerPlayerId: zone.ownerPlayerId,
            });
          }
        }
      }

      if (zone.remaining <= EPSILON) {
        expiredZones.push(zone);
      }
    }

    // 2. Spread forest fire to 4-connected orthogonal FOREST neighbors
    for (const target of pendingSpreads) {
      const cell = map.getCell(target.col, target.row);
      if (cell && cell.type === 'FOREST' && !cell.burning) {
        this.igniteForestCell(target.col, target.row, map, events, target.ownerPlayerId);
      }
    }

    // 3. Expire finished fire zones & scorch burned-out forest cells
    let anyForestScorched = false;
    for (const zone of expiredZones) {
      this.zones.delete(cellKey(zone.col, zone.row));
      if (zone.isForestFire) {
        if (map.scorchForestCell(zone.col, zone.row)) {
          anyForestScorched = true;
          events.emit({
            type: 'FOREST_SCORCHED',
            col: zone.col,
            row: zone.row,
            x: zone.x,
            y: zone.y,
          });
        }
      } else {
        map.setCellBurning(zone.col, zone.row, false);
      }
    }

    if (anyForestScorched) {
      for (const tank of tanks) {
        if (tank.alive) {
          tank.inForest = map.isTankInForest(tank);
        }
      }
    }

    // 4. Base Eagle fire check (multi-life Golden Eagle aware)
    if (base.alive) {
      for (const zone of this.zones.values()) {
        const cell = map.getCell(zone.col, zone.row);
        const overlapsBase =
          (cell && cell.type === 'BASE_EAGLE') ||
          (zone.col >= base.gridX &&
            zone.col < base.gridX + 2 &&
            zone.row >= base.gridY &&
            zone.row < base.gridY + 2);
        if (overlapsBase) {
          const hitOutcome = base.applyHit();
          if (hitOutcome !== 'IMMUNE') {
            const bc = base.getCenter();
            events.emit({ type: 'BASE_UNDER_ATTACK', x: bc.x, y: bc.y });
            if (hitOutcome === 'LIFE_LOST') {
              baseHitOutcome = 'LIFE_LOST';
              events.emit({
                type: 'BASE_LIFE_LOST',
                remainingLives: base.lives,
                x: bc.x,
                y: bc.y,
              });
            } else {
              baseHitOutcome = 'DESTROYED';
              baseDestroyed = true;
              events.emit({ type: 'BASE_DESTROYED', x: bc.x, y: bc.y });
            }
          }
          break;
        }
      }
    }

    // 5. Dual-team continuous fire damage (GDD v1.3: damages BOTH PLAYER and ENEMY tanks; equipment acts as 1 shield when shield > 0)
    for (const tank of tanks) {
      if (!tank.alive) {
        tank.fireDamageTimer = 0;
        continue;
      }

      let overlappingZone: ActiveFireZone | null = null;
      for (const zone of this.zones.values()) {
        if (
          rectsOverlap(
            tank.x,
            tank.y,
            tank.width,
            tank.height,
            zone.col * HALF_TILE_SIZE,
            zone.row * HALF_TILE_SIZE,
            HALF_TILE_SIZE,
            HALF_TILE_SIZE,
          )
        ) {
          overlappingZone = zone;
          break;
        }
      }

      if (!overlappingZone) {
        tank.fireDamageTimer = 0;
        continue;
      }

      tank.fireDamageTimer += dt;
      while (tank.alive && tank.fireDamageTimer >= FIRE_DAMAGE_TICK - EPSILON) {
        tank.fireDamageTimer = Math.max(0, tank.fireDamageTimer - FIRE_DAMAGE_TICK);
        const tc = tank.getCenter();
        const result = tank.applyDamage(1);
        if (result.outcome === 'EQUIPMENT_DROPPED' && result.droppedEquipment) {
          events.emit({
            type: 'EQUIPMENT_DROPPED',
            equipment: result.droppedEquipment,
            fromTankId: tank.id,
            x: tc.x,
            y: tc.y,
          });
          equipmentDrops.push({
            equipment: result.droppedEquipment,
            fromTankId: tank.id,
            x: tc.x,
            y: tc.y,
          });
        } else if (result.outcome === 'SHIELD_HIT') {
          events.emit({
            type: 'TANK_SHIELD_HIT',
            tankId: tank.id,
            team: tank.team,
            x: tc.x,
            y: tc.y,
            remainingShield: tank.shield,
          });
        } else if (result.outcome === 'DESTROYED') {
          if (result.droppedEquipment) {
            events.emit({
              type: 'EQUIPMENT_DROPPED',
              equipment: result.droppedEquipment,
              fromTankId: tank.id,
              x: tc.x,
              y: tc.y,
            });
            equipmentDrops.push({
              equipment: result.droppedEquipment,
              fromTankId: tank.id,
              x: tc.x,
              y: tc.y,
            });
          }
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
            killerPlayerId: overlappingZone.ownerPlayerId,
          });
        }
      }
    }

    return { destroyedTanks, equipmentDrops, baseHitOutcome, baseDestroyed };
  }
}
