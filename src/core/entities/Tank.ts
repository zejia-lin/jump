import {
  ENEMY_BASE_SPEED,
  PLAYER_BASE_SPEED,
  PLAYER_INITIAL_LIVES,
  PLAYER_INITIAL_SHIELD,
  PLAYER_MAX_SHIELD,
  SPAWN_INVULNERABLE_DURATION,
  SPEED_LEVEL_MULTIPLIERS,
  TANK_SIZE,
} from '../config/constants.ts';
import { SECONDARY_WEAPON_CONFIGS } from '../config/weapons.ts';
import type {
  Direction,
  EnemyType,
  EquipmentType,
  PlayerId,
  SecondaryWeaponState,
  SecondaryWeaponType,
  TankState,
  TankTeam,
} from '../types.ts';

export interface TankInitOptions {
  id: string;
  team: TankTeam;
  playerId?: PlayerId | null;
  enemyType?: EnemyType | null;
  colorVariant?: number;
  x: number;
  y: number;
  direction?: Direction;
  lives?: number;
  shield?: number;
  maxShield?: number;
  invulnerableTimer?: number;
  primaryLevel?: number;
  speedLevel?: number;
  secondary?: SecondaryWeaponState | null;
  equipment?: EquipmentType | null;
}

export type TankDamageResult = 'IMMUNE' | 'SHIELD_HIT' | 'DESTROYED';

export class Tank {
  readonly id: string;
  readonly team: TankTeam;
  readonly playerId: PlayerId | null;
  readonly enemyType: EnemyType | null;
  readonly colorVariant: number;
  readonly width: number = TANK_SIZE;
  readonly height: number = TANK_SIZE;

  readonly spawnX: number;
  readonly spawnY: number;

  x: number;
  y: number;
  direction: Direction;
  alive = true;
  moving = false;
  sliding = false;
  treadFrame = 0;

  lives: number;
  respawnTimer = 0;
  shield: number;
  maxShield: number;
  invulnerableTimer: number;

  primaryLevel: number;
  speedLevel: number;
  secondary: SecondaryWeaponState | null;
  equipment: EquipmentType | null;

  inForest = false;
  fireExposeTimer = 0;
  fireCooldown = 0;
  secondaryCooldown = 0;
  fireDamageTimer = 0;

  // Snow inertia state
  slideRemainingPx = 0;
  slideDirection: Direction | null = null;
  wasOnSnow = false;

  // Basic AI timers (used only for ENEMY team)
  aiTurnTimer = 0;
  aiFireTimer = 0;
  aiSecondaryTimer = 0;

  constructor(opts: TankInitOptions) {
    this.id = opts.id;
    this.team = opts.team;
    this.playerId = opts.playerId ?? null;
    this.enemyType = opts.enemyType ?? null;
    this.colorVariant = Math.max(0, Math.floor(opts.colorVariant ?? 0));
    this.x = opts.x;
    this.y = opts.y;
    this.spawnX = opts.x;
    this.spawnY = opts.y;
    this.direction = opts.direction ?? (opts.team === 'PLAYER' ? 'UP' : 'DOWN');
    this.lives = opts.lives ?? (opts.team === 'PLAYER' ? PLAYER_INITIAL_LIVES : 1);
    this.maxShield = opts.maxShield ?? PLAYER_MAX_SHIELD;
    const defaultShield = opts.team === 'PLAYER' ? PLAYER_INITIAL_SHIELD : 0;
    this.shield = Math.min(this.maxShield, Math.max(0, opts.shield ?? defaultShield));
    this.invulnerableTimer =
      opts.invulnerableTimer ?? (opts.team === 'PLAYER' ? SPAWN_INVULNERABLE_DURATION : 0);
    this.primaryLevel = Math.max(0, Math.min(3, opts.primaryLevel ?? 0));
    this.speedLevel = Math.max(0, Math.min(3, opts.speedLevel ?? 0));
    this.secondary = opts.secondary ? { ...opts.secondary } : null;
    this.equipment = opts.equipment ?? null;
  }

  getMoveSpeed(): number {
    let base = this.team === 'PLAYER' ? PLAYER_BASE_SPEED : ENEMY_BASE_SPEED;
    if (this.team === 'ENEMY') {
      switch (this.enemyType) {
        case 'RAPID':
          base *= 1.42;
          break;
        case 'ASSAULT':
          base *= 1.2;
          break;
        case 'FLAME':
          base *= 0.98;
          break;
        case 'MINELAYER':
          base *= 0.95;
          break;
        case 'ARMOR_PIERCING':
          base *= 0.62;
          break;
        case 'DEMOLITION':
          base *= 0.58;
          break;
        case 'STANDARD':
        default:
          break;
      }
    }
    const clampedLevel = Math.max(
      0,
      Math.min(SPEED_LEVEL_MULTIPLIERS.length - 1, Math.floor(this.speedLevel)),
    );
    return base * SPEED_LEVEL_MULTIPLIERS[clampedLevel];
  }

