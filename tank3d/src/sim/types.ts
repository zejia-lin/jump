/**
 * Pure 3D simulation data contracts (Snapshot3D, Event3D, Input3D, Level3D).
 * Zero DOM / Three.js dependencies.
 */

export type TileType3D =
  | 'EMPTY'
  | 'BRICK'
  | 'REINFORCED_BRICK'
  | 'STEEL'
  | 'ENERGY_WALL'
  | 'RIVER'
  | 'FOREST'
  | 'SNOW'
  | 'BASE_EAGLE';

export type TankTeam = 'PLAYER' | 'ENEMY';

export type EnemyType3D =
  | 'STANDARD'
  | 'RAPID'
  | 'ASSAULT'
  | 'FLAME'
  | 'DEMOLITION'
  | 'ARMOR_PIERCING'
  | 'MINELAYER';

export type EquipmentType3D =
  | 'AMPHIBIOUS'
  | 'SNOW_TREADS'
  | 'FRONTAL_ARMOR'
  | 'CAMOUFLAGE'
  | 'RAINBOW_FRAME';

export type SecondaryWeaponType3D =
  | 'MACHINE_GUN'
  | 'AP_SHELL'
  | 'HE_SHELL'
  | 'FLAME_SHELL'
  | 'MINE';

export type ProjectileKind3D =
  | 'PRIMARY'
  | 'MACHINE_GUN'
  | 'AP_SHELL'
  | 'HE_SHELL'
  | 'FLAME_SHELL';

export type PowerupKind3D =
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

export type PickupKind3D =
  | 'AP_SHELL'
  | 'HE_SHELL'
  | 'FLAME_SHELL'
  | 'MINE'
  | EquipmentType3D
  | PowerupKind3D;

export type PickupCategory3D = 'WEAPON' | 'EQUIPMENT' | 'POWERUP';
export type PickupRarity3D = 'T1' | 'T2' | 'T3' | 'T4';

export type DrivingMode3D = 'CAMERA_RELATIVE' | 'TANK_STEER';
export type CameraViewMode3D = 'CHASE' | 'FIRST_PERSON';

export type GameStatus3D =
  | 'MENU'
  | 'PLAYING'
  | 'PAUSED'
  | 'STAGE_CLEAR'
  | 'GAME_OVER';

export interface PlayerIntent3D {
  /** Forward/backward input [-1, 1] (W=+1, S=-1) */
  moveForward: number;
  /** Right/left input [-1, 1] (D=+1, A=-1) */
  moveRight: number;
  /** Desired world turret yaw (rad, Three.js rotation.y) driven by mouse aim */
  aimYaw: number;
  /** Desired barrel pitch (rad, +up / -down) driven by mouse aim */
  aimPitch: number;
  /** Current camera yaw (rad) used when drivingMode === 'CAMERA_RELATIVE' */
  cameraYaw: number;
  /** Driving control mode (default: CAMERA_RELATIVE = Mode 2) */
  drivingMode: DrivingMode3D;
  /** Left mouse button held -> continuous primary fire */
  firePrimary: boolean;
  /** Right mouse button / Space held -> secondary fire */
  fireSecondary: boolean;
}

export interface GridPoint3D {
  col: number;
  row: number;
}

export interface EnemyWaveEntry3D {
  enemyType: EnemyType3D;
  shield: number;
  colorVariant: number;
  isElite: boolean;
  equipment: EquipmentType3D | null;
}

export interface InitialPickup3D {
  kind: PickupKind3D;
  col: number;
  row: number;
  ttl?: number | null;
}

export interface GroundStyle3D {
  id: string;
  label: string;
  baseColor: string;
  accentColor: string;
  detailColor: string;
  pattern: string;
  seed?: number;
}

export interface LevelDefinition3D {
  id: string;
  name: string;
  subtitle: string;
  chapter: number;
  cols: number;
  rows: number;
  grid: readonly string[];
  playerSpawn: GridPoint3D;
  baseGrid: GridPoint3D;
  enemySpawns: readonly GridPoint3D[];
  maxActiveEnemies: number;
  enemyWave: readonly EnemyWaveEntry3D[];
  initialPickups?: readonly InitialPickup3D[];
  groundStyle: GroundStyle3D;
}

export interface CellSnapshot3D {
  col: number;
  row: number;
  type: TileType3D;
  hp: number;
  maxHp: number;
  /** 8-bit 2x2x2 sub-voxel bitmask for BRICK / REINFORCED_BRICK (0xFF = full 8 sub-voxels) */
  subMask: number;
  /** Per sub-voxel HP (length 8) for crack visualization */
  subHp: readonly number[];
  burning: boolean;
  scorched: boolean;
}

export interface TankSnapshot3D {
  id: string;
  team: TankTeam;
  enemyType: EnemyType3D | null;
  colorVariant: number;
  isElite: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  hullYaw: number;
  turretYaw: number;
  barrelPitch: number;
  radius: number;
  alive: boolean;
  lives: number;
  shield: number;
  maxShield: number;
  invulnerableTimer: number;
  slowedTimer: number;
  webbedTimer: number;
  recoil: number;
  primaryLevel: number;
  speedLevel: number;
  launching: boolean;
  primaryCooldown: number;
  primaryCooldownMax: number;
  secondaryType: SecondaryWeaponType3D;
  secondaryAmmo: number;
  secondaryMaxAmmo: number;
  secondaryCooldown: number;
  secondaryCooldownMax: number;
  equipment: EquipmentType3D | null;
  inForest: boolean;
  onSnow: boolean;
  moving: boolean;
}

export interface ProjectileSnapshot3D {
  id: string;
  ownerId: string;
  team: TankTeam;
  kind: ProjectileKind3D;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  yaw: number;
  pitch: number;
}

