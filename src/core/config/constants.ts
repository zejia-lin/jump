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

// Combat & durability (GDD 5.2)
export const PLAYER_INITIAL_LIVES = 3;
export const PLAYER_MAX_SHIELD = 3;
export const PLAYER_INITIAL_SHIELD = 2;
export const PLAYER_RESPAWN_DELAY = 1.2;
export const SPAWN_INVULNERABLE_DURATION = 3.0;
export const FIRE_EXPOSE_DURATION = 0.8;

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
export const GROUND_FIRE_DURATION = 3.5;

// M2: Concealed 3-Tier Mines (GDD 5.3)
export const MINE_DETECT_RADIUS_PX = 72;
export const MINE_TRIGGER_RADIUS_PX = 14;
export const MINE_ARM_DELAY = 0.35;
export const ENEMY_MAX_MINES = 12;
