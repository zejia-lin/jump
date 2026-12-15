/**
 * Shared 3D simulation constants & right-handed coordinate helpers.
 * Zero DOM / Three.js dependencies.
 *
 * Coordinate system (Three.js right-handed, Y-up):
 * - X: East (+X), Z: South (+Z), Y: Up (+Y)
 * - Grid (col, row) maps to world center:
 *     x = (col + 0.5) * CELL_SIZE
 *     z = (row + 0.5) * CELL_SIZE
 * - Yaw convention matching Three.js Object3D.rotation.y:
 *     yaw = 0       -> North (0, -1)
 *     yaw = +PI/2   -> West  (-1, 0)
 *     yaw = -PI/2   -> East  (+1, 0)
 *     yaw = PI      -> South (0, +1)
 */

export const FIXED_DT = 1 / 60;
export const CELL_SIZE = 1.5; // 1 logical half-tile = 1.5m; 2-cell maze lane = 3.0m
export const WALL_HEIGHT = 2.4; // Full 2-layer wall height (lower 0..1.2m, upper 1.2..2.4m)
export const HALF_WALL_HEIGHT = WALL_HEIGHT * 0.5; // 1.2m waist-high cover!
export const SUB_VOXEL_SIZE = CELL_SIZE * 0.5; // 0.75m per sub-voxel cube width/depth

export const TANK_RADIUS = 0.98; // 1.96m collision diameter inside 3.0m maze lane (~1.53x smooth clearance)
export const TANK_HULL_HEIGHT = 1.05;
export const TANK_TURRET_Y = 1.32; // Muzzle sits above 1.2m half-wall so you can shoot over waist-high cover!
export const TANK_MUZZLE_OFFSET = 1.55;

export const PLAYER_MAX_SHIELD = 5;
export const PLAYER_START_LIVES = 3;
export const BASE_START_LIVES = 2;
export const PLAYER_RESPAWN_DELAY = 1.6;
export const PLAYER_SPAWN_INVULN = 3.0;

// Movement speeds (meters/sec) & turning rates (rad/sec)
export const PLAYER_BASE_SPEED = 10.2;
export const PLAYER_REVERSE_FACTOR = 0.74;
export const PLAYER_HULL_TURN_RATE = 4.6; // rad/s smooth hull rotation
export const PLAYER_TURRET_TURN_RATE = 5.4; // rad/s (~310 deg/s responsive turret tracking)
export const PLAYER_PITCH_MIN = -0.14; // ~-8 deg
export const PLAYER_PITCH_MAX = 0.32; // ~+18 deg
export const SNOW_ACCEL_FACTOR = 2.4; // low-friction drift on snow
export const NORMAL_ACCEL_FACTOR = 14.0;

export const RAINBOW_SPEED_MULTIPLIER = 1.25;
export const RAINBOW_FIRE_COOLDOWN_MULTIPLIER = 0.72;
export const RAINBOW_BULLET_SPEED_MULTIPLIER = 1.2;

// Primary weapon levels (hold-to-fire continuous)
export const PRIMARY_COOLDOWNS = [0.34, 0.27, 0.22, 0.18] as const;
export const PRIMARY_BULLET_SPEEDS = [34, 39, 44, 49] as const;
export const PRIMARY_MAX_ACTIVE = [4, 5, 6, 7] as const;

// Secondary weapon specs (3D M1+ ready)
export const MG_COOLDOWN = 0.085;
export const MG_BULLET_SPEED = 56;
export const MG_DAMAGE = 0.5;
export const MG_MAX_AMMO = 100;

export const AP_COOLDOWN = 0.88;
export const AP_BULLET_SPEED = 30;
export const AP_MAX_AMMO = 20;

export const HE_COOLDOWN = 0.68;
export const HE_BULLET_SPEED = 33;
export const HE_SPLASH_RADIUS = 3.2;
export const HE_MAX_AMMO = 15;

