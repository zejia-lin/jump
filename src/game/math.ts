import type { Planet, RaycastHit, SurfaceSample, Vec2 } from './types';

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

export function isPlanetSolid(p: Planet): boolean {
  if (p.kind === 'crumble' && p.crumbleState === 'collapsed') return false;
  if (p.kind === 'phase' && p.phaseState === 'ghost') return false;
  return true;
}

/**
 * Unified signed distance & closest surface point for Circle and Oriented Rounded Box planets.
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
    localNx = rx / rLen;
    localNy = ry / rLen;
    localCx = qx + localNx * cr;
    localCy = qy + localNy * cr;
    signedDist = rLen - cr;
  } else {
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
 * Exact raycast against all solid planets (circles & oriented rounded boxes).
 * Powers natural laser cover (planets & orbiting moons block beams!) and Star Prism Cannon reflection!
 */
export function raycastPlanets(
  planets: Planet[],
  ox: number,
  oy: number,
  dx: number,
  dy: number,
  maxDist: number,
  ignorePlanetId: number | null = null
): RaycastHit | null {
  const dir = normalize(dx, dy);
  let best: RaycastHit | null = null;
  let bestDist = maxDist;

  for (const p of planets) {
    if (!isPlanetSolid(p) || p.id === ignorePlanetId) continue;

    // Fast bounding sphere reject
    const outerR = planetOuterRadius(p) + 2;
    const toCx = p.x - ox;
    const toCy = p.y - oy;
    const proj = toCx * dir.x + toCy * dir.y;
    if (proj < -outerR || proj - outerR > bestDist) continue;
    const perpSq = toCx * toCx + toCy * toCy - proj * proj;
    if (perpSq > outerR * outerR) continue;

    if (p.shape === 'circle') {
      const rSq = p.radius * p.radius;
      if (perpSq > rSq) continue;
      const thc = Math.sqrt(Math.max(0, rSq - perpSq));
      const t = proj - thc;
      if (t >= 2 && t < bestDist) {
        const hx = ox + dir.x * t;
        const hy = oy + dir.y * t;
        const n = normalize(hx - p.x, hy - p.y);
        bestDist = t;
        best = { distance: t, point: { x: hx, y: hy }, normal: n, planetId: p.id };
      }
    } else {
      // Sphere-trace SDF for oriented rounded box (converges in <= 18 iterations with sub-pixel accuracy)
      let t = Math.max(2, proj - outerR);
      const tMax = Math.min(bestDist, proj + outerR);
      for (let step = 0; step < 22 && t < tMax; step++) {
        const px = ox + dir.x * t;
        const py = oy + dir.y * t;
        const s = samplePlanetSurface(p, px, py);
        if (s.distance <= 0.75) {
          bestDist = t;
          best = { distance: t, point: { x: px, y: py }, normal: s.normal, planetId: p.id };
          break;
        }
        t += Math.max(1.2, s.distance);
      }
    }
  }

  return best;
}

export function pointToSegmentDist(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number
): number {
  const abx = bx - ax;
  const aby = by - ay;
  const lenSq = abx * abx + aby * aby;
  if (lenSq < 1e-6) return Math.hypot(px - ax, py - ay);
  const t = clamp(((px - ax) * abx + (py - ay) * aby) / lenSq, 0, 1);
  return Math.hypot(px - (ax + abx * t), py - (ay + aby * t));
}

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

export function planetOuterRadius(planet: Planet): number {
  if (planet.shape === 'circle') return planet.radius;
  return Math.hypot(planet.halfW, planet.halfH);
}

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
