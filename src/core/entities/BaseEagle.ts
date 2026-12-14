import {
  BASE_HIT_INVULN_DURATION,
  BASE_INITIAL_LIVES,
  HALF_TILE_SIZE,
  TILE_SIZE,
} from '../config/constants.ts';
import type { BaseState } from '../types.ts';

export type BaseHitOutcome = 'IMMUNE' | 'LIFE_LOST' | 'DESTROYED';

export class BaseEagle {
  readonly gridX: number;
  readonly gridY: number;
  readonly x: number;
  readonly y: number;
  readonly width: number = TILE_SIZE;
  readonly height: number = TILE_SIZE;
  alive = true;
  lives: number;
  invulnerableTimer = 0;
  fortifiedTimer = 0;

  constructor(gridX: number, gridY: number, initialLives = BASE_INITIAL_LIVES) {
    this.gridX = gridX;
    this.gridY = gridY;
    this.x = gridX * HALF_TILE_SIZE;
    this.y = gridY * HALF_TILE_SIZE;
    this.lives = Math.max(1, Math.floor(initialLives));
  }

  getCenter(): { x: number; y: number } {
    return {
      x: this.x + this.width / 2,
      y: this.y + this.height / 2,
    };
  }

  /**
   * Advances base timers. Returns true on the tick `fortifiedTimer` expires from >0 to 0.
   */
  tickTimers(dt: number): boolean {
    if (this.invulnerableTimer > 0) {
      this.invulnerableTimer = Math.max(0, this.invulnerableTimer - dt);
    }
    if (this.fortifiedTimer > 0) {
      this.fortifiedTimer = Math.max(0, this.fortifiedTimer - dt);
      if (this.fortifiedTimer === 0) {
        return true;
      }
    }
    return false;
  }

  /**
   * GDD v1.3 persistent multi-life Golden Eagle Base hit rule:
   * - If dead or during grace invulnerability: 'IMMUNE'
   * - Decrements lives by 1; if lives > 0 sets 3s invulnerability and stays alive ('LIFE_LOST')
   * - If lives === 0 sets alive = false ('DESTROYED')
   */
  applyHit(): BaseHitOutcome {
    if (!this.alive || this.invulnerableTimer > 0) {
      return 'IMMUNE';
    }
    this.lives = Math.max(0, this.lives - 1);
    if (this.lives > 0) {
      this.invulnerableTimer = BASE_HIT_INVULN_DURATION;
      return 'LIFE_LOST';
    }
    this.alive = false;
    return 'DESTROYED';
  }

  destroy(): boolean {
    if (!this.alive) {
      return false;
    }
    this.lives = 0;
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
      lives: this.lives,
      invulnerableTimer: this.invulnerableTimer,
      fortifiedTimer: this.fortifiedTimer,
    };
  }
}
