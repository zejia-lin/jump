import type {
  BaseEagleSnapshot3D,
  EnemyType3D,
  EquipmentType3D,
  FireZoneSnapshot3D,
  MineSnapshot3D,
  PickupCategory3D,
  PickupKind3D,
  PickupRarity3D,
  PickupSnapshot3D,
  ProjectileKind3D,
  ProjectileSnapshot3D,
  SecondaryWeaponType3D,
  TankSnapshot3D,
  TankTeam,
} from './types.ts';

export interface TankState3D {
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
  hullHp: number;
  invulnerableTimer: number;
  slowedTimer: number;
  webbedTimer: number;
  recoil: number;
  primaryLevel: number;
  speedLevel: number;
  launching: boolean;
  launchTimer: number;
  launchDuration: number;
  launchFromX: number;
  launchFromZ: number;
  launchToX: number;
  launchToZ: number;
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
  // Movement & AI internals
  baseSpeed: number;
  hullTurnRate: number;
  turretTurnRate: number;
  respawnTimer: number;
  fireDotTimer: number;
  aiMoveYaw: number;
  aiDecisionTimer: number;
  aiFireCooldown: number;
  aiStuckTimer: number;
  aiNearBaseWarnTimer: number;
}

export interface ProjectileState3D {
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
  speed: number;
  damage: number;
  distanceTraveled: number;
  maxRange: number;
  pierceRemaining: number;
  hitIds: Set<string>;
  alive: boolean;
}

export interface BaseEagleState3D {
  col: number;
  row: number;
  x: number;
  z: number;
  alive: boolean;
  lives: number;
  maxLives: number;
  invulnerableTimer: number;
}

export interface FireZoneState3D {
  col: number;
  row: number;
  x: number;
  z: number;
  timer: number;
  maxTimer: number;
  ownerTeam: TankTeam;
}

export interface MineState3D {
  id: string;
  ownerId: string;
  ownerTeam: TankTeam;
  x: number;
  z: number;
  armTimer: number;
  revealed: boolean;
  alive: boolean;
}

export interface PickupState3D {
  id: string;
  kind: PickupKind3D;
  category: PickupCategory3D;
  rarity: PickupRarity3D;
  x: number;
  z: number;
  ttl: number | null;
  maxTtl: number | null;
  alive: boolean;
}

export function tankToSnapshot(t: TankState3D): TankSnapshot3D {
  return {
    id: t.id,
    team: t.team,
    enemyType: t.enemyType,
    colorVariant: t.colorVariant,
    isElite: t.isElite,
    x: t.x,
    y: t.y,
    z: t.z,
    vx: t.vx,
    vz: t.vz,
    hullYaw: t.hullYaw,
    turretYaw: t.turretYaw,
    barrelPitch: t.barrelPitch,
    radius: t.radius,
    alive: t.alive,
    lives: t.lives,
    shield: t.shield,
    maxShield: t.maxShield,
    invulnerableTimer: t.invulnerableTimer,
    slowedTimer: t.slowedTimer,
    webbedTimer: t.webbedTimer,
    recoil: t.recoil,
    primaryLevel: t.primaryLevel,
    speedLevel: t.speedLevel,
    launching: t.launching,
    primaryCooldown: t.primaryCooldown,
    primaryCooldownMax: t.primaryCooldownMax,
    secondaryType: t.secondaryType,
    secondaryAmmo: t.secondaryAmmo,
    secondaryMaxAmmo: t.secondaryMaxAmmo,
    secondaryCooldown: t.secondaryCooldown,
    secondaryCooldownMax: t.secondaryCooldownMax,
    equipment: t.equipment,
    inForest: t.inForest,
    onSnow: t.onSnow,
    moving: t.moving,
  };
}

export function projectileToSnapshot(p: ProjectileState3D): ProjectileSnapshot3D {
  return {
    id: p.id,
    ownerId: p.ownerId,
    team: p.team,
    kind: p.kind,
    x: p.x,
    y: p.y,
    z: p.z,
    vx: p.vx,
    vy: p.vy,
    vz: p.vz,
    yaw: p.yaw,
    pitch: p.pitch,
  };
}

export function baseToSnapshot(b: BaseEagleState3D): BaseEagleSnapshot3D {
  return {
    col: b.col,
    row: b.row,
    x: b.x,
    z: b.z,
    alive: b.alive,
    lives: b.lives,
    maxLives: b.maxLives,
    invulnerableTimer: b.invulnerableTimer,
  };
}

export function fireZoneToSnapshot(f: FireZoneState3D): FireZoneSnapshot3D {
  return {
    col: f.col,
    row: f.row,
    x: f.x,
    z: f.z,
    intensity: Math.max(0, Math.min(1, f.timer / Math.max(0.01, f.maxTimer))),
  };
}

export function mineToSnapshot(m: MineState3D): MineSnapshot3D {
  return {
    id: m.id,
    ownerId: m.ownerId,
    ownerTeam: m.ownerTeam,
    x: m.x,
    z: m.z,
    revealed: m.revealed,
    armed: m.armTimer <= 0,
  };
}

export function pickupToSnapshot(p: PickupState3D): PickupSnapshot3D {
  return {
    id: p.id,
    kind: p.kind,
    category: p.category,
    rarity: p.rarity,
    x: p.x,
    z: p.z,
    ttl: p.ttl,
    maxTtl: p.maxTtl,
  };
}
