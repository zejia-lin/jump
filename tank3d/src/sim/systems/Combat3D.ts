import {
  AP_BULLET_SPEED,
  AP_COOLDOWN,
  CELL_SIZE,
  ENEMY_MAX_MINES,
  FLAME_BULLET_SPEED,
  FLAME_COOLDOWN,
  FLAME_MAX_RANGE,
  HE_BULLET_SPEED,
  HE_COOLDOWN,
  HE_SPLASH_RADIUS,
  MG_BULLET_SPEED,
  MG_COOLDOWN,
  MG_DAMAGE,
  MINE_ARM_DELAY,
  MINE_CHAIN_RADIUS,
  MINE_COOLDOWN,
  MINE_DAMAGE,
  MINE_DETECT_RADIUS,
  MINE_LAUNCH_DURATION,
  MINE_TELEPORT_CHANCE,
  MINE_TRIGGER_RADIUS,
  PICKUP_DEFAULT_TTL,
  PLAYER_RESPAWN_DELAY,
  PRIMARY_BULLET_SPEEDS,
  PRIMARY_COOLDOWNS,
  PRIMARY_MAX_ACTIVE,
  RAINBOW_BULLET_SPEED_MULTIPLIER,
  RAINBOW_FIRE_COOLDOWN_MULTIPLIER,
  TANK_MUZZLE_OFFSET,
  TANK_TURRET_Y,
  yawToForward,
} from '../constants.ts';
import type {
  BaseEagleState3D,
  FireZoneState3D,
  MineState3D,
  PickupState3D,
  ProjectileState3D,
  TankState3D,
} from '../state.ts';
import type { Event3D, PickupKind3D, ProjectileKind3D, TankTeam } from '../types.ts';
import type { VoxelMap3D } from '../world/VoxelMap3D.ts';
import { rollEquipmentDrop, rollPowerupDrop, rollWeaponDrop } from './PickupSystem3D.ts';

export interface CombatContext3D {
  map: VoxelMap3D;
  player: TankState3D;
  enemies: TankState3D[];
  projectiles: ProjectileState3D[];
  mines: MineState3D[];
  pickups: PickupState3D[];
  fireZones: FireZoneState3D[];
  base: BaseEagleState3D;
  events: Event3D[];
  rng: () => number;
  nextId: (prefix: string) => string;
  addScore: (points: number) => void;
  onBaseDestroyed: () => void;
  onSpawnRandomPickup: (kind: PickupKind3D, ttl: number | null) => void;
}

const TANK_HIT_HEIGHT = 1.85;
const MG_INTERCEPT_RADIUS = 0.7;
const FIRE_ZONE_DURATION = 4.5;
const FIRE_DOT_INTERVAL = 0.85;

export function getTankMuzzlePosition(tank: TankState3D): {
  x: number;
  y: number;
  z: number;
  dirX: number;
  dirY: number;
  dirZ: number;
} {
  const fwd = yawToForward(tank.turretYaw);
  const cosP = Math.cos(tank.barrelPitch);
  const sinP = Math.sin(tank.barrelPitch);
  return {
    x: tank.x + fwd.x * TANK_MUZZLE_OFFSET,
    y: TANK_TURRET_Y + sinP * TANK_MUZZLE_OFFSET,
    z: tank.z + fwd.z * TANK_MUZZLE_OFFSET,
    dirX: fwd.x * cosP,
    dirY: sinP,
    dirZ: fwd.z * cosP,
  };
}

export function tryFirePrimary3D(tank: TankState3D, ctx: CombatContext3D): boolean {
  if (!tank.alive || tank.primaryCooldown > 0) {
    return false;
  }

  const lvl = Math.max(0, Math.min(3, tank.primaryLevel));
  const maxActive = PRIMARY_MAX_ACTIVE[lvl];
  let activeCount = 0;
  for (let i = 0; i < ctx.projectiles.length; i++) {
    const p = ctx.projectiles[i];
    if (p.alive && p.ownerId === tank.id && p.kind === 'PRIMARY') {
      activeCount += 1;
    }
  }
  if (activeCount >= maxActive) {
    return false;
  }

  let cooldown = PRIMARY_COOLDOWNS[lvl];
  let speed = PRIMARY_BULLET_SPEEDS[lvl];
  if (tank.equipment === 'RAINBOW_FRAME') {
    cooldown *= RAINBOW_FIRE_COOLDOWN_MULTIPLIER;
    speed *= RAINBOW_BULLET_SPEED_MULTIPLIER;
  }

  const muzzle = getTankMuzzlePosition(tank);
  const proj: ProjectileState3D = {
    id: ctx.nextId('proj'),
    ownerId: tank.id,
    team: tank.team,
    kind: 'PRIMARY',
    x: muzzle.x,
    y: muzzle.y,
    z: muzzle.z,
    vx: muzzle.dirX * speed,
    vy: muzzle.dirY * speed,
    vz: muzzle.dirZ * speed,
    yaw: tank.turretYaw,
    pitch: tank.barrelPitch,
    speed,
    damage: 1,
    distanceTraveled: 0,
    maxRange: 110,
    pierceRemaining: 1,
    hitIds: new Set<string>(),
    alive: true,
  };

  ctx.projectiles.push(proj);
  tank.primaryCooldown = cooldown;
  tank.primaryCooldownMax = cooldown;
  tank.recoil = 1.0;

  ctx.events.push({
    type: 'TANK_FIRED',
    tankId: tank.id,
    team: tank.team,
    kind: 'PRIMARY',
    x: muzzle.x,
    y: muzzle.y,
    z: muzzle.z,
    yaw: tank.turretYaw,
    pitch: tank.barrelPitch,
  });
  return true;
}

