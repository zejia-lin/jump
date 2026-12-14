import { HALF_TILE_SIZE, TILE_SIZE } from '../config/constants.ts';
import type { BaseState } from '../types.ts';

export class BaseEagle {
  readonly gridX: number;
  readonly gridY: number;
  readonly x: number;
  readonly y: number;
  readonly width: number = TILE_SIZE;
  readonly height: number = TILE_SIZE;
  alive = true;
  fortifiedTimer = 0;

  constructor(gridX: number, gridY: number) {
    this.gridX = gridX;
    this.gridY = gridY;
    this.x = gridX * HALF_TILE_SIZE;
    this.y = gridY * HALF_TILE_SIZE;
  }

  getCenter(): { x: number; y: number } {
    return {
      x: this.x + this.width / 2,
      y: this.y + this.height / 2,
    };
  }

  destroy(): boolean {
    if (!this.alive) {
      return false;
    }
    this.alive = false;
    return true;
  }

  containsPoint(px: number, py: number): boolean {
    return (
      px >= this.x &&
      px <= this.x + this.width &&
      py >= this.y &&
      py <= this.y + this.height
    );
  }

  toState(): BaseState {
    return {
      gridX: this.gridX,
      gridY: this.gridY,
      x: this.x,
      y: this.y,
      width: this.width,
      height: this.height,
      alive: this.alive,
      fortifiedTimer: this.fortifiedTimer,
    };
  }
}
