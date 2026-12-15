export type Direction = 'UP' | 'DOWN' | 'LEFT' | 'RIGHT';

export type PlayerId = 1 | 2;

export type PlayerAction =
  | 'UP'
  | 'DOWN'
  | 'LEFT'
  | 'RIGHT'
  | 'FIRE_PRIMARY'
  | 'FIRE_SECONDARY';

export interface PlayerInput {
  direction: Direction | null;
  firePrimary: boolean;
  fireSecondary: boolean;
}

export type GameInputs = Partial<Record<PlayerId, PlayerInput>>;

export type TileType =
  | 'EMPTY'
  | 'BRICK'
  | 'REINFORCED_BRICK'
  | 'STEEL'
  | 'ENERGY_WALL'
  | 'FOREST'
  | 'SCORCHED_FOREST'
  | 'RIVER'
  | 'SNOW'
  | 'BASE_EAGLE';

export interface TileCell {
  type: TileType;
  hp: number;
  maxHp: number;
  /** 4-bit 2x2 sub-quadrant bitmask (0b0001 TL, 0b0010 TR, 0b0100 BL, 0b1000 BR; 15 = intact) for fine-grained wall chipping. */
  subMask?: number;
  burning?: boolean;
}

export type EquipmentType =
  | 'AMPHIBIOUS'
  | 'SNOW_TREADS'
  | 'FRONTAL_ARMOR'
  | 'CAMOUFLAGE'
  | 'RAINBOW_FRAME';

export type SecondaryWeaponType =
  | 'MACHINE_GUN'
  | 'AP_SHELL'
  | 'HE_SHELL'
  | 'FLAME_SHELL'
  | 'MINE';

export type PowerupType =
  | 'UPGRADE_PRIMARY'
  | 'UPGRADE_SPEED'
  | 'ARMOR_UP'
  | 'SUPER_STAR'
  | 'AMMO_CRATE'
  | 'HELMET'
  | 'SHOVEL'
  | 'GOLDEN_EAGLE'
  | 'SPIDER_WEB'
  | 'GRENADE'
  | 'EXTRA_LIFE'
  | 'FIRE_EXTINGUISHER'
  | 'MINE_SWEEPER'
  | 'SCORE_200'
  | 'SCORE_500'
  | 'SCORE_1000'
  | 'SCORE_2000';

export type PickupCategory = 'WEAPON' | 'POWERUP' | 'EQUIPMENT';

export type PickupKind = SecondaryWeaponType | PowerupType | EquipmentType;

export interface MineState {
  id: string;
  ownerId: string;
  ownerTeam: TankTeam;
  col: number;
  row: number;
  x: number;
  y: number;
  radius: number;
  damage: number;
  blastRadiusHalfTiles: number;
  /** Enemy mines stay concealed until a player approaches within proximity radius or Mine Sweeper is active. */
  detected: boolean;
  armTimer: number;
}

export interface FireZoneState {
  id: string;
  col: number;
  row: number;
  x: number;
  y: number;
  remaining: number;
  duration: number;
  isForestFire: boolean;
}

export interface PickupState {
  id: string;
  kind: PickupKind;
  category: PickupCategory;
  col: number;
  row: number;
  x: number;
  y: number;
  width: number;
  height: number;
  /** Remaining lifetime in seconds; null for persistent demo/equipment crates. */
  ttl: number | null;
}

export interface SecondaryWeaponState {
  type: SecondaryWeaponType;
  ammo: number;
  maxAmmo: number;
}

export type TankTeam = 'PLAYER' | 'ENEMY';

export type EnemyType =
  | 'STANDARD'
  | 'RAPID'
  | 'ASSAULT'
  | 'FLAME'
  | 'DEMOLITION'
  | 'ARMOR_PIERCING'
  | 'MINELAYER';

