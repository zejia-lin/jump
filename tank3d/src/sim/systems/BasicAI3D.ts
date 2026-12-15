import {
  CELL_SIZE,
  ENEMY_NEAR_BASE_RADIUS,
  FLAME_MAX_RANGE,
  PLAYER_PITCH_MAX,
  PLAYER_PITCH_MIN,
  TANK_RADIUS,
  TANK_TURRET_Y,
  forwardToYaw,
  normalizeAngle,
  rotateToward,
  yawToForward,
} from '../constants.ts';
import type { TankState3D } from '../state.ts';
import type { EnemyType3D, EnemyWaveEntry3D, LevelDefinition3D } from '../types.ts';
import type { FlowField3D } from '../world/FlowField3D.ts';
import type { VoxelMap3D } from '../world/VoxelMap3D.ts';
import {
  type CombatContext3D,
  tryFirePrimary3D,
  tryFireSecondary3D,
} from './Combat3D.ts';
import { computeTankMaxSpeed, integrateTankMotion } from './Movement3D.ts';

const ENEMY_TURRET_TURN_RATE = (115 * Math.PI) / 180; // 115 deg/s
const ENEMY_HULL_TURN_RATE = 3.2;

export function getEnemyBaseStats(type: EnemyType3D): {
  speed: number;
  primaryLevel: number;
  fireInterval: number;
} {
  switch (type) {
    case 'RAPID':
      return { speed: 8.4, primaryLevel: 1, fireInterval: 1.1 };
    case 'ASSAULT':
      return { speed: 6.8, primaryLevel: 1, fireInterval: 1.25 };
    case 'FLAME':
      return { speed: 6.4, primaryLevel: 0, fireInterval: 1.35 };
    case 'DEMOLITION':
      return { speed: 5.6, primaryLevel: 1, fireInterval: 1.75 };
    case 'ARMOR_PIERCING':
      return { speed: 5.9, primaryLevel: 2, fireInterval: 1.85 };
    case 'MINELAYER':
      return { speed: 7.0, primaryLevel: 0, fireInterval: 1.5 };
    case 'STANDARD':
    default:
      return { speed: 6.2, primaryLevel: 0, fireInterval: 1.55 };
  }
}

function isSpawnClearOfTanks(
  x: number,
  z: number,
  radius: number,
  tanks: readonly TankState3D[],
): boolean {
  const minDist = radius * 2.1;
  const minDistSq = minDist * minDist;
  for (let i = 0; i < tanks.length; i++) {
    const t = tanks[i];
    if (!t.alive) continue;
    const dx = t.x - x;
    const dz = t.z - z;
    if (dx * dx + dz * dz < minDistSq) {
      return false;
    }
  }
  return true;
}

function hasOpenExitFromTopRow(
  x: number,
  z: number,
  radius: number,
  amphibious: boolean,
  map: VoxelMap3D,
): boolean {
  const probeDist = CELL_SIZE * 1.4;
  return (
    map.canCircleOccupy(x, z + probeDist, radius, amphibious) ||
    map.canCircleOccupy(x - probeDist, z, radius, amphibious) ||
    map.canCircleOccupy(x + probeDist, z, radius, amphibious)
  );
}

export function findEnemySpawnPoint3D(
  entry: EnemyWaveEntry3D,
  level: LevelDefinition3D,
  map: VoxelMap3D,
  allTanks: readonly TankState3D[],
  rng: () => number,
): { x: number; z: number } | null {
  const amphibious = entry.equipment === 'AMPHIBIOUS';
  const topCandidates: Array<{ x: number; z: number }> = [];

  // Arbitrary valid unobstructed top-row columns (row = 0, even col with open exit)
  for (let col = 0; col <= map.cols - 2; col += 2) {
    const x = (col + 1) * CELL_SIZE;
    const z = CELL_SIZE; // row 0..1 center
    if (
      map.canCircleOccupy(x, z, TANK_RADIUS, amphibious) &&
      hasOpenExitFromTopRow(x, z, TANK_RADIUS, amphibious, map) &&
      isSpawnClearOfTanks(x, z, TANK_RADIUS, allTanks)
    ) {
      topCandidates.push({ x, z });
    }
  }

  if (topCandidates.length > 0) {
    const pick = Math.floor(rng() * topCandidates.length);
    return topCandidates[pick];
  }

  // Fallback to level.enemySpawns
  const fallbacks: Array<{ x: number; z: number }> = [];
  for (let i = 0; i < level.enemySpawns.length; i++) {
    const sp = level.enemySpawns[i];
    const x = (sp.col + 1) * CELL_SIZE;
    const z = (sp.row + 1) * CELL_SIZE;
    if (
      map.canCircleOccupy(x, z, TANK_RADIUS, amphibious) &&
      isSpawnClearOfTanks(x, z, TANK_RADIUS, allTanks)
    ) {
      fallbacks.push({ x, z });
    }
  }
  if (fallbacks.length > 0) {
    const pick = Math.floor(rng() * fallbacks.length);
    return fallbacks[pick];
  }
  return null;
}

