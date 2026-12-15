import {
  ENEMY_BASE_SPEED,
  HE_SLOW_SPEED_MULTIPLIER,
  PLAYER_BASE_SPEED,
  PLAYER_INITIAL_LIVES,
  PLAYER_INITIAL_SHIELD,
  PLAYER_MAX_SHIELD,
  RAINBOW_SPEED_MULTIPLIER,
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
  isElite?: boolean;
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

export type TankDamageOutcome =
  | 'IMMUNE'
  | 'EQUIPMENT_DROPPED'
  | 'SHIELD_HIT'
  | 'DESTROYED';

export interface TankDamageResult {
  outcome: TankDamageOutcome;
  droppedEquipment: EquipmentType | null;
}

export class Tank {
  readonly id: string;
  readonly team: TankTeam;
  readonly playerId: PlayerId | null;
  readonly enemyType: EnemyType | null;
  readonly colorVariant: number;
  readonly isElite: boolean;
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
  webbedTimer = 0;
  /** Remaining chassis-damaged slow duration inflicted by HE_SHELL (seconds). */
  slowedTimer = 0;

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
    this.isElite = opts.isElite ?? false;
    this.x = opts.x;
    this.y = opts.y;
    this.spawnX = opts.x;
    this.spawnY = opts.y;
    this.direction = opts.direction ?? (opts.team === 'PLAYER' ? 'UP' : 'DOWN');
    this.lives = opts.lives ?? (opts.team === 'PLAYER' ? PLAYER_INITIAL_LIVES : 1);
    this.maxShield = opts.maxShield ?? PLAYER_MAX_SHIELD;
    const defaultShield = opts.team === 'PLAYER' ? PLAYER_INITIAL_SHIELD : 0;
    const rawShield = opts.shield ?? defaultShield;
    this.shield = Math.min(this.maxShield, Math.max(0, Math.round(rawShield * 2) / 2));
    this.invulnerableTimer =
      opts.invulnerableTimer ?? (opts.team === 'PLAYER' ? SPAWN_INVULNERABLE_DURATION : 0);
    this.primaryLevel = Math.max(0, Math.min(3, opts.primaryLevel ?? 0));
    this.speedLevel = Math.max(0, Math.min(3, opts.speedLevel ?? 0));
    this.secondary = opts.secondary ? { ...opts.secondary } : null;
    this.equipment = opts.equipment ?? null;
  }

  /**
   * GDD v1.3 enemy speed ordering:
   * RAPID (1.42x) > ASSAULT (1.20x) > STANDARD (1.00x) > MINELAYER (0.95x) > FLAME (0.76x) > DEMOLITION (0.62x) > ARMOR_PIERCING (0.50x)
   */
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
        case 'MINELAYER':
          base *= 0.95;
          break;
        case 'FLAME':
          base *= 0.76;
          break;
        case 'DEMOLITION':
          base *= 0.62;
          break;
        case 'ARMOR_PIERCING':
          base *= 0.5;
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
    const slowFactor = this.slowedTimer > 0 ? HE_SLOW_SPEED_MULTIPLIER : 1.0;
    const rainbowFactor =
      this.equipment === 'RAINBOW_FRAME' ? RAINBOW_SPEED_MULTIPLIER : 1.0;
    return base * SPEED_LEVEL_MULTIPLIERS[clampedLevel] * slowFactor * rainbowFactor;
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
   * GDD v1.3 Section 5.3 secondary weapon carry rule:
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

  /**
   * AMMO_CRATE refill rule (GDD v1.3 Section 5.3 & 7):
   * - Refills currently retained secondary weapon by +50% of its maxAmmo (capped at maxAmmo).
   * - If secondary is null, grants MACHINE_GUN with +50% maxAmmo.
   */
  refillSecondaryAmmo(ratio = 0.5): void {
    if (this.secondary) {
      const add = Math.ceil(this.secondary.maxAmmo * ratio);
      this.secondary = {
        ...this.secondary,
        ammo: Math.min(this.secondary.maxAmmo, this.secondary.ammo + add),
      };
      return;
    }
    const cfg = SECONDARY_WEAPON_CONFIGS.MACHINE_GUN;
    const add = Math.ceil(cfg.maxAmmo * ratio);
    this.secondary = {
      type: 'MACHINE_GUN',
      ammo: Math.min(cfg.maxAmmo, add),
      maxAmmo: cfg.maxAmmo,
    };
  }

  /**
   * GDD v1.3 3-layer protection model (symmetric for BOTH players and enemies):
   * 1. Invulnerability blocks ALL damage (including AP_SHELL).
   * 2. At `shield <= 0`: worn equipment CANNOT absorb attacks — tank is destroyed immediately
   *    with ZERO equipment drop (prevents 0-armor grunts from flooding the map with gear).
   * 3. When `shield > 0`:
   *    - AP_SHELL (`instantKill: true`) bypasses BOTH equipment shield AND all 5 armor bars for a 1-hit kill,
   *      detaching any worn equipment so caller re-spawns it on the map.
   *    - Weakened AP_SHELL (`bypassEquipment: true`) bypasses equipment (detaching it) and strips `shield`.
   *    - Normal / HE / Flame / Fire / Mine hits: any worn equipment acts as 1 outer shield layer,
   *      absorbs the hit, pops off (re-spawning on the map), and leaves `shield` untouched!
   *    - Otherwise armor bars (`shield`, 0.5 step precision up to 5) absorb damage.
   */
  applyDamage(
    damage: number,
    opts?: { instantKill?: boolean; bypassEquipment?: boolean },
  ): TankDamageResult {
    if (!this.alive || this.invulnerableTimer > 0) {
      return { outcome: 'IMMUNE', droppedEquipment: null };
    }

    // Rule: 0-armor tank cannot block attacks with equipment and drops NO equipment on death.
    if (this.shield <= 0) {
      this.equipment = null;
      this.shield = 0;
      this.alive = false;
      this.moving = false;
      this.sliding = false;
      this.slideRemainingPx = 0;
      this.slideDirection = null;
      this.fireDamageTimer = 0;
      this.webbedTimer = 0;
      this.slowedTimer = 0;
      return { outcome: 'DESTROYED', droppedEquipment: null };
    }

    if (opts?.instantKill) {
      const dropped = this.equipment;
      this.equipment = null;
      this.shield = 0;
      this.alive = false;
      this.moving = false;
      this.sliding = false;
      this.slideRemainingPx = 0;
      this.slideDirection = null;
      this.fireDamageTimer = 0;
      this.webbedTimer = 0;
      this.slowedTimer = 0;
      return { outcome: 'DESTROYED', droppedEquipment: dropped };
    }

    if (opts?.bypassEquipment) {
      const dropped = this.equipment;
      this.equipment = null;
      const effectiveDamage = Math.max(0.5, damage);
      this.shield = Math.max(
        0,
        Math.round((this.shield - effectiveDamage) * 2) / 2,
      );
      return { outcome: 'SHIELD_HIT', droppedEquipment: dropped };
    }

    if (this.equipment !== null) {
      const dropped = this.equipment;
      this.equipment = null;
      return { outcome: 'EQUIPMENT_DROPPED', droppedEquipment: dropped };
    }

    const effectiveDamage = Math.max(0.5, damage);
    this.shield = Math.max(
      0,
      Math.round((this.shield - effectiveDamage) * 2) / 2,
    );
    return { outcome: 'SHIELD_HIT', droppedEquipment: null };
  }

  /**
   * GDD v1.3 Section 5.5 death & respawn penalty:
   * - 3s invulnerability
   * - primaryLevel -1 (min 0), speedLevel -1 (min 0)
   * - secondary ammo halved (retains secondary.type even when halved to 0!)
   * - equipment dropped (returned so caller can re-drop on map)
   */
  respawnAtOrigin(): EquipmentType | null {
    const droppedEquipment = this.equipment;
    this.equipment = null;
    this.primaryLevel = Math.max(0, this.primaryLevel - 1);
    this.speedLevel = Math.max(0, this.speedLevel - 1);
    if (this.secondary) {
      const halved = Math.floor(this.secondary.ammo / 2);
      this.secondary = { ...this.secondary, ammo: halved };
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
    this.webbedTimer = 0;
    this.slowedTimer = 0;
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
    if (this.webbedTimer > 0) {
      this.webbedTimer = Math.max(0, this.webbedTimer - dt);
    }
    if (this.slowedTimer > 0) {
      this.slowedTimer = Math.max(0, this.slowedTimer - dt);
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
      isElite: this.isElite,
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
      webbedTimer: this.webbedTimer,
      slowedTimer: this.slowedTimer,
      primaryLevel: this.primaryLevel,
      speedLevel: this.speedLevel,
      secondary: this.secondary ? { ...this.secondary } : null,
      equipment: this.equipment,
      inForest: this.inForest,
      fireExposeTimer: this.fireExposeTimer,
    };
  }
}