export interface TankState {
  id: string;
  team: TankTeam;
  playerId: PlayerId | null;
  enemyType: EnemyType | null;
  colorVariant: number;
  isElite: boolean;
  x: number;
  y: number;
  width: number;
  height: number;
  direction: Direction;
  alive: boolean;
  moving: boolean;
  sliding: boolean;
  treadFrame: number;
  lives: number;
  respawnTimer: number;
  /** Armor / shield layers (supports 0.5 increments up to maxShield = 5). */
  shield: number;
  maxShield: number;
  invulnerableTimer: number;
  webbedTimer: number;
  /** Remaining chassis-damaged slow timer inflicted by HE_SHELL blast (0 = normal speed). */
  slowedTimer: number;
  primaryLevel: number;
  speedLevel: number;
  secondary: SecondaryWeaponState | null;
  equipment: EquipmentType | null;
  inForest: boolean;
  fireExposeTimer: number;
}

export type ProjectileKind =
  | 'PRIMARY'
  | 'MACHINE_GUN'
  | 'AP_SHELL'
  | 'HE_SHELL'
  | 'FLAME_SHELL';

export interface ProjectileState {
  id: string;
  ownerId: string;
  ownerTeam: TankTeam;
  ownerPlayerId: PlayerId | null;
  kind: ProjectileKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  direction: Direction;
  speed: number;
  radius: number;
  damage: number;
  powerLevel: number;
  /** Remaining armor-piercing layers for AP_SHELL (starts at 5, decrements as it skewers targets). */
  armorPierceRemaining?: number;
}

export interface BaseState {
  gridX: number;
  gridY: number;
  x: number;
  y: number;
  width: number;
  height: number;
  alive: boolean;
  /** Persistent across stages; Golden Eagle pickup grants +1 base life. */
  lives: number;
  /** Brief grace invulnerability after losing a base life. */
  invulnerableTimer: number;
  fortifiedTimer: number;
}

export type GameMode = '1P' | '2P';

export type GameStatus =
  | 'MENU'
  | 'PLAYING'
  | 'PAUSED'
  | 'STAGE_CLEAR'
  | 'GAME_OVER';

export type GameOverReason = 'BASE_DESTROYED' | 'PLAYERS_ELIMINATED';

export interface LevelSummary {
  id: string;
  index: number;
  name: string;
  description: string;
  cols: number;
  rows: number;
  totalEnemies: number;
}

export interface TileMapSnapshot {
  cols: number;
  rows: number;
  halfTileSize: number;
  tileSize: number;
  width: number;
  height: number;
  cells: readonly TileCell[];
}

export interface GameSnapshot {
  tick: number;
  elapsedSeconds: number;
  mode: GameMode;
  status: GameStatus;
  levelIndex: number;
  levelId: string;
  levelName: string;
  map: TileMapSnapshot;
  base: BaseState;
  players: readonly TankState[];
  enemies: readonly TankState[];
  projectiles: readonly ProjectileState[];
  mines: readonly MineState[];
  fireZones: readonly FireZoneState[];
  pickups: readonly PickupState[];
  spiderWebTimer: number;
  mineRevealTimer: number;
  remainingEnemySpawns: number;
  enemiesAlive: number;
  totalEnemies: number;
  score: Record<PlayerId, number>;
  gameOverReason: GameOverReason | null;
}