export const FLAME_COOLDOWN = 0.42;
export const FLAME_BULLET_SPEED = 24;
export const FLAME_MAX_RANGE = 14;
export const FLAME_MAX_AMMO = 25;

// M2: Unified concealed 3D mines, powerup durations & speed tiers
export const MINE_COOLDOWN = 0.55;
export const MINE_MAX_AMMO = 50;
export const MINE_DAMAGE = 2.0;
export const MINE_TRIGGER_RADIUS = 1.45;
export const MINE_DETECT_RADIUS = 7.2;
export const MINE_CHAIN_RADIUS = 3.6;
export const MINE_ARM_DELAY = 0.45;
export const MINE_TELEPORT_CHANCE = 0.35;
export const MINE_LAUNCH_DURATION = 0.72;
export const MINE_LAUNCH_PEAK_Y = 6.5;
export const ENEMY_MAX_MINES = 8;

export const PICKUP_RADIUS = 1.35;
export const PICKUP_DEFAULT_TTL = 22.0;
export const SPIDER_WEB_DURATION = 10.0;
export const HELMET_DURATION = 10.0;
export const SHOVEL_DURATION = 18.0;
export const SPEED_LEVEL_MULTIPLIERS = [1.0, 1.14, 1.28, 1.42] as const;

// 2x2x2 Sub-voxel bitmask constants (bits 0..3 = lower layer, bits 4..7 = upper layer)
export const SUB_L_TL = 1 << 0; // dx=0, dz=0, lower
export const SUB_L_TR = 1 << 1; // dx=1, dz=0, lower
export const SUB_L_BL = 1 << 2; // dx=0, dz=1, lower
export const SUB_L_BR = 1 << 3; // dx=1, dz=1, lower
export const SUB_U_TL = 1 << 4; // dx=0, dz=0, upper
export const SUB_U_TR = 1 << 5; // dx=1, dz=0, upper
export const SUB_U_BL = 1 << 6; // dx=0, dz=1, upper
export const SUB_U_BR = 1 << 7; // dx=1, dz=1, upper
export const SUB_LOWER_MASK = SUB_L_TL | SUB_L_TR | SUB_L_BL | SUB_L_BR;
export const SUB_UPPER_MASK = SUB_U_TL | SUB_U_TR | SUB_U_BL | SUB_U_BR;
export const SUB_ALL_8 = 0xff;

export const ENEMY_SPAWN_INTERVAL = 2.4;
export const ENEMY_COLOR_VARIANT_COUNT = 6;
export const ENEMY_NEAR_BASE_RADIUS = 14.0;

/** Returns unit horizontal forward vector for Three.js `rotation.y = yaw`. */
export function yawToForward(yaw: number): { x: number; z: number } {
  return { x: -Math.sin(yaw), z: -Math.cos(yaw) };
}

/** Returns right-hand unit vector perpendicular to yaw (+X when yaw = 0). */
export function yawToRight(yaw: number): { x: number; z: number } {
  return { x: Math.cos(yaw), z: -Math.sin(yaw) };
}

/** Converts horizontal direction vector (dx, dz) into Three.js `rotation.y` yaw. */
export function forwardToYaw(dx: number, dz: number): number {
  return Math.atan2(-dx, -dz);
}

/** Wraps an angle in radians into (-PI, PI]. */
export function normalizeAngle(angle: number): number {
  let a = angle;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a <= -Math.PI) a += Math.PI * 2;
  return a;
}

/** Smoothly rotates `current` toward `target` by at most `maxStep` radians. */
export function rotateToward(current: number, target: number, maxStep: number): number {
  const diff = normalizeAngle(target - current);
  if (Math.abs(diff) <= maxStep) {
    return normalizeAngle(target);
  }
  return normalizeAngle(current + Math.sign(diff) * maxStep);
}

export function subVoxelIndex(dx: 0 | 1, dz: 0 | 1, layer: 0 | 1): number {
  return layer * 4 + dz * 2 + dx;
}