export function tryFireSecondary3D(tank: TankState3D, ctx: CombatContext3D): boolean {
  if (!tank.alive || tank.secondaryCooldown > 0 || tank.secondaryAmmo <= 0) {
    return false;
  }
  if (tank.secondaryType === 'MINE') {
    if (tank.launching) {
      return false;
    }
    if (tank.team === 'ENEMY') {
      let activeEnemyMines = 0;
      for (let i = 0; i < ctx.mines.length; i++) {
        const m = ctx.mines[i];
        if (m.alive && m.ownerTeam === 'ENEMY') {
          activeEnemyMines += 1;
        }
      }
      if (activeEnemyMines >= ENEMY_MAX_MINES) {
        return false;
      }
    }

    const fwd = yawToForward(tank.hullYaw);
    let mx = tank.x - fwd.x * 0.55;
    let mz = tank.z - fwd.z * 0.55;
    if (!ctx.map.canCircleOccupy(mx, mz, 0.35, tank.equipment === 'AMPHIBIOUS')) {
      mx = tank.x;
      mz = tank.z;
    }

    // Avoid enemy minelayers stacking mines on the exact same spot
    if (tank.team === 'ENEMY') {
      for (let i = 0; i < ctx.mines.length; i++) {
        const m = ctx.mines[i];
        if (m.alive && m.ownerTeam === 'ENEMY' && Math.hypot(m.x - mx, m.z - mz) < 2.0) {
          return false;
        }
      }
    }

    let cooldown = MINE_COOLDOWN;
    if (tank.equipment === 'RAINBOW_FRAME') {
      cooldown *= RAINBOW_FIRE_COOLDOWN_MULTIPLIER;
    }

    const mine: MineState3D = {
      id: ctx.nextId('mine'),
      ownerId: tank.id,
      ownerTeam: tank.team,
      x: mx,
      z: mz,
      armTimer: MINE_ARM_DELAY,
      revealed: tank.team === 'PLAYER',
      alive: true,
    };
    ctx.mines.push(mine);
    tank.secondaryAmmo = Math.max(0, tank.secondaryAmmo - 1);
    tank.secondaryCooldown = cooldown;
    tank.secondaryCooldownMax = cooldown;

    ctx.events.push({
      type: 'MINE_PLACED',
      mineId: mine.id,
      ownerTeam: tank.team,
      x: mine.x,
      z: mine.z,
    });
    return true;
  }

  const kind: ProjectileKind3D = tank.secondaryType;
  let cooldown = MG_COOLDOWN;
  let speed = MG_BULLET_SPEED;
  let damage = MG_DAMAGE;
  let maxRange = 90;
  let pierceRemaining = 1;

  switch (kind) {
    case 'MACHINE_GUN':
      cooldown = MG_COOLDOWN;
      speed = MG_BULLET_SPEED;
      damage = MG_DAMAGE;
      maxRange = 85;
      pierceRemaining = 1;
      break;
    case 'AP_SHELL':
      cooldown = AP_COOLDOWN;
      speed = AP_BULLET_SPEED;
      damage = 999;
      maxRange = 120;
      pierceRemaining = 5;
      break;
    case 'HE_SHELL':
      cooldown = HE_COOLDOWN;
      speed = HE_BULLET_SPEED;
      damage = 4;
      maxRange = 100;
      pierceRemaining = 1;
      break;
    case 'FLAME_SHELL':
      cooldown = FLAME_COOLDOWN;
      speed = FLAME_BULLET_SPEED;
      damage = 1;
      maxRange = FLAME_MAX_RANGE;
      pierceRemaining = 1;
      break;
  }

  if (tank.equipment === 'RAINBOW_FRAME') {
    cooldown *= RAINBOW_FIRE_COOLDOWN_MULTIPLIER;
    speed *= RAINBOW_BULLET_SPEED_MULTIPLIER;
  }

  const muzzle = getTankMuzzlePosition(tank);
  const proj: ProjectileState3D = {
    id: ctx.nextId('proj'),
    ownerId: tank.id,
    team: tank.team,
    kind,
    x: muzzle.x,
    y: muzzle.y,
    z: muzzle.z,
    vx: muzzle.dirX * speed,
    vy: muzzle.dirY * speed,
    vz: muzzle.dirZ * speed,
    yaw: tank.turretYaw,
    pitch: tank.barrelPitch,
    speed,
    damage,
    distanceTraveled: 0,
    maxRange,
    pierceRemaining,
    hitIds: new Set<string>(),
    alive: true,
  };

  ctx.projectiles.push(proj);
  tank.secondaryAmmo = Math.max(0, tank.secondaryAmmo - 1);
  tank.secondaryCooldown = cooldown;
  tank.secondaryCooldownMax = cooldown;
  tank.recoil = kind === 'MACHINE_GUN' ? 0.35 : 1.0;

  ctx.events.push({
    type: 'TANK_FIRED',
    tankId: tank.id,
    team: tank.team,
    kind,
    x: muzzle.x,
    y: muzzle.y,
    z: muzzle.z,
    yaw: tank.turretYaw,
    pitch: tank.barrelPitch,
  });
  return true;
}

