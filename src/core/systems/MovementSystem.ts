import {
  CORNER_ASSIST_PX,
  HALF_TILE_SIZE,
  SNOW_SLIDE_DISTANCE_PX,
} from '../config/constants.ts';
import { directionToVector } from '../entities/Projectile.ts';
import type { Tank } from '../entities/Tank.ts';
import type { TileMap } from '../map/TileMap.ts';
import type { Direction } from '../types.ts';

function isVertical(dir: Direction): boolean {
  return dir === 'UP' || dir === 'DOWN';
}

export function rectsOverlap(
  ax: number,
  ay: number,
  aw: number,
  ah: number,
  bx: number,
  by: number,
  bw: number,
  bh: number,
): boolean {
  const eps = 0.001;
  return (
    ax + aw > bx + eps &&
    ax < bx + bw - eps &&
    ay + ah > by + eps &&
    ay < by + bh - eps
  );
}

export function canTankPlaceAt(
  tank: Tank,
  x: number,
  y: number,
  map: TileMap,
  allTanks: readonly Tank[],
): boolean {
  if (!map.canTankOccupy(x, y, tank.width, tank.height, tank.equipment)) {
    return false;
  }

  for (const other of allTanks) {
    if (other.id === tank.id || !other.alive) {
      continue;
    }
    // If already overlapping (e.g. respawn edge case), allow separating movement.
    if (
      rectsOverlap(
        tank.x,
        tank.y,
        tank.width,
        tank.height,
        other.x,
        other.y,
        other.width,
        other.height,
      )
    ) {
      continue;
    }
    if (
      rectsOverlap(
        x,
        y,
        tank.width,
        tank.height,
        other.x,
        other.y,
        other.width,
        other.height,
      )
    ) {
      return false;
    }
  }

  return true;
}

/**
 * Corner-assist snapping (GDD 4.1):
 * Aligns perpendicular axis to nearest half-tile grid line when within tolerance (~0.45 half-tile).
 */
function applyCornerAssist(
  tank: Tank,
  moveDir: Direction,
  map: TileMap,
  allTanks: readonly Tank[],
): void {
  if (isVertical(moveDir)) {
    const snappedX = Math.round(tank.x / HALF_TILE_SIZE) * HALF_TILE_SIZE;
    const dist = Math.abs(tank.x - snappedX);
    if (dist > 0.0001 && dist <= CORNER_ASSIST_PX) {
      if (canTankPlaceAt(tank, snappedX, tank.y, map, allTanks)) {
        tank.x = snappedX;
        return;
      }
    }
    // Fallback: if turning into a doorway whose open lane is the other adjacent half-tile
    const altX =
      snappedX > tank.x
        ? Math.floor(tank.x / HALF_TILE_SIZE) * HALF_TILE_SIZE
        : Math.ceil(tank.x / HALF_TILE_SIZE) * HALF_TILE_SIZE;
    const altDist = Math.abs(tank.x - altX);
    if (altDist > 0.0001 && altDist <= CORNER_ASSIST_PX) {
      const { dy } = directionToVector(moveDir);
      if (
        canTankPlaceAt(tank, altX, tank.y, map, allTanks) &&
        canTankPlaceAt(tank, altX, tank.y + dy * 2, map, allTanks)
      ) {
        tank.x = altX;
      }
    }
  } else {
    const snappedY = Math.round(tank.y / HALF_TILE_SIZE) * HALF_TILE_SIZE;
    const dist = Math.abs(tank.y - snappedY);
    if (dist > 0.0001 && dist <= CORNER_ASSIST_PX) {
      if (canTankPlaceAt(tank, tank.x, snappedY, map, allTanks)) {
        tank.y = snappedY;
        return;
      }
    }
    const altY =
      snappedY > tank.y
        ? Math.floor(tank.y / HALF_TILE_SIZE) * HALF_TILE_SIZE
        : Math.ceil(tank.y / HALF_TILE_SIZE) * HALF_TILE_SIZE;
    const altDist = Math.abs(tank.y - altY);
    if (altDist > 0.0001 && altDist <= CORNER_ASSIST_PX) {
      const { dx } = directionToVector(moveDir);
      if (
        canTankPlaceAt(tank, tank.x, altY, map, allTanks) &&
        canTankPlaceAt(tank, tank.x + dx * 2, altY, map, allTanks)
      ) {
        tank.y = altY;
      }
    }
  }
}

/**
 * Moves a tank along `moveDir` by up to `distance` px, stopping cleanly flush against obstacles.
 * Returns actual distance moved (px).
 */
