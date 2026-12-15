export const HALF_TILE_SIZE = 16;
export const TILE_SIZE = HALF_TILE_SIZE * 2; // 32 px
export const TANK_SIZE = TILE_SIZE; // 32 x 32 px (2 x 2 half-tiles)

export const FIXED_HZ = 60;
export const FIXED_DT = 1 / FIXED_HZ;
export const MAX_FRAME_DT = 0.1;

// Corner-assist alignment tolerance (GDD 4.1: <= 0.45 half-tile, ~7.2px)
export const CORNER_ASSIST_TOLERANCE_HALF_TILES = 0.45;
export const CORNER_ASSIST_PX = HALF_TILE_SIZE * CORNER_ASSIST_TOLERANCE_HALF_TILES;

// Movement speeds (px/sec)
export const PLAYER_BASE_SPEED = 96;
export const SPEED_LEVEL_MULTIPLIERS = [1.0, 1.15, 1.3, 1.45] as const;
export const ENEMY_BASE_SPEED = 72;

// Snow inertia slide distance when releasing movement keys without SNOW_TREADS (GDD 4.1: 0.5 ~ 1.0 full tile)
export const SNOW_SLIDE_DISTANCE_PX = 24;

// Combat & durability (GDD v1.3 Section 5.2)
export const PLAYER_INITIAL_LIVES = 3;
export const PLAYER_MAX_SHIELD = 5;
export const PLAYER_INITIAL_SHIELD = 3;
export const PLAYER_RESPAWN_DELAY = 1.2;
export const SPAWN_INVULNERABLE_DURATION = 3.0;
export const FIRE_EXPOSE_DURATION = 0.8;

// Persistent Golden Eagle Base (GDD v1.3 Section 2 & 7)
export const BASE_INITIAL_LIVES = 3;
export const BASE_HIT_INVULN_DURATION = 3.0;

// Classic Powerup Durations & Drop Rules (GDD v1.3 Section 7)
export const HELMET_INVULN_DURATION = 10.0;
export const SHOVEL_FORTIFY_DURATION = 18.0;
export const SPIDER_WEB_DURATION = 10.0;
export const MINE_SWEEPER_DURATION = 15.0;
export const PICKUP_DEFAULT_TTL = 22.0;
export const MAX_TEMPORARY_PICKUPS = 10;
export const WEAPON_DROP_CHANCE = 0.4;
export const REGULAR_POWERUP_DROP_CHANCE = 0.25;
export const CAMO_DETECT_RADIUS_PX = TILE_SIZE * 2; // 64px (2 full tiles)

// Projectiles
export const PROJECTILE_RADIUS = 4;
export const BULLET_CANCEL_DISTANCE = 9;

// Tile HP
export const BRICK_HP = 1;
export const REINFORCED_BRICK_HP = 3;

// Rules
export const FRIENDLY_FIRE_BULLETS_DEFAULT = false;

// Enemy AI / spawning
export const MAX_ACTIVE_ENEMIES_DEFAULT = 4;
export const ENEMY_SPAWN_INTERVAL = 2.6;
export const ENEMY_NEAR_BASE_DISTANCE_PX = TILE_SIZE * 4;
export const SCORE_PER_ENEMY = 100;

// M2: Spreading Forest Fire & Ground Fire (GDD 3.3)
export const FIRE_BURN_DURATION = 3.5;
export const FIRE_SPREAD_DELAY = 0.55;
export const FIRE_DAMAGE_TICK = 0.4;
export const FLAME_MAX_RANGE_PX = 256;
export const FLAME_AREA_RADIUS_HALF_TILES = 1; // 3x3 half-tile (48x48px) burning zone on impact
export const GROUND_FIRE_DURATION = 4.0;

// AP_SHELL 5-layer armor pierce & red/grey wall penetration distance
export const AP_ARMOR_PIERCE_POWER = 5;
export const AP_WALL_PIERCE_BUDGET = 4; // 1.0/slice red brick (up to 4 half-tiles = 2 full blocks), 1.5/slice grey brick (up to 3 half-tiles)
export const AP_BRICK_PIERCE_COST = 1.0;
export const AP_REINFORCED_PIERCE_COST = 1.5;

// Fine-grained 2x2 sub-quadrant bitmask for BRICK & REINFORCED_BRICK (each 16x16 half-tile = four 8x8 sub-bricks)
export const SUB_TL = 1; // 0b0001
export const SUB_TR = 2; // 0b0010
export const SUB_BL = 4; // 0b0100
export const SUB_BR = 8; // 0b1000
export const SUB_TOP = SUB_TL | SUB_TR; // 0b0011
export const SUB_BOTTOM = SUB_BL | SUB_BR; // 0b1100
export const SUB_LEFT = SUB_TL | SUB_BL; // 0b0101
export const SUB_RIGHT = SUB_TR | SUB_BR; // 0b1010
export const SUB_ALL = SUB_TL | SUB_TR | SUB_BL | SUB_BR; // 0b1111 = 15

// HE_SHELL center vs splash armor damage & chassis-damaged slow effect
export const HE_CENTER_DAMAGE = 4;
export const HE_SPLASH_DAMAGE = 3;
export const HE_CENTER_RADIUS_PX = 20;
export const HE_SLOW_DURATION = 5.0;
export const HE_SLOW_SPEED_MULTIPLIER = 0.55;

// Concealed Single-Type Mines (GDD v1.3 Section 5.3)
export const MINE_DETECT_RADIUS_PX = 72;
export const MINE_TRIGGER_RADIUS_PX = 14;
export const MINE_ARM_DELAY = 0.35;
export const MINE_TELEPORT_CHANCE = 0.35;
export const ENEMY_MAX_MINES = 12;

// RAINBOW_FRAME (彩框) speed & primary firepower boost multipliers
export const RAINBOW_SPEED_MULTIPLIER = 1.25;
export const RAINBOW_FIRE_COOLDOWN_MULTIPLIER = 0.72;
export const RAINBOW_BULLET_SPEED_MULTIPLIER = 1.2;