export function createEnemyTankState3D(
  id: string,
  entry: EnemyWaveEntry3D,
  x: number,
  z: number,
  map: VoxelMap3D,
  initialWebbedTimer = 0,
): TankState3D {
  const stats = getEnemyBaseStats(entry.enemyType);
  let secondaryType: TankState3D['secondaryType'] = 'MACHINE_GUN';
  let secondaryAmmo = 0;
  let secondaryMaxAmmo = 0;

  if (entry.enemyType === 'ASSAULT') {
    secondaryType = 'MACHINE_GUN';
    secondaryAmmo = 999;
    secondaryMaxAmmo = 999;
  } else if (entry.enemyType === 'FLAME') {
    secondaryType = 'FLAME_SHELL';
    secondaryAmmo = 999;
    secondaryMaxAmmo = 999;
  } else if (entry.enemyType === 'DEMOLITION') {
    secondaryType = 'HE_SHELL';
    secondaryAmmo = 999;
    secondaryMaxAmmo = 999;
  } else if (entry.enemyType === 'ARMOR_PIERCING') {
    secondaryType = 'AP_SHELL';
    secondaryAmmo = 999;
    secondaryMaxAmmo = 999;
  } else if (entry.enemyType === 'MINELAYER') {
    secondaryType = 'MINE';
    secondaryAmmo = 999;
    secondaryMaxAmmo = 999;
  }

  return {
    id,
    team: 'ENEMY',
    enemyType: entry.enemyType,
    colorVariant: entry.colorVariant,
    isElite: entry.isElite,
    x,
    y: 0,
    z,
    vx: 0,
    vz: 0,
    hullYaw: Math.PI, // Facing South into the arena
    turretYaw: Math.PI,
    barrelPitch: 0,
    radius: TANK_RADIUS,
    alive: true,
    lives: 1,
    shield: entry.shield,
    maxShield: Math.max(entry.shield, 1),
    hullHp: 1,
    invulnerableTimer: 0.8,
    slowedTimer: 0,
    webbedTimer: Math.max(0, initialWebbedTimer),
    recoil: 0,
    primaryLevel: stats.primaryLevel,
    speedLevel: 0,
    launching: false,
    launchTimer: 0,
    launchDuration: 0,
    launchFromX: x,
    launchFromZ: z,
    launchToX: x,
    launchToZ: z,
    primaryCooldown: 0.6,
    primaryCooldownMax: 0.6,
    secondaryType,
    secondaryAmmo,
    secondaryMaxAmmo,
    secondaryCooldown: entry.enemyType === 'MINELAYER' ? 1.8 : 0.9,
    secondaryCooldownMax: entry.enemyType === 'MINELAYER' ? 1.8 : 0.9,
    equipment: entry.equipment,
    inForest: map.isPointInForest(x, z),
    onSnow: map.isPointOnSnow(x, z),
    moving: false,
    baseSpeed: stats.speed,
    hullTurnRate: ENEMY_HULL_TURN_RATE,
    turretTurnRate: ENEMY_TURRET_TURN_RATE,
    respawnTimer: 0,
    fireDotTimer: 0,
    aiMoveYaw: Math.PI,
    aiDecisionTimer: 0.15,
    aiFireCooldown: stats.fireInterval * 0.6,
    aiStuckTimer: 0,
    aiNearBaseWarnTimer: 0,
  };
}

function chooseBestSteeringYaw(
  enemy: TankState3D,
  desiredYaw: number,
  map: VoxelMap3D,
  rng: () => number,
): number {
  const amphibious = enemy.equipment === 'AMPHIBIOUS';
  const offsets = [0, 0.55, -0.55, 1.1, -1.1, Math.PI * 0.5, -Math.PI * 0.5, Math.PI];
  const probeDist = enemy.radius * 1.9;

  for (let i = 0; i < offsets.length; i++) {
    const candYaw = normalizeAngle(desiredYaw + offsets[i]);
    const fwd = yawToForward(candYaw);
    const px = enemy.x + fwd.x * probeDist;
    const pz = enemy.z + fwd.z * probeDist;
    if (map.canCircleOccupy(px, pz, enemy.radius * 0.96, amphibious)) {
      return candYaw;
    }
  }
  return normalizeAngle(enemy.aiMoveYaw + (rng() < 0.5 ? Math.PI * 0.5 : -Math.PI * 0.5));
}