/**
 * True 3D geometric dot-product check for FRONTAL_ARMOR:
 * incomingDir = unit vector from target toward incoming threat (-velocity / |velocity|).
 * Blocks PRIMARY & MACHINE_GUN when dot(incomingDir, hullForward) >= 0.5 (120-deg frontal cone).
 */
export function isBlockedByFrontalArmor(
  target: TankState3D,
  proj: ProjectileState3D,
): boolean {
  if (target.equipment !== 'FRONTAL_ARMOR') {
    return false;
  }
  if (proj.kind !== 'PRIMARY' && proj.kind !== 'MACHINE_GUN') {
    return false;
  }
  const speed3D = Math.hypot(proj.vx, proj.vy, proj.vz);
  if (speed3D < 1e-6) {
    return false;
  }
  const inX = -proj.vx / speed3D;
  const inZ = -proj.vz / speed3D;
  const hullFwd = yawToForward(target.hullYaw);
  const dot = inX * hullFwd.x + inZ * hullFwd.z;
  return dot >= 0.5;
}

export function applyTankDamage3D(
  target: TankState3D,
  dmg: number,
  fromX: number,
  fromZ: number,
  impactY: number,
  instantKill: boolean,
  ctx: CombatContext3D,
): boolean {
  if (!target.alive || target.invulnerableTimer > 0) {
    return false;
  }

  let killed = false;
  if (instantKill) {
    if (target.equipment !== null) {
      const dropped = target.equipment;
      target.equipment = null;
      if (target.shield >= 1) {
        ctx.events.push({
          type: 'EQUIPMENT_DROPPED',
          equipment: dropped,
          x: target.x,
          z: target.z,
        });
        ctx.onSpawnRandomPickup(dropped, null);
      }
    }
    target.shield = 0;
    target.hullHp = 0;
    killed = true;
  } else if (target.shield <= 0) {
    // 0-armor rule: shield === 0 tank (even with equipment) dies immediately when hullHp depleted
    // with ZERO equipment drop.
    target.hullHp -= dmg;
    if (target.hullHp <= 0) {
      target.hullHp = 0;
      target.equipment = null;
      killed = true;
    }
  } else if (target.equipment !== null && target.shield >= 1) {
    // Equipment absorbs hit when shield >= 1: pop equipment & respawn randomly on map (ttl: null)
    const dropped = target.equipment;
    target.equipment = null;
    ctx.events.push({
      type: 'EQUIPMENT_DROPPED',
      equipment: dropped,
      x: target.x,
      z: target.z,
    });
    ctx.onSpawnRandomPickup(dropped, null);
    ctx.events.push({
      type: 'TANK_HIT',
      tankId: target.id,
      team: target.team,
      fromX,
      fromZ,
      x: target.x,
      y: impactY,
      z: target.z,
      remainingShield: target.shield,
    });
    return false;
  } else {
    // shield protects hull; overflow damage spills into hullHp
    const totalHp = target.shield + target.hullHp - dmg;
    if (totalHp <= 0) {
      target.shield = 0;
      target.hullHp = 0;
      killed = true;
    } else if (totalHp <= 1) {
      target.shield = 0;
      target.hullHp = totalHp;
    } else {
      target.shield = Math.max(0, Math.round((totalHp - 1) * 100) / 100);
      target.hullHp = 1;
    }
  }

  if (killed) {
    target.alive = false;
    target.vx = 0;
    target.vz = 0;
    target.moving = false;
    target.launching = false;
    target.y = 0;
    if (target.team === 'PLAYER') {
      target.lives = Math.max(0, target.lives - 1);
      target.respawnTimer = target.lives > 0 ? PLAYER_RESPAWN_DELAY : 0;
    } else {
      ctx.addScore(target.isElite ? 300 : 100);
      // Enemy death drops: elite ALWAYS drops powerup/equipment; normal has 28% chance for weapon/powerup
      if (target.isElite) {
        if (ctx.rng() < 0.25) {
          ctx.onSpawnRandomPickup(rollEquipmentDrop(ctx.rng), null);
        } else {
          ctx.onSpawnRandomPickup(rollPowerupDrop(ctx.rng), PICKUP_DEFAULT_TTL);
        }
      } else if (ctx.rng() < 0.28) {
        if (ctx.rng() < 0.35) {
          ctx.onSpawnRandomPickup(rollWeaponDrop(ctx.rng), PICKUP_DEFAULT_TTL);
        } else {
          ctx.onSpawnRandomPickup(rollPowerupDrop(ctx.rng), PICKUP_DEFAULT_TTL);
        }
      }
    }

    ctx.events.push({
      type: 'TANK_DESTROYED',
      tankId: target.id,
      team: target.team,
      x: target.x,
      y: impactY,
      z: target.z,
    });
    ctx.events.push({
      type: 'EXPLOSION',
      kind: 'TANK',
      x: target.x,
      y: 0.9,
      z: target.z,
      radius: 2.2,
    });
    return true;
  }

  ctx.events.push({
    type: 'TANK_HIT',
    tankId: target.id,
    team: target.team,
    fromX,
    fromZ,
    x: target.x,
    y: impactY,
    z: target.z,
    remainingShield: target.shield,
  });
  return false;
}

