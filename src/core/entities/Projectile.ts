import { PROJECTILE_RADIUS } from '../config/constants.ts';
import type {
  Direction,
  PlayerId,
  ProjectileKind,
  ProjectileState,
  TankTeam,
} from '../types.ts';

export function directionToVector(direction: Direction): { dx: number; dy: number } {
  switch (direction) {
    case 'UP':
      return { dx: 0, dy: -1 };
    case 'DOWN':
      return { dx: 0, dy: 1 };
    case 'LEFT':
      return { dx: -1, dy: 0 };
    case 'RIGHT':
      return { dx: 1, dy: 0 };
  }
}

export interface ProjectileInitOptions {
  id: string;
  ownerId: string;
  ownerTeam: TankTeam;
  ownerPlayerId: PlayerId | null;
  kind: ProjectileKind;
  x: number;
  y: number;
  direction: Direction;
  speed: number;
  damage: number;
  powerLevel: number;
  radius?: number;
}

export class Projectile {
  readonly id: string;
  readonly ownerId: string;
  readonly ownerTeam: TankTeam;
  readonly ownerPlayerId: PlayerId | null;
  readonly kind: ProjectileKind;
  readonly direction: Direction;
  readonly speed: number;
  readonly damage: number;
  readonly powerLevel: number;
  readonly radius: number;

  x: number;
  y: number;
  readonly vx: number;
  readonly vy: number;
  alive = true;

  constructor(opts: ProjectileInitOptions) {
    this.id = opts.id;
    this.ownerId = opts.ownerId;
    this.ownerTeam = opts.ownerTeam;
    this.ownerPlayerId = opts.ownerPlayerId;
    this.kind = opts.kind;
    this.x = opts.x;
    this.y = opts.y;
    this.direction = opts.direction;
    this.speed = opts.speed;
    this.damage = opts.damage;
    this.powerLevel = opts.powerLevel;
    this.radius = opts.radius ?? PROJECTILE_RADIUS;

    const { dx, dy } = directionToVector(opts.direction);
    this.vx = dx * opts.speed;
    this.vy = dy * opts.speed;
  }

  step(dt: number): void {
    this.x += this.vx * dt;
    this.y += this.vy * dt;
  }

  toState(): ProjectileState {
    return {
      id: this.id,
      ownerId: this.ownerId,
      ownerTeam: this.ownerTeam,
      ownerPlayerId: this.ownerPlayerId,
      kind: this.kind,
      x: this.x,
      y: this.y,
      vx: this.vx,
      vy: this.vy,
      direction: this.direction,
      speed: this.speed,
      radius: this.radius,
      damage: this.damage,
      powerLevel: this.powerLevel,
    };
  }
}