export interface BaseEagleSnapshot3D {
  col: number;
  row: number;
  x: number;
  z: number;
  alive: boolean;
  lives: number;
  maxLives: number;
  invulnerableTimer: number;
}

export interface FireZoneSnapshot3D {
  col: number;
  row: number;
  x: number;
  z: number;
  intensity: number;
}

export interface MineSnapshot3D {
  id: string;
  ownerId: string;
  ownerTeam: TankTeam;
  x: number;
  z: number;
  revealed: boolean;
  armed: boolean;
}

export interface PickupSnapshot3D {
  id: string;
  kind: PickupKind3D;
  category: PickupCategory3D;
  rarity: PickupRarity3D;
  x: number;
  z: number;
  ttl: number | null;
  maxTtl: number | null;
}

export interface Snapshot3D {
  tick: number;
  timeSec: number;
  status: GameStatus3D;
  levelIndex: number;
  levelId: string;
  levelName: string;
  groundStyle: GroundStyle3D;
  cols: number;
  rows: number;
  worldWidth: number;
  worldDepth: number;
  /** Increments whenever any tile or sub-voxel changes so TerrainMeshPool can sync incrementally */
  mapRevision: number;
  /** Cells modified since the previous snapshot tick (empty if unchanged) */
  dirtyCells: readonly CellSnapshot3D[];
  /** Complete cell list (for initial build & radar minimap) */
  cells: readonly CellSnapshot3D[];
  player: TankSnapshot3D;
  enemies: readonly TankSnapshot3D[];
  projectiles: readonly ProjectileSnapshot3D[];
  mines: readonly MineSnapshot3D[];
  pickups: readonly PickupSnapshot3D[];
  base: BaseEagleSnapshot3D;
  fireZones: readonly FireZoneSnapshot3D[];
  spiderWebTimer: number;
  baseFortifiedTimer: number;
  remainingEnemySpawns: number;
  enemiesAlive: number;
  totalEnemies: number;
  score: number;
  gameOverReason: 'BASE_DESTROYED' | 'PLAYER_ELIMINATED' | null;
}

export type Event3D =
  | {
      type: 'TANK_FIRED';
      tankId: string;
      team: TankTeam;
      kind: ProjectileKind3D;
      x: number;
      y: number;
      z: number;
      yaw: number;
      pitch: number;
    }
  | {
      type: 'VOXEL_DAMAGED';
      col: number;
      row: number;
      subIndex: number;
      tileType: TileType3D;
      x: number;
      y: number;
      z: number;
    }
  | {
      type: 'VOXEL_DESTROYED';
      col: number;
      row: number;
      subIndex: number;
      tileType: TileType3D;
      x: number;
      y: number;
      z: number;
    }
  | {
      type: 'BULLET_BOUNCED';
      x: number;
      y: number;
      z: number;
      tileType: TileType3D;
    }
  | {
      type: 'ARMOR_BLOCKED';
      tankId: string;
      x: number;
      y: number;
      z: number;
    }
  | {
      type: 'TANK_HIT';
      tankId: string;
      team: TankTeam;
      fromX: number;
      fromZ: number;
      x: number;
      y: number;
      z: number;
      remainingShield: number;
    }
  | {
      type: 'TANK_DESTROYED';
      tankId: string;
      team: TankTeam;
      x: number;
      y: number;
      z: number;
    }
  | {
      type: 'TANK_SPAWNED';
      tankId: string;
      team: TankTeam;
      x: number;
      z: number;
    }
  | {
      type: 'EXPLOSION';
      kind: 'HE_SHELL' | 'FLAME_IMPACT' | 'TANK' | 'BASE' | 'MINE' | 'GRENADE';
      x: number;
      y: number;
      z: number;
      radius: number;
    }
  | {
      type: 'MINE_PLACED';
      mineId: string;
      ownerTeam: TankTeam;
      x: number;
      z: number;
    }
  | {
      type: 'MINE_DETECTED';
      mineId: string;
      x: number;
      z: number;
    }
  | {
      type: 'MINE_DETONATED';
      mineId: string;
      x: number;
      z: number;
    }
  | {
      type: 'TANK_LAUNCHED';
      tankId: string;
      fromX: number;
      fromZ: number;
      toX: number;
      toZ: number;
    }
  | {
      type: 'TANK_SLOWED';
      tankId: string;
      x: number;
      z: number;
    }
  | {
      type: 'PICKUP_COLLECTED';
      kind: PickupKind3D;
      category: PickupCategory3D;
      rarity: PickupRarity3D;
      byTeam: TankTeam;
      x: number;
      z: number;
    }
  | {
      type: 'EQUIPMENT_DROPPED';
      equipment: EquipmentType3D;
      x: number;
      z: number;
    }
  | {
      type: 'SPIDER_WEB_CAST';
      durationSec: number;
    }
  | {
      type: 'FIRE_EXTINGUISHED';
    }
  | {
      type: 'MINE_SWEEPER_ACTIVATED';
      clearedCount: number;
    }
  | {
      type: 'BASE_FORTIFIED';
      durationSec: number;
    }
  | {
      type: 'BASE_LIFE_GAINED';
      lives: number;
    }
  | {
      type: 'BASE_UNDER_ATTACK';
      x: number;
      z: number;
      remainingLives: number;
    }
  | {
      type: 'BASE_DESTROYED';
      x: number;
      z: number;
    }
  | {
      type: 'ENEMY_NEAR_BASE';
      tankId: string;
      x: number;
      z: number;
    }
  | {
      type: 'STAGE_CLEAR';
      levelId: string;
    }
  | {
      type: 'GAME_OVER';
      reason: 'BASE_DESTROYED' | 'PLAYER_ELIMINATED';
    };