function damageBaseEagle3D(ctx: CombatContext3D): void {
  const { base } = ctx;
  if (!base.alive || base.invulnerableTimer > 0) {
    return;
  }
  base.lives = Math.max(0, base.lives - 1);
  if (base.lives > 0) {
    base.invulnerableTimer = 3.0;
    ctx.events.push({
      type: 'BASE_UNDER_ATTACK',
      x: base.x,
      z: base.z,
      remainingLives: base.lives,
    });
  } else {
    base.alive = false;
    ctx.events.push({
      type: 'BASE_DESTROYED',
      x: base.x,
      z: base.z,
    });
    ctx.events.push({
      type: 'EXPLOSION',
      kind: 'BASE',
      x: base.x,
      y: 1.0,
      z: base.z,
      radius: 4.5,
    });
    ctx.onBaseDestroyed();
  }
}

function addOrRefreshFireZone(
  col: number,
  row: number,
  ownerTeam: TankTeam,
  ctx: CombatContext3D,
): void {
  if (!ctx.map.inBounds(col, row)) {
    return;
  }
  const existing = ctx.fireZones.find((f) => f.col === col && f.row === row);
  if (existing) {
    existing.timer = FIRE_ZONE_DURATION;
    existing.maxTimer = FIRE_ZONE_DURATION;
    existing.ownerTeam = ownerTeam;
    return;
  }
  const center = ctx.map.cellToWorldCenter(col, row);
  ctx.fireZones.push({
    col,
    row,
    x: center.x,
    z: center.z,
    timer: FIRE_ZONE_DURATION,
    maxTimer: FIRE_ZONE_DURATION,
    ownerTeam,
  });
}

function triggerHeExplosion3D(
  ix: number,
  iy: number,
  iz: number,
  ownerTeam: TankTeam,
  directTargetId: string | null,
  ctx: CombatContext3D,
): void {
  const radius = HE_SPLASH_RADIUS;
  ctx.events.push({
    type: 'EXPLOSION',
    kind: 'HE_SHELL',
    x: ix,
    y: iy,
    z: iz,
    radius,
  });

  // Break BRICK / REINFORCED_BRICK sub-voxels in blast radius (never STEEL / ENERGY_WALL)
  const minCol = Math.max(0, Math.floor((ix - radius) / CELL_SIZE));
  const maxCol = Math.min(ctx.map.cols - 1, Math.floor((ix + radius) / CELL_SIZE));
  const minRow = Math.max(0, Math.floor((iz - radius) / CELL_SIZE));
  const maxRow = Math.min(ctx.map.rows - 1, Math.floor((iz + radius) / CELL_SIZE));

  for (let row = minRow; row <= maxRow; row++) {
    for (let col = minCol; col <= maxCol; col++) {
      const cell = ctx.map.getCell(col, row);
      if (!cell || (cell.type !== 'BRICK' && cell.type !== 'REINFORCED_BRICK')) {
        continue;
      }
      for (let sub = 0; sub < 8; sub++) {
        if ((cell.subMask & (1 << sub)) === 0) {
          continue;
        }
        const center = ctx.map.subVoxelCenter(col, row, sub);
        const dist = Math.hypot(center.x - ix, center.y - iy, center.z - iz);
        if (dist <= radius) {
          const res = ctx.map.damageSubVoxel(col, row, sub, 4, false);
          if (res.changed) {
            ctx.events.push({
              type: res.destroyed ? 'VOXEL_DESTROYED' : 'VOXEL_DAMAGED',
              col,
              row,
              subIndex: sub,
              tileType: res.tileType,
              x: res.x,
              y: res.y,
              z: res.z,
            });
          }
        }
      }
    }
  }

  // HE splash also clears/detonates any mines within HE_SPLASH_RADIUS
  for (let i = 0; i < ctx.mines.length; i++) {
    const m = ctx.mines[i];
    if (!m.alive) continue;
    if (Math.hypot(m.x - ix, m.z - iz) <= radius) {
      detonateMine3D(m, ctx);
    }
  }
  pruneDeadMines(ctx.mines);

  // Splash damage (3-4 dmg) + slow surviving opposing tanks
  const allTargets: TankState3D[] = ownerTeam === 'PLAYER' ? ctx.enemies : [ctx.player];
  for (let i = 0; i < allTargets.length; i++) {
    const t = allTargets[i];
    if (!t.alive) continue;
    const horizDist = Math.hypot(t.x - ix, t.z - iz);
    if (horizDist <= radius + t.radius) {
      const dmg = t.id === directTargetId ? 4 : 3;
      const killed = applyTankDamage3D(t, dmg, ix, iz, Math.max(0.5, iy), false, ctx);
      if (!killed && t.alive) {
        t.slowedTimer = Math.max(t.slowedTimer, 3.0);
        ctx.events.push({
          type: 'TANK_SLOWED',
          tankId: t.id,
          x: t.x,
          z: t.z,
        });
      }
    }
  }
}

