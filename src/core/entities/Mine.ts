import {
  HALF_TILE_SIZE,
  MINE_ARM_DELAY,
  MINE_TRIGGER_RADIUS_PX,
} from '../config/constants.ts';
import { SECONDARY_WEAPON_CONFIGS } from '../config/weapons.ts';
import type { MineState, PlayerId, TankTeam } from '../types.ts';

export interface MineInitOptions {
  id: string;
  ownerId: string;
  ownerTeam: TankTeam;
  ownerPlayerId?: PlayerId | null;
  col: number;
  row: number;
  detected?: boolean;
  armTimer?: number;
}

/**
 * Unified concealed landmine (GDD v1.3 Section 5.3):
 * - 2.0 armor damage, blastRadiusHalfTiles = 1
 * - CANNOT break any wall (brick, reinforced brick, steel, or energy wall)
 * - Enemy mines remain concealed until player proximity or Mine Sweeper reveal
 */
export class Mine implements MineState {
  readonly id: string;
  readonly ownerId: string;
  readonly ownerTeam: TankTeam;
  readonly ownerPlayerId: PlayerId | null;
  readonly col: number;
  readonly row: number;
  readonly x: number;
  readonly y: number;
  readonly radius: number = MINE_TRIGGER_RADIUS_PX;
  readonly damage: number;
  readonly blastRadiusHalfTiles: number;

  detected: boolean;
  armTimer: number;
  alive = true;

  constructor(opts: MineInitOptions) {
    const cfg = SECONDARY_WEAPON_CONFIGS.MINE;
    this.id = opts.id;
    this.ownerId = opts.ownerId;
    this.ownerTeam = opts.ownerTeam;
    this.ownerPlayerId = opts.ownerPlayerId ?? null;
    this.col = opts.col;
    this.row = opts.row;
    this.x = opts.col * HALF_TILE_SIZE + HALF_TILE_SIZE / 2;
    this.y = opts.row * HALF_TILE_SIZE + HALF_TILE_SIZE / 2;
    this.damage = cfg.damage;
    this.blastRadiusHalfTiles = cfg.blastRadiusHalfTiles;
    // Player mines are always visible to players; enemy mines stay concealed until proximity detection or Mine Sweeper.
    this.detected = opts.detected ?? opts.ownerTeam === 'PLAYER';
    this.armTimer = opts.armTimer ?? MINE_ARM_DELAY;
  }

  canBreakBrick(): boolean {
    return false;
  }

  canBreakReinforced(): boolean {
    return false;
  }

  canBreakSteel(): boolean {
    return false;
  }

  getBlastRadiusPx(): number {
    return HALF_TILE_SIZE * 1.4;
  }

  toState(): MineState {
    return {
      id: this.id,
      ownerId: this.ownerId,
      ownerTeam: this.ownerTeam,
      col: this.col,
      row: this.row,
      x: this.x,
      y: this.y,
      radius: this.radius,
      damage: this.damage,
      blastRadiusHalfTiles: this.blastRadiusHalfTiles,
      detected: this.detected,
      armTimer: this.armTimer,
    };
  }
}
