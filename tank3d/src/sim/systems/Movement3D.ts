import {
  NORMAL_ACCEL_FACTOR,
  PLAYER_PITCH_MAX,
  PLAYER_PITCH_MIN,
  PLAYER_REVERSE_FACTOR,
  RAINBOW_SPEED_MULTIPLIER,
  SNOW_ACCEL_FACTOR,
  forwardToYaw,
  normalizeAngle,
  rotateToward,
  yawToForward,
  yawToRight,
} from '../constants.ts';
import type { TankState3D } from '../state.ts';
import type { PlayerIntent3D } from '../types.ts';
import type { VoxelMap3D } from '../world/VoxelMap3D.ts';

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function computeTankMaxSpeed(tank: TankState3D): number {
  let speed = tank.baseSpeed;
  if (tank.equipment === 'RAINBOW_FRAME') {
    speed *= RAINBOW_SPEED_MULTIPLIER;
  }
  if (tank.slowedTimer > 0) {
    speed *= 0.55;
  }
  if (tank.webbedTimer > 0) {
    speed *= 0.35;
  }
  return speed;
}

export function integrateTankMotion(
  tank: TankState3D,
  targetVx: number,
  targetVz: number,
  dt: number,
  map: VoxelMap3D,
  isSteeringInPlace = false,
): boolean {
  const onSnow = map.isPointOnSnow(tank.x, tank.z);
  const accelFactor =
    onSnow && tank.equipment !== 'SNOW_TREADS' ? SNOW_ACCEL_FACTOR : NORMAL_ACCEL_FACTOR;
  const blend = 1 - Math.exp(-accelFactor * dt);

  tank.vx += (targetVx - tank.vx) * blend;
  tank.vz += (targetVz - tank.vz) * blend;

  if (Math.abs(targetVx) < 1e-4 && Math.abs(targetVz) < 1e-4) {
    const speedSq = tank.vx * tank.vx + tank.vz * tank.vz;
    const stopEps = onSnow && tank.equipment !== 'SNOW_TREADS' ? 0.02 : 0.06;
    if (speedSq < stopEps * stopEps) {
      tank.vx = 0;
      tank.vz = 0;
    }
  }

  const intendedX = tank.x + tank.vx * dt;
  const intendedZ = tank.z + tank.vz * dt;
  const amphibious = tank.equipment === 'AMPHIBIOUS';
  const res = map.resolveCircleCollision(intendedX, intendedZ, tank.radius, amphibious);

  if (res.collided && dt > 1e-6) {
    const pushX = res.x - intendedX;
    const pushZ = res.z - intendedZ;
    const pushLen = Math.hypot(pushX, pushZ);
    if (pushLen > 1e-6) {
      const nx = pushX / pushLen;
      const nz = pushZ / pushLen;
      const vn = tank.vx * nx + tank.vz * nz;
      if (vn < 0) {
        tank.vx -= vn * nx;
        tank.vz -= vn * nz;
      }
    }
  }

  tank.x = res.x;
  tank.z = res.z;
  tank.inForest = map.isPointInForest(tank.x, tank.z);
  tank.onSnow = map.isPointOnSnow(tank.x, tank.z);
  tank.moving = Math.hypot(tank.vx, tank.vz) > 0.2 || isSteeringInPlace;
  return res.collided;
}

export function stepPlayerMovement3D(
  player: TankState3D,
  intent: PlayerIntent3D,
  dt: number,
  map: VoxelMap3D,
): void {
  if (!player.alive) {
    player.vx = 0;
    player.vz = 0;
    player.moving = false;
    return;
  }

  const moveForward = clamp(intent.moveForward, -1, 1);
  const moveRight = clamp(intent.moveRight, -1, 1);
  const maxSpeed = computeTankMaxSpeed(player);

  let targetVx = 0;
  let targetVz = 0;
  let steeringInPlace = false;

  if (intent.drivingMode === 'TANK_STEER') {
    // Mode 1: A/D rotates hull directly (-moveRight because +yaw is CCW/left), W/S drives along hullYaw.
    if (Math.abs(moveRight) > 0.001) {
      player.hullYaw = normalizeAngle(player.hullYaw - moveRight * player.hullTurnRate * dt);
      steeringInPlace = true;
    }
    if (Math.abs(moveForward) > 0.001) {
      const fwd = yawToForward(player.hullYaw);
      const speedMult = moveForward < 0 ? PLAYER_REVERSE_FACTOR : 1.0;
      targetVx = fwd.x * moveForward * maxSpeed * speedMult;
      targetVz = fwd.z * moveForward * maxSpeed * speedMult;
    }
  } else {
    // Mode 2 (CAMERA_RELATIVE, default): W/A/S/D relative to cameraYaw, hull smoothly aligns to move vector.
    const camFwd = yawToForward(intent.cameraYaw);
    const camRight = yawToRight(intent.cameraYaw);
    const desX = camFwd.x * moveForward + camRight.x * moveRight;
    const desZ = camFwd.z * moveForward + camRight.z * moveRight;
    const mag = Math.hypot(desX, desZ);

    if (mag > 0.001) {
      const dirX = desX / mag;
      const dirZ = desZ / mag;
      const scale = Math.min(1, mag);
      targetVx = dirX * maxSpeed * scale;
      targetVz = dirZ * maxSpeed * scale;
      const desiredHullYaw = forwardToYaw(dirX, dirZ);
      player.hullYaw = rotateToward(player.hullYaw, desiredHullYaw, player.hullTurnRate * dt);
    }
  }

  // Independent 360-degree turret tracking & barrel pitch clamping
  player.turretYaw = rotateToward(player.turretYaw, intent.aimYaw, player.turretTurnRate * dt);
  player.barrelPitch = clamp(intent.aimPitch, PLAYER_PITCH_MIN, PLAYER_PITCH_MAX);

  integrateTankMotion(player, targetVx, targetVz, dt, map, steeringInPlace);
}

export function resolveTankPairCollisions3D(tanks: readonly TankState3D[], map: VoxelMap3D): void {
  const n = tanks.length;
  for (let i = 0; i < n; i++) {
    const a = tanks[i];
    if (!a.alive) continue;
    for (let j = i + 1; j < n; j++) {
      const b = tanks[j];
      if (!b.alive) continue;

      let dx = b.x - a.x;
      let dz = b.z - a.z;
      const minDist = a.radius + b.radius;
      const distSq = dx * dx + dz * dz;

      if (distSq >= minDist * minDist) {
        continue;
      }

      let dist = Math.sqrt(distSq);
      if (dist < 1e-6) {
        dx = 1;
        dz = 0;
        dist = 1;
      }

      const overlap = (minDist - dist) * 0.5;
      const nx = dx / dist;
      const nz = dz / dist;

      const resA = map.resolveCircleCollision(
        a.x - nx * overlap,
        a.z - nz * overlap,
        a.radius,
        a.equipment === 'AMPHIBIOUS',
      );
      a.x = resA.x;
      a.z = resA.z;

      const resB = map.resolveCircleCollision(
        b.x + nx * overlap,
        b.z + nz * overlap,
        b.radius,
        b.equipment === 'AMPHIBIOUS',
      );
      b.x = resB.x;
      b.z = resB.z;
    }
  }
}