function pruneDeadMines(mines: MineState3D[]): void {
  let write = 0;
  for (let i = 0; i < mines.length; i++) {
    if (mines[i].alive) {
      mines[write++] = mines[i];
    }
  }
  mines.length = write;
}

export function detonateMine3D(startMine: MineState3D, ctx: CombatContext3D): void {
  if (!startMine.alive) {
    return;
  }

  const queue: MineState3D[] = [startMine];
  while (queue.length > 0) {
    const mine = queue.shift()!;
    if (!mine.alive) continue;
    mine.alive = false;

    ctx.events.push({
      type: 'MINE_DETONATED',
      mineId: mine.id,
      x: mine.x,
      z: mine.z,
    });
    ctx.events.push({
      type: 'EXPLOSION',
      kind: 'MINE',
      x: mine.x,
      y: 0.4,
      z: mine.z,
      radius: MINE_CHAIN_RADIUS,
    });

    // Damage opposing grounded non-SNOW_TREADS tanks (mines break NO walls!)
    const opposing: TankState3D[] =
      mine.ownerTeam === 'PLAYER' ? ctx.enemies : [ctx.player];
    for (let i = 0; i < opposing.length; i++) {
      const t = opposing[i];
      if (!t.alive || t.launching || t.equipment === 'SNOW_TREADS') continue;
      const hitRadius = Math.max(MINE_TRIGGER_RADIUS, t.radius + 1.05);
      if (Math.hypot(t.x - mine.x, t.z - mine.z) <= hitRadius) {
        const wasInvuln = t.invulnerableTimer > 0;
        const killed = applyTankDamage3D(t, MINE_DAMAGE, mine.x, mine.z, 0.5, false, ctx);
        // 35% 3D parabolic launch if victim survives
        if (!killed && t.alive && !t.launching && !wasInvuln && ctx.rng() < MINE_TELEPORT_CHANCE) {
          const avoidPoints: Array<{ x: number; z: number; minDist?: number }> = [];
          const allTanks: TankState3D[] = [ctx.player, ...ctx.enemies];
          for (let k = 0; k < allTanks.length; k++) {
            const other = allTanks[k];
            if (other.alive && other.id !== t.id) {
              avoidPoints.push({ x: other.x, z: other.z, minDist: other.radius * 2.4 });
            }
          }
          const amphibious = t.equipment === 'AMPHIBIOUS';
          const landing =
            ctx.map.findSafePoint(ctx.rng, t.radius, amphibious, avoidPoints, {
              originX: t.x,
              originZ: t.z,
              minDist: 5,
              maxDist: 18,
            }) ?? ctx.map.findSafePoint(ctx.rng, t.radius, amphibious, avoidPoints);

          if (landing) {
            t.launching = true;
            t.launchTimer = 0;
            t.launchDuration = MINE_LAUNCH_DURATION;
            t.launchFromX = t.x;
            t.launchFromZ = t.z;
            t.launchToX = landing.x;
            t.launchToZ = landing.z;
            t.vx = 0;
            t.vz = 0;
            ctx.events.push({
              type: 'TANK_LAUNCHED',
              tankId: t.id,
              fromX: t.launchFromX,
              fromZ: t.launchFromZ,
              toX: t.launchToX,
              toZ: t.launchToZ,
            });
          }
        }
      }
    }

    // Chain-detonate neighboring mines within MINE_CHAIN_RADIUS
    for (let i = 0; i < ctx.mines.length; i++) {
      const other = ctx.mines[i];
      if (!other.alive) continue;
      if (Math.hypot(other.x - mine.x, other.z - mine.z) <= MINE_CHAIN_RADIUS) {
        queue.push(other);
      }
    }
  }
}

