import type { Planet, SurfaceSample, Vec2 } from './types';

export function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function len(x: number, y: number): number {
  return Math.hypot(x, y);
}

export function normalize(x: number, y: number): Vec2 {
  const l = Math.hypot(x, y);
  if (l < 1e-6) return { x: 0, y: -1 };
  return { x: x / l, y: y / l };
}

export function dot(ax: number, ay: number, bx: number, by: number): number {
  return ax * bx + ay * by;
}

export function rotateVec(x: number, y: number, angle: number): Vec2 {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return { x: x * c - y * s, y: x * s + y * c };
}

export function angleDiff(a: number, b: number): number {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

/**
 * Unified signed distance & closest surface point for Circle and Oriented Rounded Box planets.
 * Works seamlessly around rounded corners with continuous surface normal!
 */
export function samplePlanetSurface(planet: Planet, px: number, py: number): SurfaceSample {
  if (planet.shape === 'circle') {
    const dx = px - planet.x;
    const dy = py - planet.y;
    const distCenter = Math.hypot(dx, dy);
    const n = distCenter > 1e-5 ? { x: dx / distCenter, y: dy / distCenter } : { x: 0, y: -1 };
    const closest = {
      x: planet.x + n.x * planet.radius,
      y: planet.y + n.y * planet.radius,
    };
    return {
      distance: distCenter - planet.radius,
      closest,
      normal: n,
      tangentCW: { x: -n.y, y: n.x },
    };
  }

  // Oriented Rounded Box
  const dx = px - planet.x;
  const dy = py - planet.y;
  const cos = Math.cos(-planet.rotation);
  const sin = Math.sin(-planet.rotation);
  const lx = dx * cos - dy * sin;
  const ly = dx * sin + dy * cos;

  const cr = Math.min(planet.cornerR, planet.halfW - 2, planet.halfH - 2);
  const innerW = Math.max(1, planet.halfW - cr);
  const innerH = Math.max(1, planet.halfH - cr);

  const qx = clamp(lx, -innerW, innerW);
  const qy = clamp(ly, -innerH, innerH);
  const rx = lx - qx;
  const ry = ly - qy;
  const rLen = Math.hypot(rx, ry);

  let localNx: number;
  let localNy: number;
  let localCx: number;
  let localCy: number;
  let signedDist: number;

  if (rLen > 1e-5) {
    // Outside inner core rectangle
    localNx = rx / rLen;
    localNy = ry / rLen;
    localCx = qx + localNx * cr;
    localCy = qy + localNy * cr;
    signedDist = rLen - cr;
  } else {
    // Deep inside inner core rectangle: push out to nearest face
    const distToX = innerW - Math.abs(lx);
    const distToY = innerH - Math.abs(ly);
    if (distToX < distToY) {
      localNx = lx >= 0 ? 1 : -1;
      localNy = 0;
      localCx = localNx * planet.halfW;
      localCy = ly;
      signedDist = -(distToX + cr);
    } else {
      localNx = 0;
      localNy = ly >= 0 ? 1 : -1;
      localCx = lx;
      localCy = localNy * planet.halfH;
      signedDist = -(distToY + cr);
    }
  }

  // Transform back to world space
  const wCos = Math.cos(planet.rotation);
  const wSin = Math.sin(planet.rotation);
  const normal = {
    x: localNx * wCos - localNy * wSin,
    y: localNx * wSin + localNy * wCos,
  };
  const closest = {
    x: planet.x + (localCx * wCos - localCy * wSin),
    y: planet.y + (localCx * wSin + localCy * wCos),
  };

  return {
    distance: signedDist,
    closest,
    normal,
    tangentCW: { x: -normal.y, y: normal.x },
  };
}

/**
 * Given a planet and a local polar angle (radians), finds the surface point and outward normal
 * along that ray from the planet center.
 */
export function pointOnPlanetAtAngle(
  planet: Planet,
  localAngle: number,
  altitude = 0
): { x: number; y: number; nx: number; ny: number } {
  const worldAngle = localAngle + planet.rotation;
  const dirX = Math.cos(worldAngle);
  const dirY = Math.sin(worldAngle);
  const probeDist = Math.max(planet.radius, planet.halfW, planet.halfH) + 80;
  const sample = samplePlanetSurface(
    planet,
    planet.x + dirX * probeDist,
    planet.y + dirY * probeDist
  );
  return {
    x: sample.closest.x + sample.normal.x * altitude,
    y: sample.closest.y + sample.normal.y * altitude,
    nx: sample.normal.x,
    ny: sample.normal.y,
  };
}

/**
 * Approximate outer radius of a planet for spacing & generation checks.
 */
export function planetOuterRadius(planet: Planet): number {
  if (planet.shape === 'circle') return planet.radius;
  return Math.hypot(planet.halfW, planet.halfH);
}

/**
 * Deterministic seeded PRNG (Mulberry32)
 */
export function createRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
