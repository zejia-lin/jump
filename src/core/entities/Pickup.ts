import { HALF_TILE_SIZE, TILE_SIZE } from '../config/constants.ts';
import type { PickupState, SecondaryWeaponType } from '../types.ts';

export interface PickupInitOptions {
  id: string;
  kind: SecondaryWeaponType;
  col: number;
  row: number;
  width?: number;
  height?: number;
}

export class Pickup implements PickupState {
  readonly id: string;
  readonly kind: SecondaryWeaponType;
  readonly col: number;
  readonly row: number;
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;

  constructor(opts: PickupInitOptions) {
    this.id = opts.id;
    this.kind = opts.kind;
    this.col = opts.col;
    this.row = opts.row;
    this.x = opts.col * HALF_TILE_SIZE;
    this.y = opts.row * HALF_TILE_SIZE;
    this.width = opts.width ?? TILE_SIZE;
    this.height = opts.height ?? TILE_SIZE;
  }

  getCenter(): { x: number; y: number } {
    return {
      x: this.x + this.width / 2,
      y: this.y + this.height / 2,
    };
  }

  toState(): PickupState {
    return {
      id: this.id,
      kind: this.kind,
      col: this.col,
      row: this.row,
      x: this.x,
      y: this.y,
      width: this.width,
      height: this.height,
    };
  }
}