export function stepMines3D(dt: number, ctx: CombatContext3D): void {
  const { mines, player, enemies } = ctx;
  if (mines.length === 0) {
    return;
  }

  for (let i = 0; i < mines.length; i++) {
    const mine = mines[i];
    if (!mine.alive) continue;

    // 1. Arm delay countdown
    if (mine.armTimer > 0) {
      mine.armTimer = Math.max(0, mine.armTimer - dt);
    }

    // 2. Proximity detection of concealed enemy mines by player
    if (mine.ownerTeam === 'ENEMY' && !mine.revealed && player.alive) {
      const dist = Math.hypot(player.x - mine.x, player.z - mine.z);
      if (dist <= MINE_DETECT_RADIUS) {
        mine.revealed = true;
        ctx.events.push({
          type: 'MINE_DETECTED',
          mineId: mine.id,
          x: mine.x,
          z: mine.z,
        });
      }
    }

    // 3. Trigger check once armed
    if (mine.armTimer > 0) continue;

    const opposing: TankState3D[] = mine.ownerTeam === 'PLAYER' ? enemies : [player];
    for (let j = 0; j < opposing.length; j++) {
      const t = opposing[j];
      if (!t.alive || t.launching || t.equipment === 'SNOW_TREADS') continue;
      if (Math.hypot(t.x - mine.x, t.z - mine.z) <= MINE_TRIGGER_RADIUS) {
        detonateMine3D(mine, ctx);
        break;
      }
    }
  }

  pruneDeadMines(mines);
}

function triggerFlameImpact3D(
  ix: number,
  iy: number,
  iz: number,
  ownerTeam: TankTeam,
  ctx: CombatContext3D,
): void {
  ctx.events.push({
    type: 'EXPLOSION',
    kind: 'FLAME_IMPACT',
    x: ix,
    y: iy,
    z: iz,
    radius: 2.2,
  });

  const { col, row } = ctx.map.worldToCell(ix, iz);
  addOrRefreshFireZone(col, row, ownerTeam, ctx);

  // Ignite forest tiles around impact point
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      const nc = col + dc;
      const nr = row + dr;
      if (ctx.map.inBounds(nc, nr)) {
        const center = ctx.map.cellToWorldCenter(nc, nr);
        if (Math.hypot(center.x - ix, center.z - iz) <= 2.4) {
          ctx.map.igniteForest(nc, nr);
        }
      }
    }
  }
}

export function intersectSegmentWithTank3D(
  x0: number,
  y0: number,
  z0: number,
  x1: number,
  y1: number,
  z1: number,
  tank: TankState3D,
  extraRadius = 0.12,
): { dist: number; x: number; y: number; z: number } | null {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const dz = z1 - z0;
  const horizLenSq = dx * dx + dz * dz;
  const totalLen = Math.hypot(dx, dy, dz);

  let t = 0;
  if (horizLenSq > 1e-8) {
    t = ((tank.x - x0) * dx + (tank.z - z0) * dz) / horizLenSq;
    t = Math.max(0, Math.min(1, t));
  }

  const px = x0 + dx * t;
  const py = y0 + dy * t;
  const pz = z0 + dz * t;

  if (py < tank.y || py > tank.y + TANK_HIT_HEIGHT) {
    return null;
  }

  const r = tank.radius + extraRadius;
  const distSqXZ = (px - tank.x) * (px - tank.x) + (pz - tank.z) * (pz - tank.z);
  if (distSqXZ <= r * r) {
    return { dist: totalLen * t, x: px, y: py, z: pz };
  }
  return null;
}

function pointToSegmentDist3D(
  px: number,
  py: number,
  pz: number,
  ax: number,
  ay: number,
  az: number,
  bx: number,
  by: number,
  bz: number,
): number {
  const abx = bx - ax;
  const aby = by - ay;
  const abz = bz - az;
  const lenSq = abx * abx + aby * aby + abz * abz;
  let t = 0;
  if (lenSq > 1e-8) {
    t = ((px - ax) * abx + (py - ay) * aby + (pz - az) * abz) / lenSq;
    t = Math.max(0, Math.min(1, t));
  }
  const cx = ax + abx * t;
  const cy = ay + aby * t;
  const cz = az + abz * t;
  return Math.hypot(px - cx, py - cy, pz - cz);
}

function handleMgInterceptions3D(dt: number, ctx: CombatContext3D): void {
  const projs = ctx.projectiles;
  for (let i = 0; i < projs.length; i++) {
    const mg = projs[i];
    if (!mg.alive || mg.kind !== 'MACHINE_GUN') continue;
    const mgEndX = mg.x + mg.vx * dt;
    const mgEndY = mg.y + mg.vy * dt;
    const mgEndZ = mg.z + mg.vz * dt;

    for (let j = 0; j < projs.length; j++) {
      const other = projs[j];
      if (!other.alive || other.team === mg.team) continue;

      const otherEndX = other.x + other.vx * dt;
      const otherEndY = other.y + other.vy * dt;
      const otherEndZ = other.z + other.vz * dt;
      const midX = (other.x + otherEndX) * 0.5;
      const midY = (other.y + otherEndY) * 0.5;
      const midZ = (other.z + otherEndZ) * 0.5;

      const d1 = pointToSegmentDist3D(
        other.x,
        other.y,
        other.z,
        mg.x,
        mg.y,
        mg.z,
        mgEndX,
        mgEndY,
        mgEndZ,
      );
      const d2 = pointToSegmentDist3D(
        midX,
        midY,
        midZ,
        mg.x,
        mg.y,
        mg.z,
        mgEndX,
        mgEndY,
        mgEndZ,
      );
      const d3 = pointToSegmentDist3D(
        otherEndX,
        otherEndY,
        otherEndZ,
        mg.x,
        mg.y,
        mg.z,
        mgEndX,
        mgEndY,
        mgEndZ,
      );

      if (Math.min(d1, d2, d3) <= MG_INTERCEPT_RADIUS) {
        mg.alive = false;
        other.alive = false;
        ctx.events.push({
          type: 'BULLET_BOUNCED',
          x: midX,
          y: midY,
          z: midZ,
          tileType: 'EMPTY',
        });
        break;
      }
    }
  }
}