export function stepEnemyAI3D(
  enemy: TankState3D,
  dt: number,
  ctx: CombatContext3D,
  rng: () => number,
  flowField?: FlowField3D,
): void {
  if (!enemy.alive || enemy.launching) return;

  // Completely frozen while trapped by SPIDER_WEB
  if (enemy.webbedTimer > 0) {
    enemy.vx = 0;
    enemy.vz = 0;
    enemy.moving = false;
    return;
  }

  const { map, player, base } = ctx;
  const amphibious = enemy.equipment === 'AMPHIBIOUS';
  enemy.aiDecisionTimer -= dt;
  enemy.aiFireCooldown = Math.max(0, enemy.aiFireCooldown - dt);
  enemy.aiNearBaseWarnTimer = Math.max(0, enemy.aiNearBaseWarnTimer - dt);

  const playerVisible =
    player.alive && !(player.equipment === 'CAMOUFLAGE' && player.inForest);
  const distToBase = Math.hypot(base.x - enemy.x, base.z - enemy.z);
  const distToPlayer = playerVisible
    ? Math.hypot(player.x - enemy.x, player.z - enemy.z)
    : Number.POSITIVE_INFINITY;

  // Emit ENEMY_NEAR_BASE warning when close to Base Eagle
  if (base.alive && distToBase <= ENEMY_NEAR_BASE_RADIUS && enemy.aiNearBaseWarnTimer <= 0) {
    enemy.aiNearBaseWarnTimer = 4.0;
    ctx.events.push({
      type: 'ENEMY_NEAR_BASE',
      tankId: enemy.id,
      x: enemy.x,
      z: enemy.z,
    });
  }

  // Decide steering direction using FlowField3D (around water, steel & through blasted brick gaps)
  if (enemy.aiDecisionTimer <= 0) {
    const chasePlayer = playerVisible && (distToPlayer < 18 || rng() < 0.3);
    const goalX = chasePlayer ? player.x : base.x;
    const goalZ = chasePlayer ? player.z : base.z;
    const goalCell = chasePlayer
      ? map.worldToCell(player.x, player.z)
      : { col: base.col, row: base.row };

    let desiredYaw = forwardToYaw(goalX - enemy.x, goalZ - enemy.z);
    if (flowField) {
      const dir = flowField.sampleDirection(
        enemy.x,
        enemy.z,
        amphibious,
        goalCell.col,
        goalCell.row,
      );
      if (dir) {
        desiredYaw = forwardToYaw(dir.dx, dir.dz);
      }
    }

    enemy.aiMoveYaw = chooseBestSteeringYaw(enemy, desiredYaw, map, rng);
    enemy.aiDecisionTimer = 0.25 + rng() * 0.28;
  }

  // Smooth hull turn + circular collision movement
  enemy.hullYaw = rotateToward(enemy.hullYaw, enemy.aiMoveYaw, enemy.hullTurnRate * dt);
  const moveFwd = yawToForward(enemy.hullYaw);
  const maxSpeed = computeTankMaxSpeed(enemy);
  const prevX = enemy.x;
  const prevZ = enemy.z;
  const collided = integrateTankMotion(
    enemy,
    moveFwd.x * maxSpeed,
    moveFwd.z * maxSpeed,
    dt,
    map,
    false,
  );

  // MINELAYER drops concealed mines periodically while patrolling
  if (
    enemy.enemyType === 'MINELAYER' &&
    enemy.secondaryType === 'MINE' &&
    enemy.secondaryCooldown <= 0 &&
    enemy.secondaryAmmo > 0
  ) {
    const placed = tryFireSecondary3D(enemy, ctx);
    if (placed) {
      const pacing = 3.4 + rng() * 2.6;
      enemy.secondaryCooldown = pacing;
      enemy.secondaryCooldownMax = pacing;
    } else {
      enemy.secondaryCooldown = 1.2;
    }
  }

  const movedDist = Math.hypot(enemy.x - prevX, enemy.z - prevZ);
  if (collided || movedDist < maxSpeed * dt * 0.2) {
    enemy.aiStuckTimer += dt;
    if (enemy.aiStuckTimer > 0.45) {
      enemy.aiStuckTimer = 0;
      let fallbackYaw = forwardToYaw(base.x - enemy.x, base.z - enemy.z);
      if (flowField) {
        const dir = flowField.sampleDirection(enemy.x, enemy.z, amphibious, base.col, base.row);
        if (dir) {
          fallbackYaw = forwardToYaw(dir.dx, dir.dz);
        }
      }
      enemy.aiMoveYaw = chooseBestSteeringYaw(
        enemy,
        normalizeAngle(fallbackYaw + (rng() - 0.5) * 1.8),
        map,
        rng,
      );
      enemy.aiDecisionTimer = 0.45;
    }
  } else {
    enemy.aiStuckTimer = Math.max(0, enemy.aiStuckTimer - dt);
  }

  // Independent 3D Turret Aiming (115 deg/s)
  let aimTargetX: number | null = null;
  let aimTargetY = TANK_TURRET_Y;
  let aimTargetZ: number | null = null;
  let wantFire = false;
  let preferSecondary = false;

  if (playerVisible && distToPlayer <= 34) {
    const los = map.raycastSegment(
      enemy.x,
      TANK_TURRET_Y,
      enemy.z,
      player.x,
      TANK_TURRET_Y,
      player.z,
    );
    if (!los) {
      aimTargetX = player.x;
      aimTargetY = TANK_TURRET_Y;
      aimTargetZ = player.z;
      wantFire = true;
      if (
        enemy.enemyType === 'ASSAULT' ||
        (enemy.enemyType === 'FLAME' && distToPlayer <= FLAME_MAX_RANGE) ||
        enemy.enemyType === 'DEMOLITION' ||
        enemy.enemyType === 'ARMOR_PIERCING'
      ) {
        preferSecondary = true;
      }
    }
  }

  if (aimTargetX === null && base.alive && distToBase <= 30) {
    const los = map.raycastSegment(
      enemy.x,
      TANK_TURRET_Y,
      enemy.z,
      base.x,
      1.1,
      base.z,
    );
    if (
      !los ||
      los.tileType === 'BASE_EAGLE' ||
      los.tileType === 'BRICK' ||
      los.tileType === 'REINFORCED_BRICK' ||
      (enemy.enemyType === 'ARMOR_PIERCING' && los.tileType === 'STEEL')
    ) {
      aimTargetX = base.x;
      aimTargetY = 1.1;
      aimTargetZ = base.z;
      wantFire = true;
      if (
        enemy.enemyType === 'ASSAULT' ||
        enemy.enemyType === 'DEMOLITION' ||
        enemy.enemyType === 'ARMOR_PIERCING'
      ) {
        preferSecondary = true;
      }
    }
  }

  // If blocked ahead by a destructible brick wall (or steel for AP), aim and breach it
  if (aimTargetX === null && collided) {
    const probe = map.raycastSegment(
      enemy.x,
      TANK_TURRET_Y,
      enemy.z,
      enemy.x + moveFwd.x * 3.5,
      TANK_TURRET_Y,
      enemy.z + moveFwd.z * 3.5,
    );
    if (
      probe &&
      (probe.tileType === 'BRICK' ||
        probe.tileType === 'REINFORCED_BRICK' ||
        (enemy.enemyType === 'ARMOR_PIERCING' && probe.tileType === 'STEEL'))
    ) {
      aimTargetX = probe.x;
      aimTargetY = probe.y;
      aimTargetZ = probe.z;
      wantFire = true;
      if (enemy.enemyType === 'DEMOLITION' || enemy.enemyType === 'ARMOR_PIERCING') {
        preferSecondary = true;
      }
    }
  }

  let desiredTurretYaw = enemy.hullYaw;
  let desiredPitch = 0;
  if (aimTargetX !== null && aimTargetZ !== null) {
    const dx = aimTargetX - enemy.x;
    const dz = aimTargetZ - enemy.z;
    const horiz = Math.hypot(dx, dz);
    desiredTurretYaw = forwardToYaw(dx, dz);
    desiredPitch = Math.max(
      PLAYER_PITCH_MIN,
      Math.min(PLAYER_PITCH_MAX, Math.atan2(aimTargetY - TANK_TURRET_Y, Math.max(0.5, horiz))),
    );
  }

  enemy.turretYaw = rotateToward(enemy.turretYaw, desiredTurretYaw, enemy.turretTurnRate * dt);
  enemy.barrelPitch = desiredPitch;

  if (wantFire && enemy.aiFireCooldown <= 0) {
    const yawErr = Math.abs(normalizeAngle(desiredTurretYaw - enemy.turretYaw));
    if (yawErr <= 0.18) {
      let fired = false;
      if (preferSecondary && enemy.secondaryType !== 'MINE' && enemy.secondaryAmmo > 0) {
        fired = tryFireSecondary3D(enemy, ctx);
      }
      if (!fired) {
        fired = tryFirePrimary3D(enemy, ctx);
      }
      if (fired) {
        const stats = getEnemyBaseStats(enemy.enemyType ?? 'STANDARD');
        enemy.aiFireCooldown =
          enemy.enemyType === 'ASSAULT' && preferSecondary
            ? 0.22 + rng() * 0.12
            : stats.fireInterval * (0.85 + rng() * 0.35);
      }
    }
  }
}