  getCenter(): { x: number; y: number } {
    return {
      x: this.x + this.width / 2,
      y: this.y + this.height / 2,
    };
  }

  getMuzzlePosition(): { x: number; y: number } {
    const cx = this.x + this.width / 2;
    const cy = this.y + this.height / 2;
    const offset = this.width / 2 + 2;
    switch (this.direction) {
      case 'UP':
        return { x: cx, y: cy - offset };
      case 'DOWN':
        return { x: cx, y: cy + offset };
      case 'LEFT':
        return { x: cx - offset, y: cy };
      case 'RIGHT':
        return { x: cx + offset, y: cy };
    }
  }

  /**
   * GDD 5.3 secondary weapon carry rule:
   * - Single secondary slot; picking up a different type replaces the current weapon with full ammo.
   * - Picking up the same type refills ammo up to maxAmmo (never exceeding cap).
   */
  equipSecondary(type: SecondaryWeaponType, ammoGrant?: number): void {
    const cfg = SECONDARY_WEAPON_CONFIGS[type];
    const grant = Math.max(1, Math.floor(ammoGrant ?? cfg.maxAmmo));
    if (this.secondary && this.secondary.type === type) {
      this.secondary = {
        type,
        ammo: Math.min(cfg.maxAmmo, this.secondary.ammo + grant),
        maxAmmo: cfg.maxAmmo,
      };
    } else {
      this.secondary = {
        type,
        ammo: Math.min(cfg.maxAmmo, grant),
        maxAmmo: cfg.maxAmmo,
      };
    }
  }

  applyDamage(damage: number): TankDamageResult {
    if (!this.alive) {
      return 'IMMUNE';
    }
    if (this.invulnerableTimer > 0) {
      return 'IMMUNE';
    }
    if (this.shield > 0) {
      this.shield = Math.max(0, this.shield - Math.max(1, damage));
      return 'SHIELD_HIT';
    }
    // GDD 5.2: Body is 1-hit fatal when shield === 0 and not invulnerable.
    this.alive = false;
    this.moving = false;
    this.sliding = false;
    this.slideRemainingPx = 0;
    this.slideDirection = null;
    this.fireDamageTimer = 0;
    return 'DESTROYED';
  }

  /**
   * GDD 5.5 death & respawn penalty:
   * - 3s invulnerability
   * - primaryLevel -1 (min 0), speedLevel -1 (min 0)
   * - secondary ammo halved (cleared if 0)
   * - equipment dropped (returned so caller can re-drop on map in M3)
   */
  respawnAtOrigin(): EquipmentType | null {
    const droppedEquipment = this.equipment;
    this.equipment = null;
    this.primaryLevel = Math.max(0, this.primaryLevel - 1);
    this.speedLevel = Math.max(0, this.speedLevel - 1);
    if (this.secondary) {
      const halved = Math.floor(this.secondary.ammo / 2);
      if (halved <= 0) {
        this.secondary = null;
      } else {
        this.secondary = { ...this.secondary, ammo: halved };
      }
    }
    this.x = this.spawnX;
    this.y = this.spawnY;
    this.direction = 'UP';
    this.alive = true;
    this.moving = false;
    this.sliding = false;
    this.slideRemainingPx = 0;
    this.slideDirection = null;
    this.shield = 0;
    this.invulnerableTimer = SPAWN_INVULNERABLE_DURATION;
    this.respawnTimer = 0;
    this.fireCooldown = 0;
    this.secondaryCooldown = 0;
    this.fireDamageTimer = 0;
    return droppedEquipment;
  }

  tickTimers(dt: number): void {
    if (this.invulnerableTimer > 0) {
      this.invulnerableTimer = Math.max(0, this.invulnerableTimer - dt);
    }
    if (this.fireCooldown > 0) {
      this.fireCooldown = Math.max(0, this.fireCooldown - dt);
    }
    if (this.secondaryCooldown > 0) {
      this.secondaryCooldown = Math.max(0, this.secondaryCooldown - dt);
    }
    if (this.fireExposeTimer > 0) {
      this.fireExposeTimer = Math.max(0, this.fireExposeTimer - dt);
    }
  }

  toState(): TankState {
    return {
      id: this.id,
      team: this.team,
      playerId: this.playerId,
      enemyType: this.enemyType,
      colorVariant: this.colorVariant,
      x: this.x,
      y: this.y,
      width: this.width,
      height: this.height,
      direction: this.direction,
      alive: this.alive,
      moving: this.moving,
      sliding: this.sliding,
      treadFrame: this.treadFrame,
      lives: this.lives,
      respawnTimer: this.respawnTimer,
      shield: this.shield,
      maxShield: this.maxShield,
      invulnerableTimer: this.invulnerableTimer,
      primaryLevel: this.primaryLevel,
      speedLevel: this.speedLevel,
      secondary: this.secondary ? { ...this.secondary } : null,
      equipment: this.equipment,
      inForest: this.inForest,
      fireExposeTimer: this.fireExposeTimer,
    };
  }
}