export function stepProjectiles3D(dt: number, ctx: CombatContext3D): void {
  // 1. Machine Gun intercepts enemy shells (zero primary-vs-primary bullet cancellation!)
  handleMgInterceptions3D(dt, ctx);

  // 2. Advance every alive projectile and resolve exact 3D voxel & tank hits
  for (let i = 0; i < ctx.projectiles.length; i++) {
    const p = ctx.projectiles[i];
    if (!p.alive) continue;

    let sx = p.x;
    let sy = p.y;
    let sz = p.z;
    const ex = p.x + p.vx * dt;
    const ey = p.y + p.vy * dt;
    const ez = p.z + p.vz * dt;
    const stepDist = Math.hypot(ex - sx, ey - sy, ez - sz);

    // Flame shells ignite forest tiles as they travel over them
    if (p.kind === 'FLAME_SHELL') {
      const midCell = ctx.map.worldToCell((sx + ex) * 0.5, (sz + ez) * 0.5);
      ctx.map.igniteForest(midCell.col, midCell.row);
    }

    const targets: TankState3D[] = p.team === 'PLAYER' ? ctx.enemies : [ctx.player];

    for (let iter = 0; iter < 6 && p.alive; iter++) {
      const voxelHit = ctx.map.raycastSegment(sx, sy, sz, ex, ey, ez);

      // Find nearest opposing tank hit along remaining segment
      let bestTank: TankState3D | null = null;
      let bestTankHit: { dist: number; x: number; y: number; z: number } | null = null;
      for (let tIdx = 0; tIdx < targets.length; tIdx++) {
        const target = targets[tIdx];
        if (!target.alive || p.hitIds.has(target.id)) continue;
        const hit = intersectSegmentWithTank3D(sx, sy, sz, ex, ey, ez, target);
        if (hit && (!bestTankHit || hit.dist < bestTankHit.dist)) {
          bestTank = target;
          bestTankHit = hit;
        }
      }

      const voxelDist = voxelHit ? voxelHit.dist : Number.POSITIVE_INFINITY;
      const tankDist = bestTankHit ? bestTankHit.dist : Number.POSITIVE_INFINITY;

      if (bestTank && bestTankHit && tankDist <= voxelDist) {
        p.hitIds.add(bestTank.id);
        if (isBlockedByFrontalArmor(bestTank, p)) {
          ctx.events.push({
            type: 'ARMOR_BLOCKED',
            tankId: bestTank.id,
            x: bestTankHit.x,
            y: bestTankHit.y,
            z: bestTankHit.z,
          });
          p.alive = false;
          break;
        }

        if (p.kind === 'HE_SHELL') {
          triggerHeExplosion3D(
            bestTankHit.x,
            bestTankHit.y,
            bestTankHit.z,
            p.team,
            bestTank.id,
            ctx,
          );
          p.alive = false;
          break;
        }

        if (p.kind === 'FLAME_SHELL') {
          applyTankDamage3D(bestTank, p.damage, sx, sz, bestTankHit.y, false, ctx);
          triggerFlameImpact3D(bestTankHit.x, bestTankHit.y, bestTankHit.z, p.team, ctx);
          p.alive = false;
          break;
        }

        const isAp = p.kind === 'AP_SHELL';
        applyTankDamage3D(bestTank, p.damage, sx, sz, bestTankHit.y, isAp, ctx);

        if (isAp) {
          p.pierceRemaining -= 1;
          if (p.pierceRemaining <= 0) {
            p.alive = false;
            break;
          }
          // Continue piercing from just beyond hit point
          sx = bestTankHit.x;
          sy = bestTankHit.y;
          sz = bestTankHit.z;
          continue;
        } else {
          p.alive = false;
          break;
        }
      }

      if (voxelHit) {
        if (voxelHit.kind === 'GROUND') {
          if (p.kind === 'HE_SHELL') {
            triggerHeExplosion3D(voxelHit.x, voxelHit.y, voxelHit.z, p.team, null, ctx);
          } else if (p.kind === 'FLAME_SHELL') {
            triggerFlameImpact3D(voxelHit.x, voxelHit.y, voxelHit.z, p.team, ctx);
          }
          p.alive = false;
          break;
        }

        if (voxelHit.tileType === 'BASE_EAGLE') {
          damageBaseEagle3D(ctx);
          if (p.kind === 'HE_SHELL') {
            triggerHeExplosion3D(voxelHit.x, voxelHit.y, voxelHit.z, p.team, null, ctx);
          } else if (p.kind === 'FLAME_SHELL') {
            triggerFlameImpact3D(voxelHit.x, voxelHit.y, voxelHit.z, p.team, ctx);
          }
          p.alive = false;
          break;
        }

        if (p.kind === 'HE_SHELL') {
          if (voxelHit.tileType === 'STEEL' || voxelHit.tileType === 'ENERGY_WALL') {
            ctx.events.push({
              type: 'BULLET_BOUNCED',
              x: voxelHit.x,
              y: voxelHit.y,
              z: voxelHit.z,
              tileType: voxelHit.tileType,
            });
          }
          triggerHeExplosion3D(voxelHit.x, voxelHit.y, voxelHit.z, p.team, null, ctx);
          p.alive = false;
          break;
        }

        if (p.kind === 'FLAME_SHELL') {
          triggerFlameImpact3D(voxelHit.x, voxelHit.y, voxelHit.z, p.team, ctx);
          p.alive = false;
          break;
        }

        const isAp = p.kind === 'AP_SHELL';
        const voxelDmg = isAp ? 24 : p.damage;
        const dmgRes = ctx.map.damageSubVoxel(
          voxelHit.col,
          voxelHit.row,
          voxelHit.subIndex,
          voxelDmg,
          isAp,
        );

        if (dmgRes.bounced) {
          ctx.events.push({
            type: 'BULLET_BOUNCED',
            x: voxelHit.x,
            y: voxelHit.y,
            z: voxelHit.z,
            tileType: dmgRes.tileType,
          });
          p.alive = false;
          break;
        }

        if (dmgRes.changed) {
          ctx.events.push({
            type: dmgRes.destroyed ? 'VOXEL_DESTROYED' : 'VOXEL_DAMAGED',
            col: voxelHit.col,
            row: voxelHit.row,
            subIndex: voxelHit.subIndex,
            tileType: dmgRes.tileType,
            x: dmgRes.x,
            y: dmgRes.y,
            z: dmgRes.z,
          });
        }

        if (isAp && dmgRes.destroyed) {
          p.pierceRemaining -= 1;
          if (p.pierceRemaining <= 0) {
            p.alive = false;
            break;
          }
          // Advance slightly past the destroyed sub-voxel and continue piercing
          sx = voxelHit.x;
          sy = voxelHit.y;
          sz = voxelHit.z;
          continue;
        }

        p.alive = false;
        break;
      }

      // Nothing hit on remaining segment
      break;
    }

    if (!p.alive) continue;

    p.x = ex;
    p.y = ey;
    p.z = ez;
    p.distanceTraveled += stepDist;

    if (
      p.x < 0 ||
      p.x > ctx.map.worldWidth ||
      p.z < 0 ||
      p.z > ctx.map.worldDepth ||
      p.y > 30 ||
      p.distanceTraveled >= p.maxRange
    ) {
      if (p.kind === 'FLAME_SHELL' && p.distanceTraveled >= p.maxRange) {
        triggerFlameImpact3D(p.x, Math.max(0.2, p.y), p.z, p.team, ctx);
      }
      p.alive = false;
    }
  }

  // Prune dead projectiles in place
  let write = 0;
  for (let i = 0; i < ctx.projectiles.length; i++) {
    if (ctx.projectiles[i].alive) {
      ctx.projectiles[write++] = ctx.projectiles[i];
    }
  }
  ctx.projectiles.length = write;
}