function advanceTank(
  tank: Tank,
  moveDir: Direction,
  distance: number,
  map: TileMap,
  allTanks: readonly Tank[],
): number {
  if (distance <= 0) {
    return 0;
  }

  const { dx, dy } = directionToVector(moveDir);
  const targetX = tank.x + dx * distance;
  const targetY = tank.y + dy * distance;

  if (canTankPlaceAt(tank, targetX, targetY, map, allTanks)) {
    tank.x = targetX;
    tank.y = targetY;
    return distance;
  }

  // Binary search for clean pixel-flush contact against obstacle
  let lo = 0;
  let hi = distance;
  for (let i = 0; i < 10; i++) {
    const mid = (lo + hi) / 2;
    if (canTankPlaceAt(tank, tank.x + dx * mid, tank.y + dy * mid, map, allTanks)) {
      lo = mid;
    } else {
      hi = mid;
    }
  }

  if (lo > 0.01) {
    tank.x += dx * lo;
    tank.y += dy * lo;
    // Snap tiny floating-point noise to exact half-tile edge if very close
    if (dx !== 0) {
      const near = Math.round(tank.x / HALF_TILE_SIZE) * HALF_TILE_SIZE;
      if (Math.abs(tank.x - near) < 0.05 && canTankPlaceAt(tank, near, tank.y, map, allTanks)) {
        tank.x = near;
      }
    } else {
      const near = Math.round(tank.y / HALF_TILE_SIZE) * HALF_TILE_SIZE;
      if (Math.abs(tank.y - near) < 0.05 && canTankPlaceAt(tank, tank.x, near, map, allTanks)) {
        tank.y = near;
      }
    }
    return lo;
  }

  return 0;
}

export interface MoveResult {
  movedDistance: number;
  blocked: boolean;
}

/**
 * Steps a single tank's movement for one fixed tick.
 * Enforces:
 * - Strict 4-direction movement
 * - Half-tile corner-assist snapping
 * - River blocking (passable only with AMPHIBIOUS gear)
 * - Snow inertia sliding (disabled with SNOW_TREADS gear)
 * - Tank-to-tank non-overlap (including 1P/2P)
 */
export function moveTank(
  tank: Tank,
  requestedDir: Direction | null,
  dt: number,
  map: TileMap,
  allTanks: readonly Tank[],
): MoveResult {
  if (!tank.alive) {
    tank.moving = false;
    tank.sliding = false;
    return { movedDistance: 0, blocked: false };
  }

  const onSnowBefore = map.isRectTouchingType(
    tank.x,
    tank.y,
    tank.width,
    tank.height,
    'SNOW',
  );
  const hasSnowTreads = tank.equipment === 'SNOW_TREADS';

  if (hasSnowTreads) {
    tank.slideRemainingPx = 0;
    tank.slideDirection = null;
    tank.sliding = false;
  }

  const stepDist = tank.getMoveSpeed() * dt;
  let movedDistance = 0;
  let blocked = false;

  if (requestedDir !== null) {
    const axisChanged = isVertical(requestedDir) !== isVertical(tank.direction);
    tank.direction = requestedDir;

    // Align perpendicular axis to half-tile line when turning or slightly misaligned
    if (axisChanged || true) {
      applyCornerAssist(tank, requestedDir, map, allTanks);
    }

    movedDistance = advanceTank(tank, requestedDir, stepDist, map, allTanks);
    blocked = movedDistance < stepDist * 0.25;
    tank.moving = movedDistance > 0.01;
    tank.sliding = false;

    const onSnowAfter = map.isRectTouchingType(
      tank.x,
      tank.y,
      tank.width,
      tank.height,
      'SNOW',
    );

    if (!hasSnowTreads && (onSnowBefore || onSnowAfter) && movedDistance > 0.01) {
      tank.slideDirection = requestedDir;
      tank.slideRemainingPx = SNOW_SLIDE_DISTANCE_PX;
      tank.wasOnSnow = true;
    } else if (!onSnowAfter) {
      tank.slideRemainingPx = 0;
      tank.slideDirection = null;
      tank.wasOnSnow = false;
    }
  } else if (
    !hasSnowTreads &&
    tank.slideRemainingPx > 0 &&
    tank.slideDirection !== null &&
    (onSnowBefore || tank.wasOnSnow)
  ) {
    // Snow inertia slide on key release
    const slideStep = Math.min(stepDist, tank.slideRemainingPx);
    applyCornerAssist(tank, tank.slideDirection, map, allTanks);
    movedDistance = advanceTank(tank, tank.slideDirection, slideStep, map, allTanks);

    if (movedDistance < slideStep * 0.5) {
      // Hit an obstacle while sliding: stop immediately
      tank.slideRemainingPx = 0;
      tank.slideDirection = null;
      tank.sliding = false;
      tank.moving = false;
      tank.wasOnSnow = false;
      blocked = true;
    } else {
      tank.slideRemainingPx = Math.max(0, tank.slideRemainingPx - movedDistance);
      tank.sliding = tank.slideRemainingPx > 0.01;
      tank.moving = movedDistance > 0.01;
      if (tank.slideRemainingPx <= 0.01) {
        tank.slideRemainingPx = 0;
        tank.slideDirection = null;
        tank.sliding = false;
        tank.wasOnSnow = false;
      }
    }
  } else {
    tank.moving = false;
    tank.sliding = false;
    tank.slideRemainingPx = 0;
    tank.slideDirection = null;
    tank.wasOnSnow = false;
  }

  if (movedDistance > 0) {
    tank.treadFrame += movedDistance * 0.25;
  }

  tank.inForest = map.isRectTouchingType(
    tank.x,
    tank.y,
    tank.width,
    tank.height,
    'FOREST',
  );

  return { movedDistance, blocked };
}