export type GameEvent =
  | {
      type: 'TANK_FIRED';
      tankId: string;
      team: TankTeam;
      kind: ProjectileKind;
      x: number;
      y: number;
      direction: Direction;
    }
  | {
      type: 'TANK_SPAWNED';
      tankId: string;
      team: TankTeam;
      x: number;
      y: number;
    }
  | {
      type: 'TANK_SHIELD_HIT';
      tankId: string;
      team: TankTeam;
      x: number;
      y: number;
      remainingShield: number;
    }
  | {
      type: 'TANK_DESTROYED';
      tankId: string;
      team: TankTeam;
      playerId: PlayerId | null;
      x: number;
      y: number;
    }
  | {
      type: 'TANK_TELEPORTED';
      tankId: string;
      team: TankTeam;
      fromX: number;
      fromY: number;
      toX: number;
      toY: number;
    }
  | {
      type: 'TILE_DAMAGED';
      col: number;
      row: number;
      tileType: TileType;
      remainingHp: number;
      x: number;
      y: number;
    }
  | {
      type: 'TILE_DESTROYED';
      col: number;
      row: number;
      tileType: TileType;
      x: number;
      y: number;
    }
  | {
      type: 'BULLET_BOUNCED';
      x: number;
      y: number;
      tileType: TileType;
    }
  | {
      type: 'BULLET_CANCELLED';
      x: number;
      y: number;
    }
  | {
      type: 'BASE_UNDER_ATTACK';
      x: number;
      y: number;
    }
  | {
      type: 'BASE_LIFE_LOST';
      remainingLives: number;
      x: number;
      y: number;
    }
  | {
      type: 'BASE_LIFE_GAINED';
      lives: number;
      x: number;
      y: number;
    }
  | {
      type: 'BASE_DESTROYED';
      x: number;
      y: number;
    }
  | {
      type: 'BASE_FORTIFIED';
      durationSec: number;
      x: number;
      y: number;
    }
  | {
      type: 'ENEMY_NEAR_BASE';
      tankId: string;
      x: number;
      y: number;
    }
  | {
      type: 'MINE_PLACED';
      mineId: string;
      ownerTeam: TankTeam;
      x: number;
      y: number;
    }
  | {
      type: 'MINE_DETECTED';
      mineId: string;
      x: number;
      y: number;
    }
  | {
      type: 'MINE_DETONATED';
      mineId: string;
      x: number;
      y: number;
      radiusPx: number;
    }
  | {
      type: 'EXPLOSION';
      kind: 'HE_SHELL' | 'MINE' | 'FLAME_IMPACT' | 'GRENADE';
      x: number;
      y: number;
      radiusPx: number;
    }
  | {
      type: 'FOREST_IGNITED';
      col: number;
      row: number;
      x: number;
      y: number;
    }
  | {
      type: 'FOREST_SCORCHED';
      col: number;
      row: number;
      x: number;
      y: number;
    }
  | {
      type: 'ARMOR_BLOCKED';
      tankId: string;
      x: number;
      y: number;
    }
  | {
      type: 'EQUIPMENT_DROPPED';
      equipment: EquipmentType;
      fromTankId: string;
      x: number;
      y: number;
    }
  | {
      type: 'PICKUP_SPAWNED';
      pickupId: string;
      kind: PickupKind;
      category: PickupCategory;
      x: number;
      y: number;
    }
  | {
      type: 'PICKUP_COLLECTED';
      pickupId: string;
      kind: PickupKind;
      category: PickupCategory;
      collectorTeam: TankTeam;
      playerId: PlayerId | null;
      x: number;
      y: number;
    }
  | {
      type: 'TANK_SLOWED';
      tankId: string;
      team: TankTeam;
      x: number;
      y: number;
      durationSec: number;
    }
  | {
      type: 'SPIDER_WEB_CAST';
      durationSec: number;
    }
  | {
      type: 'GRENADE_BLAST';
      destroyedCount: number;
      x: number;
      y: number;
    }
  | {
      type: 'FIRE_EXTINGUISHED';
      clearedCount: number;
    }
  | {
      type: 'MINE_SWEEPER_ACTIVATED';
      durationSec: number;
      revealedCount: number;
    }
  | {
      type: 'STAGE_CLEAR';
      levelIndex: number;
    }
  | {
      type: 'GAME_OVER';
      reason: GameOverReason;
    };

export interface IRenderer {
  render(snapshot: GameSnapshot, events: readonly GameEvent[], dt: number): void;
  resize?(width: number, height: number): void;
  dispose?(): void;
}