export function stepFireAndBurning3D(dt: number, ctx: CombatContext3D): void {
  ctx.map.updateBurningForests(dt);

  // Update fire zones & prune expired
  let write = 0;
  for (let i = 0; i < ctx.fireZones.length; i++) {
    const fz = ctx.fireZones[i];
    fz.timer -= dt;
    if (fz.timer > 0) {
      ctx.fireZones[write++] = fz;
    }
  }
  ctx.fireZones.length = write;

  // Periodic DoT to tanks standing in fireZones or burning forests
  const allTanks: TankState3D[] = [ctx.player, ...ctx.enemies];
  for (let i = 0; i < allTanks.length; i++) {
    const t = allTanks[i];
    if (!t.alive || t.launching) continue;
    t.fireDotTimer = Math.max(0, t.fireDotTimer - dt);
    if (t.fireDotTimer > 0) continue;

    let takingFire = ctx.map.isPointInBurningForest(t.x, t.z);
    if (!takingFire) {
      for (let j = 0; j < ctx.fireZones.length; j++) {
        const fz = ctx.fireZones[j];
        if (fz.ownerTeam === t.team) continue;
        if (Math.hypot(t.x - fz.x, t.z - fz.z) <= CELL_SIZE * 0.9 + t.radius * 0.5) {
          takingFire = true;
          break;
        }
      }
    }

    if (takingFire) {
      t.fireDotTimer = FIRE_DOT_INTERVAL;
      applyTankDamage3D(t, 1, t.x, t.z, 0.8, false, ctx);
    }
  }
}
