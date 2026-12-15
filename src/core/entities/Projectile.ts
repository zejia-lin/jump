import {
  AP_ARMOR_PIERCE_POWER,
  AP_WALL_PIERCE_BUDGET,
  PROJECTILE_RADIUS,
} from '../config/constants.ts';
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
  maxRangePx?: number;
  pierceRemaining?: number;
  armorPierceRemaining?: number;
  wallPierceRemaining?: number;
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
  readonly maxRangePx: number;

  x: number;
  y: number;
  readonly vx: number;
  readonly vy: number;
  traveledPx = 0;
  pierceRemaining: number;
  /** Remaining armor-piercing layers (starts at 5 for AP_SHELL). */
  armorPierceRemaining: number;
  /** Remaining wall penetration budget across red/grey brick slices (starts at 4 for AP_SHELL). */
  wallPierceRemaining: number;
  /** Prevents a piercing shell from hitting the same tank twice across consecutive substeps. */
  readonly hitTankIds = new Set<string>();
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
    this.maxRangePx = opts.maxRangePx ?? Number.POSITIVE_INFINITY;
    this.pierceRemaining = Math.max(0, Math.floor(opts.pierceRemaining ?? 0));
    this.armorPierceRemaining =
      opts.armorPierceRemaining ??
      (opts.kind === 'AP_SHELL' ? AP_ARMOR_PIERCE_POWER : 0);
    this.wallPierceRemaining =
      opts.wallPierceRemaining ??
      (opts.kind === 'AP_SHELL' ? AP_WALL_PIERCE_BUDGET : 0);

    const { dx, dy } = directionToVector(opts.direction);
    this.vx = dx * opts.speed;
    this.vy = dy * opts.speed;
  }

  step(dt: number): void {
    const dx = this.vx * dt;
    const dy = this.vy * dt;
    this.x += dx;
    this.y += dy;
    this.traveledPx += Math.hypot(dx, dy);
  }

  hasReachedMaxRange(): boolean {
    return this.traveledPx >= this.maxRangePx;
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
      armorPierceRemaining: this.kind === 'AP_SHELL' ? this.armorPierceRemaining : undefined,
    };
  }
}
