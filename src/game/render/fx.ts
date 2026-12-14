import { clamp, isPlanetSolid, pointOnPlanetAtAngle } from '../math';
import type {
  BeamHazard,
  BiomePalette,
  BlackHole,
  FloatingText,
  LaserRayFx,
  LevelState,
  LightningBolt,
  LockTarget,
  MeleeSwingFx,
  OrbitSatellite,
  Particle,
  Planet,
  PlayerState,
  PlayerSummon,
  Projectile,
  SlashEffect,
  SurfaceWave,
  TetherBeam,
} from '../types';
import {
  TWO_PI,
  drawFourPointStar,
  drawRegularPolygon,
  hash2D,
  tracePlanetPath,
  traceRoundedRect,
  type RenderCamera,
} from './world';

// ============================================================================
// UNIFIED FRIEND-VS-FOE VISUAL LANGUAGE PALETTE
// ============================================================================

// Friendly (Player): Luminous Cool Cyan / Aqua / Electric Sky + Pure White Core
const FRIENDLY_CYAN = '#48f5ff';
const FRIENDLY_AQUA = '#00f5d4';
const FRIENDLY_SKY = '#74b9ff';
const FRIENDLY_CORE = '#ffffff';
const FRIENDLY_HALO = 'rgba(72, 245, 255, 0.26)';
const FRIENDLY_STARFIRE_GOLD = '#ffeaa7';

// Hostile (Enemy): High-Contrast Threat Crimson / Hazard Orange + Dark Ink Ring + Hot Warning Core
const ENEMY_CRIMSON = '#ff2442';
const ENEMY_ORANGE = '#ff5722';
const ENEMY_INK = '#1c040a';
const ENEMY_CORE = '#fff1a8';
const ENEMY_HALO = 'rgba(255, 36, 66, 0.34)';
const ENEMY_OUTLINE_WIDTH = 2.4;

// ============================================================================
// 1. AUTO-LOCK RETICLE & AIM LINE
// ============================================================================

export function renderAutoLockReticle(
  ctx: CanvasRenderingContext2D,
  player: PlayerState,
  target: LockTarget | null,
  time: number
): void {
  if (!target || player.eaten) return;

  const isMissile = target.kind === 'missile';
  const isBoss = target.kind === 'boss_core' || target.kind === 'boss_body';
  const color = isMissile ? '#ff9f43' : isBoss ? '#ff6b81' : '#5cf2ff';
  const pulse = 1 + 0.08 * Math.sin(time * 9);
  const r = (target.radius + 11) * pulse;

  // Faint dotted aim line from player toward locked target
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(player.x, player.y);
  ctx.lineTo(target.x, target.y);
  ctx.strokeStyle = color;
  ctx.globalAlpha = 0.22;
  ctx.lineWidth = 1.5;
  ctx.setLineDash([5, 8]);
  ctx.lineDashOffset = -time * 32;
  ctx.stroke();
  ctx.setLineDash([]);

  // Crisp rotating 4-bracket target reticle
  ctx.translate(target.x, target.y);
  ctx.rotate(time * 1.9);
  ctx.globalAlpha = 0.92;
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.2;
  ctx.lineCap = 'round';

  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    ctx.beginPath();
    ctx.arc(0, 0, r, a - 0.36, a + 0.36);
    ctx.stroke();

    const ix = Math.cos(a) * (r - 4.5);
    const iy = Math.sin(a) * (r - 4.5);
    const ox = Math.cos(a) * (r + 3.5);
    const oy = Math.sin(a) * (r + 3.5);
    ctx.beginPath();
    ctx.moveTo(ix, iy);
    ctx.lineTo(ox, oy);
    ctx.stroke();
  }
  ctx.restore();
}

// ============================================================================
// 2. SURFACE WAVES (Glowing Shock-Arcs Racing Along Planet Surfaces!)
// ============================================================================

function renderSurfaceWave(
  ctx: CanvasRenderingContext2D,
  wave: SurfaceWave,
  host: Planet
): void {
  const frac = clamp(wave.life / Math.max(0.001, wave.maxLife), 0, 1);
  const arcSpan = 0.48;
  const steps = 10;

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Sample arc along exact planet surface (works for both circle and rounded box!)
  const pts: { x: number; y: number }[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const sampleAngle = wave.angle - wave.dir * t * arcSpan;
    const lift = 6 + (1 - t) * 7;
    const p = pointOnPlanetAtAngle(host, sampleAngle, lift);
    pts.push({ x: p.x, y: p.y });
  }

  if (pts.length >= 2) {
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) {
      ctx.lineTo(pts[i].x, pts[i].y);
    }

    const head = pts[0];

    if (wave.fromPlayer) {
      // Friendly luminous cyan surface shock-arc (no dark danger border)
      ctx.strokeStyle = FRIENDLY_CYAN;
      ctx.globalAlpha = frac * 0.42;
      ctx.lineWidth = wave.radius * 1.15;
      ctx.stroke();

      ctx.strokeStyle = FRIENDLY_AQUA;
      ctx.globalAlpha = frac * 0.95;
      ctx.lineWidth = wave.radius * 0.52;
      ctx.stroke();

      ctx.strokeStyle = FRIENDLY_CORE;
      ctx.globalAlpha = frac;
      ctx.lineWidth = 2.6;
      ctx.stroke();

      // Bright luminous cyan-white leading crest flare
      ctx.fillStyle = FRIENDLY_CYAN;
      ctx.globalAlpha = frac * 0.6;
      drawFourPointStar(ctx, head.x, head.y, 12.5 * frac + 2.5, 4.4 * frac + 1.2);
      ctx.fill();

      ctx.fillStyle = FRIENDLY_CORE;
      ctx.globalAlpha = frac;
      drawFourPointStar(ctx, head.x, head.y, 8.5 * frac + 2, 3.0 * frac + 1);
      ctx.fill();
    } else {
      // Hostile high-contrast crimson surface wave with thick dark ink border
      ctx.strokeStyle = ENEMY_CRIMSON;
      ctx.globalAlpha = frac * 0.38;
      ctx.lineWidth = wave.radius * 1.3;
      ctx.stroke();

      // Dark ink contrast outline so hostile wave pops on any biome sky
      ctx.strokeStyle = ENEMY_INK;
      ctx.globalAlpha = frac * 0.96;
      ctx.lineWidth = wave.radius * 0.56 + ENEMY_OUTLINE_WIDTH * 2;
      ctx.stroke();

      // Vivid Crimson-Red wave body
      ctx.strokeStyle = ENEMY_CRIMSON;
      ctx.globalAlpha = frac * 0.98;
      ctx.lineWidth = wave.radius * 0.56;
      ctx.stroke();

      // Blazing Hazard Orange inner ridge
      ctx.strokeStyle = ENEMY_ORANGE;
      ctx.globalAlpha = frac * 0.92;
      ctx.lineWidth = Math.max(2.6, wave.radius * 0.3);
      ctx.stroke();

      // Hot yellow-white warning crest edge
      ctx.strokeStyle = ENEMY_CORE;
      ctx.globalAlpha = frac;
      ctx.lineWidth = 2.0;
      ctx.stroke();

      // Dark-inked crimson & hot yellow-white leading flare
      ctx.fillStyle = ENEMY_CRIMSON;
      ctx.strokeStyle = ENEMY_INK;
      ctx.lineWidth = ENEMY_OUTLINE_WIDTH;
      ctx.globalAlpha = frac;
      drawFourPointStar(ctx, head.x, head.y, 10.5 * frac + 2.5, 4.2 * frac + 1.2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = ENEMY_CORE;
      drawFourPointStar(ctx, head.x, head.y, 6.2 * frac + 1.4, 2.3 * frac + 0.8);
      ctx.fill();
    }
  }

  ctx.restore();
}

export function renderSurfaceWaves(
  ctx: CanvasRenderingContext2D,
  level: LevelState,
  planetMap: Map<number, Planet>
): void {
  for (const w of level.surfaceWaves) {
    if (w.dead) continue;
    const host = planetMap.get(w.planetId);
    if (!host || !isPlanetSolid(host)) continue;
    renderSurfaceWave(ctx, w, host);
  }
}

// ============================================================================
// 3. BLACK HOLES (Dark Void Core + Unified Cyan Friendly / Crimson Enemy Rings)
// ============================================================================

function renderBlackHole(
  ctx: CanvasRenderingContext2D,
  bh: BlackHole,
  time: number
): void {
  const frac = clamp(bh.timer / Math.max(0.01, bh.maxTimer), 0, 1);
  const isFriendly = bh.fromPlayer;
  const pulseFreq = bh.overloaded ? 26 : isFriendly ? 10 : 16;
  const pulseAmp = isFriendly ? 0.07 : 0.12;
  const pulse = 1 + pulseAmp * Math.sin(time * pulseFreq + bh.id);
  const coreR = Math.max(8, bh.radius * (0.75 + 0.25 * Math.sin(frac * Math.PI)));

  ctx.save();
  ctx.translate(bh.x, bh.y);

  // Outer gravitational pull field halo
  const pullGrad = ctx.createRadialGradient(0, 0, coreR, 0, 0, bh.pullRadius);
  if (isFriendly) {
    pullGrad.addColorStop(0, bh.overloaded ? 'rgba(72, 245, 255, 0.36)' : 'rgba(72, 245, 255, 0.25)');
    pullGrad.addColorStop(0.65, 'rgba(0, 245, 212, 0.08)');
    pullGrad.addColorStop(1, 'rgba(10, 32, 48, 0)');
  } else {
    pullGrad.addColorStop(0, bh.overloaded ? 'rgba(255, 36, 66, 0.42)' : 'rgba(255, 36, 66, 0.32)');
    pullGrad.addColorStop(0.65, 'rgba(255, 87, 34, 0.10)');
    pullGrad.addColorStop(1, 'rgba(28, 4, 10, 0)');
  }
  ctx.fillStyle = pullGrad;
  ctx.beginPath();
  ctx.arc(0, 0, bh.pullRadius, 0, TWO_PI);
  ctx.fill();

  // Inward-spiraling gravity distortion streaks
  ctx.save();
  ctx.rotate(-time * 3.2);
  ctx.strokeStyle = isFriendly
    ? (bh.overloaded ? FRIENDLY_CORE : FRIENDLY_CYAN)
    : (bh.overloaded ? ENEMY_ORANGE : ENEMY_CRIMSON);
  ctx.lineWidth = isFriendly ? 1.8 : 2.1;
  ctx.lineCap = 'round';
  for (let arm = 0; arm < 4; arm++) {
    const base = (arm * Math.PI) / 2;
    ctx.globalAlpha = isFriendly ? 0.48 : 0.56;
    ctx.beginPath();
    for (let s = 0; s <= 16; s++) {
      const t = s / 16;
      const r = coreR * 0.9 + t * (bh.pullRadius * 0.72 - coreR * 0.9);
      const a = base + t * 2.1;
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (s === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }
  ctx.restore();

  // Spinning accretion rings (Cyan for player, pulsing dark-framed Crimson for enemy)
  ctx.save();
  ctx.rotate(time * (isFriendly ? 2.6 : 3.1));

  if (isFriendly) {
    ctx.strokeStyle = FRIENDLY_CYAN;
    ctx.globalAlpha = 0.9;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.ellipse(0, 0, coreR * 1.9 * pulse, coreR * 0.78 * pulse, 0.35, 0, TWO_PI);
    ctx.stroke();

    ctx.strokeStyle = FRIENDLY_AQUA;
    ctx.globalAlpha = 0.78;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(0, 0, coreR * 1.65 * pulse, coreR * 0.65 * pulse, -0.85, 0, TWO_PI);
    ctx.stroke();
  } else {
    // Pulsing dark-bordered crimson danger rings
    const ringPulse = 1 + 0.14 * Math.sin(time * 18 + bh.id);
    ctx.beginPath();
    ctx.ellipse(0, 0, coreR * 1.92 * ringPulse, coreR * 0.8 * ringPulse, 0.35, 0, TWO_PI);
    ctx.strokeStyle = ENEMY_INK;
    ctx.globalAlpha = 0.92;
    ctx.lineWidth = 5.6;
    ctx.stroke();
    ctx.strokeStyle = ENEMY_CRIMSON;
    ctx.globalAlpha = 0.96;
    ctx.lineWidth = 3.4;
    ctx.stroke();

    ctx.beginPath();
    ctx.ellipse(0, 0, coreR * 1.68 * pulse, coreR * 0.68 * pulse, -0.85, 0, TWO_PI);
    ctx.strokeStyle = ENEMY_INK;
    ctx.globalAlpha = 0.88;
    ctx.lineWidth = 4.6;
    ctx.stroke();
    ctx.strokeStyle = ENEMY_ORANGE;
    ctx.globalAlpha = 0.9;
    ctx.lineWidth = 2.4;
    ctx.stroke();
  }
  ctx.restore();

  // Pitch-dark void event horizon center with faction-coded photon ring
  ctx.beginPath();
  ctx.arc(0, 0, coreR * pulse, 0, TWO_PI);
  ctx.fillStyle = isFriendly ? '#030b14' : '#0a0205';
  ctx.fill();

  if (isFriendly) {
    ctx.strokeStyle = FRIENDLY_CYAN;
    ctx.lineWidth = 3.0;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(3, coreR * pulse - 1.2), 0, TWO_PI);
    ctx.strokeStyle = FRIENDLY_CORE;
    ctx.lineWidth = 1.4;
    ctx.stroke();
  } else {
    ctx.strokeStyle = ENEMY_INK;
    ctx.lineWidth = 4.8;
    ctx.stroke();
    ctx.strokeStyle = ENEMY_CRIMSON;
    ctx.lineWidth = 2.6;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(3, coreR * pulse - 1.2), 0, TWO_PI);
    ctx.strokeStyle = bh.overloaded ? ENEMY_CORE : ENEMY_ORANGE;
    ctx.lineWidth = 1.3;
    ctx.stroke();
  }

  ctx.restore();
}

export function renderBlackHoles(ctx: CanvasRenderingContext2D, level: LevelState): void {
  for (const bh of level.blackHoles) {
    if (bh.dead) continue;
    renderBlackHole(ctx, bh, level.timeElapsed);
  }
}

// ============================================================================
// 4. PLAYER SUMMONS (Beacon, Defense Orbs, Wingmen, Mines, Supernova Zone)
// ============================================================================

function renderSummon(
  ctx: CanvasRenderingContext2D,
  s: PlayerSummon,
  time: number
): void {
  const frac = clamp(s.timer / Math.max(0.01, s.maxTimer), 0, 1);

  ctx.save();
  ctx.translate(s.x, s.y);

  if (s.kind === 'beacon') {
    // Singularity Beacon Tower + Gravity Pull Field
    const pulse = (time * 1.1) % 1;
    const fieldR = s.radius;

    // Translucent gravity capture zone
    const g = ctx.createRadialGradient(0, 0, 8, 0, 0, fieldR);
    g.addColorStop(0, 'rgba(255, 159, 67, 0.24)');
    g.addColorStop(0.65, 'rgba(199, 125, 255, 0.1)');
    g.addColorStop(1, 'rgba(199, 125, 255, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, fieldR, 0, TWO_PI);
    ctx.fill();

    // Contracting inward gravity ring
    ctx.beginPath();
    ctx.arc(0, 0, fieldR * (1 - pulse), 0, TWO_PI);
    ctx.strokeStyle = s.color;
    ctx.globalAlpha = pulse * 0.65;
    ctx.lineWidth = 2;
    ctx.stroke();

    // Outer dashed boundary
    ctx.beginPath();
    ctx.arc(0, 0, fieldR, 0, TWO_PI);
    ctx.strokeStyle = '#ff9f43';
    ctx.globalAlpha = 0.45;
    ctx.lineWidth = 1.6;
    ctx.setLineDash([7, 7]);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;

    // Sci-fi beacon tower silhouette
    ctx.beginPath();
    ctx.moveTo(-9, 10);
    ctx.lineTo(-4, -10);
    ctx.lineTo(4, -10);
    ctx.lineTo(9, 10);
    ctx.closePath();
    ctx.fillStyle = '#1b1128';
    ctx.fill();
    ctx.strokeStyle = '#ff9f43';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Glowing beacon orb at top
    ctx.beginPath();
    ctx.arc(0, -13, 5.5 + Math.sin(time * 12) * 1.2, 0, TWO_PI);
    ctx.fillStyle = '#ffd166';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, -13, 2.5, 0, TWO_PI);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
  } else if (s.kind === 'defense_orb') {
    // Orbiting Defense Orb
    const pulse = 1 + 0.1 * Math.sin(time * 9 + s.id);
    ctx.beginPath();
    ctx.arc(0, 0, 12 * pulse, 0, TWO_PI);
    ctx.fillStyle = `${s.color}33`;
    ctx.fill();

    drawRegularPolygon(ctx, 0, 0, 8.5, 6, time * 3);
    ctx.fillStyle = '#191126';
    ctx.fill();
    ctx.strokeStyle = s.color;
    ctx.lineWidth = 2.2;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, 3.6, 0, TWO_PI);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
  } else if (s.kind === 'wingman') {
    // Stareye Chevron Wingman Drone
    const hover = Math.sin(time * 8 + s.id) * 2;
    ctx.translate(0, hover);

    // Thruster glow
    ctx.beginPath();
    ctx.arc(0, 0, 13, 0, TWO_PI);
    ctx.fillStyle = 'rgba(0, 245, 212, 0.2)';
    ctx.fill();

    ctx.save();
    ctx.rotate(s.orbitAngle);
    ctx.beginPath();
    ctx.moveTo(11, 0);
    ctx.lineTo(-7, -8);
    ctx.lineTo(-3, 0);
    ctx.lineTo(-7, 8);
    ctx.closePath();
    ctx.fillStyle = '#121826';
    ctx.fill();
    ctx.strokeStyle = '#00f5d4';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(2, 0, 2.6, 0, TWO_PI);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.restore();
  } else if (s.kind === 'mine') {
    // Magnetic Rivet Mine
    const blink = Math.sin(time * 14 + s.id) > 0;
    ctx.beginPath();
    ctx.arc(0, 0, s.radius, 0, TWO_PI);
    ctx.strokeStyle = s.color;
    ctx.globalAlpha = 0.25;
    ctx.lineWidth = 1.4;
    ctx.setLineDash([4, 5]);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;

    drawRegularPolygon(ctx, 0, 0, 7.5, 8, time * 1.5);
    ctx.fillStyle = '#1f142b';
    ctx.fill();
    ctx.strokeStyle = s.color;
    ctx.lineWidth = 1.8;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, 3, 0, TWO_PI);
    ctx.fillStyle = blink ? '#ff4757' : '#ffd166';
    ctx.fill();
  } else if (s.kind === 'supernova_zone') {
    // Dramatic Supernova Warning Star-Circle!
    const fillProg = 1 - frac;
    const r = s.radius;

    // Expanding inner detonation charge fill
    ctx.beginPath();
    ctx.arc(0, 0, r * fillProg, 0, TWO_PI);
    ctx.fillStyle = `rgba(199, 125, 255, ${0.14 + fillProg * 0.28})`;
    ctx.fill();

    // Outer crisp arcane warning ring
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, TWO_PI);
    ctx.strokeStyle = '#c77dff';
    ctx.lineWidth = 2.6;
    ctx.stroke();

    // Rotating 8-point arcane rune star inside circle
    ctx.save();
    ctx.rotate(time * 3.5);
    ctx.strokeStyle = '#ffd166';
    ctx.globalAlpha = 0.5 + fillProg * 0.5;
    ctx.lineWidth = 2;
    drawRegularPolygon(ctx, 0, 0, r * 0.78, 4, 0);
    ctx.stroke();
    drawRegularPolygon(ctx, 0, 0, r * 0.78, 4, Math.PI / 4);
    ctx.stroke();
    ctx.restore();

    // Bright center star core intensifying right before detonation
    ctx.fillStyle = '#ffffff';
    drawFourPointStar(ctx, 0, 0, 8 + fillProg * 16, 3 + fillProg * 5);
    ctx.fill();
  }

  ctx.restore();
}

export function renderSummons(ctx: CanvasRenderingContext2D, level: LevelState): void {
  const time = level.timeElapsed;
  for (const s of level.summons) {
    if (s.dead) continue;
    renderSummon(ctx, s, time);
  }
}

// ============================================================================
// 5. ORBIT SATELLITES (Glowing Mini Planets with Crisp Trails)
// ============================================================================

function renderOrbitSatellite(
  ctx: CanvasRenderingContext2D,
  sat: OrbitSatellite,
  planetMap: Map<number, Planet>,
  time: number
): void {
  const host = planetMap.get(sat.planetId);

  // Crisp curved orbital arc trail behind satellite when orbiting a planet
  if (host && !sat.migrating) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(host.x, host.y, sat.orbitDist, sat.orbitAngle - 0.55, sat.orbitAngle);
    ctx.strokeStyle = sat.color;
    ctx.globalAlpha = 0.45;
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.stroke();
    ctx.restore();
  }

  ctx.save();
  ctx.translate(sat.x, sat.y);

  // Soft neon halo
  ctx.beginPath();
  ctx.arc(0, 0, 12.5, 0, TWO_PI);
  ctx.fillStyle = sat.color;
  ctx.globalAlpha = sat.migrating ? 0.36 : 0.22;
  ctx.fill();
  ctx.globalAlpha = 1;

  // Mini planet sphere
  ctx.beginPath();
  ctx.arc(0, 0, 7, 0, TWO_PI);
  ctx.fillStyle = '#151026';
  ctx.fill();
  ctx.strokeStyle = sat.color;
  ctx.lineWidth = 2.2;
  ctx.stroke();

  // Tilted Saturn-like mini ring
  ctx.rotate(time * 2.2 + sat.id);
  ctx.beginPath();
  ctx.ellipse(0, 0, 12, 4.2, -0.4, 0, TWO_PI);
  ctx.strokeStyle = '#ffffff';
  ctx.globalAlpha = 0.8;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Bright core dot
  ctx.globalAlpha = 1;
  ctx.beginPath();
  ctx.arc(0, 0, 2.5, 0, TWO_PI);
  ctx.fillStyle = '#ffffff';
  ctx.fill();

  ctx.restore();
}

export function renderOrbitSatellites(
  ctx: CanvasRenderingContext2D,
  level: LevelState,
  planetMap: Map<number, Planet>
): void {
  for (const sat of level.orbitSatellites) {
    if (sat.dead) continue;
    renderOrbitSatellite(ctx, sat, planetMap, level.timeElapsed);
  }
}

// ============================================================================
// 6. TETHERS (Magnet Chain, Plasma Beam, Repair Tether, Twin Oracle Link)
// ============================================================================

function renderTether(
  ctx: CanvasRenderingContext2D,
  t: TetherBeam,
  time: number
): void {
  const dx = t.x2 - t.x1;
  const dy = t.y2 - t.y1;
  const dist = Math.hypot(dx, dy);
  if (dist < 2) return;
  const nx = -dy / dist;
  const ny = dx / dist;

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (t.kind === 'magnet') {
    // Player Magnet Chain — Bright Friendly Cyan / Aqua with pure white arc core
    const steps = clamp(Math.floor(dist / 20), 3, 14);
    ctx.beginPath();
    ctx.moveTo(t.x1, t.y1);
    for (let i = 1; i < steps; i++) {
      const u = i / steps;
      const jitter = Math.sin(time * 42 + i * 2.7) * 6.5;
      ctx.lineTo(t.x1 + dx * u + nx * jitter, t.y1 + dy * u + ny * jitter);
    }
    ctx.lineTo(t.x2, t.y2);

    ctx.strokeStyle = FRIENDLY_CYAN;
    ctx.globalAlpha = 0.42;
    ctx.lineWidth = t.width * 2.4;
    ctx.stroke();

    ctx.strokeStyle = FRIENDLY_AQUA;
    ctx.globalAlpha = 0.96;
    ctx.lineWidth = t.width;
    ctx.stroke();

    ctx.strokeStyle = FRIENDLY_CORE;
    ctx.globalAlpha = 1;
    ctx.lineWidth = 1.6;
    ctx.stroke();
  } else if (t.kind === 'plasma') {
    // Player Plasma Beam — Bright Friendly Cyan / Aqua with pure white luminous core
    // Supports optional quadratic Bezier gravitational-lensing curve around planets!
    const pulse = 1 + 0.16 * Math.sin(time * 28);
    const hasCurve = typeof t.cx === 'number' && typeof t.cy === 'number';
    ctx.beginPath();
    ctx.moveTo(t.x1, t.y1);
    if (hasCurve) {
      ctx.quadraticCurveTo(t.cx!, t.cy!, t.x2, t.y2);
    } else {
      ctx.lineTo(t.x2, t.y2);
    }

    ctx.strokeStyle = FRIENDLY_CYAN;
    ctx.globalAlpha = 0.36;
    ctx.lineWidth = t.width * 2.8 * pulse;
    ctx.stroke();

    ctx.strokeStyle = FRIENDLY_AQUA;
    ctx.globalAlpha = 0.94;
    ctx.lineWidth = t.width * 1.25 * pulse;
    ctx.stroke();

    ctx.strokeStyle = FRIENDLY_CORE;
    ctx.globalAlpha = 1;
    ctx.lineWidth = Math.max(1.8, t.width * 0.48);
    ctx.stroke();

    // Traveling luminous plasma beads along beam (or along gravitational-lensing Bezier arc!)
    for (let i = 0; i < 3; i++) {
      const u = (time * 2.4 + i / 3) % 1;
      const omt = 1 - u;
      const bx = hasCurve
        ? omt * omt * t.x1 + 2 * omt * u * t.cx! + u * u * t.x2
        : t.x1 + dx * u;
      const by = hasCurve
        ? omt * omt * t.y1 + 2 * omt * u * t.cy! + u * u * t.y2
        : t.y1 + dy * u;
      ctx.beginPath();
      ctx.arc(bx, by, t.width * 0.95, 0, TWO_PI);
      ctx.fillStyle = FRIENDLY_CYAN;
      ctx.globalAlpha = 0.48;
      ctx.fill();
      ctx.beginPath();
      ctx.arc(bx, by, t.width * 0.65, 0, TWO_PI);
      ctx.fillStyle = FRIENDLY_CORE;
      ctx.globalAlpha = 1;
      ctx.fill();
    }
  } else if (t.kind === 'repair') {
    // Emerald Repair Bee healing beam
    ctx.beginPath();
    ctx.moveTo(t.x1, t.y1);
    ctx.lineTo(t.x2, t.y2);
    ctx.strokeStyle = '#2ed573';
    ctx.globalAlpha = 0.32;
    ctx.lineWidth = t.width * 2.2;
    ctx.stroke();

    ctx.strokeStyle = '#55efc4';
    ctx.globalAlpha = 0.9;
    ctx.lineWidth = t.width;
    ctx.setLineDash([8, 6]);
    ctx.lineDashOffset = -time * 40;
    ctx.stroke();
    ctx.setLineDash([]);

    const u = (time * 1.5) % 1;
    ctx.beginPath();
    ctx.arc(t.x1 + dx * u, t.y1 + dy * u, 4.2, 0, TWO_PI);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
  } else {
    // Enemy Twin Oracle Tether — Blazing Crimson-Red hazard beam with dark ink contrast border!
    const flicker = 0.86 + 0.14 * Math.sin(time * 38);
    ctx.beginPath();
    ctx.moveTo(t.x1, t.y1);
    ctx.lineTo(t.x2, t.y2);

    ctx.strokeStyle = ENEMY_CRIMSON;
    ctx.globalAlpha = 0.44 * flicker;
    ctx.lineWidth = t.width * 2.8;
    ctx.stroke();

    ctx.strokeStyle = ENEMY_INK;
    ctx.globalAlpha = 0.92;
    ctx.lineWidth = t.width * 1.2 + ENEMY_OUTLINE_WIDTH * 2;
    ctx.stroke();

    ctx.strokeStyle = ENEMY_CRIMSON;
    ctx.globalAlpha = 0.98;
    ctx.lineWidth = t.width * 1.15;
    ctx.stroke();

    ctx.strokeStyle = ENEMY_ORANGE;
    ctx.globalAlpha = 0.92;
    ctx.lineWidth = Math.max(2.4, t.width * 0.68);
    ctx.stroke();

    ctx.strokeStyle = ENEMY_CORE;
    ctx.globalAlpha = 1;
    ctx.lineWidth = Math.max(1.8, t.width * 0.38);
    ctx.stroke();
  }

  ctx.restore();
}

interface FxViewportBounds {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  cx: number;
  cy: number;
  spanW: number;
  spanH: number;
}

function getFxViewportBounds(
  ctx: CanvasRenderingContext2D,
  level: LevelState
): FxViewportBounds {
  const canvas = (ctx as unknown as { canvas?: { width?: number; height?: number } }).canvas;
  if (
    typeof ctx.getTransform === 'function' &&
    canvas &&
    typeof canvas.width === 'number' &&
    typeof canvas.height === 'number' &&
    canvas.width > 0 &&
    canvas.height > 0
  ) {
    const m = ctx.getTransform();
    const det = m.a * m.d - m.b * m.c;
    if (Math.abs(det) > 1e-6) {
      const invA = m.d / det;
      const invB = -m.b / det;
      const invC = -m.c / det;
      const invD = m.a / det;
      const invE = (m.c * m.f - m.d * m.e) / det;
      const invF = (m.b * m.e - m.a * m.f) / det;

      const cw = canvas.width;
      const ch = canvas.height;
      const x0 = invE;
      const y0 = invF;
      const x1 = invA * cw + invE;
      const y1 = invB * cw + invF;
      const x2 = invC * ch + invE;
      const y2 = invD * ch + invF;
      const x3 = invA * cw + invC * ch + invE;
      const y3 = invB * cw + invD * ch + invF;

      const minX = Math.min(x0, x1, x2, x3);
      const maxX = Math.max(x0, x1, x2, x3);
      const minY = Math.min(y0, y1, y2, y3);
      const maxY = Math.max(y0, y1, y2, y3);
      return {
        minX,
        maxX,
        minY,
        maxY,
        cx: (minX + maxX) * 0.5,
        cy: (minY + maxY) * 0.5,
        spanW: Math.max(200, maxX - minX),
        spanH: Math.max(200, maxY - minY),
      };
    }
  }

  const minX = level.boundsMinX;
  const maxX = level.boundsMaxX;
  const minY = level.boundsMinY;
  const maxY = level.boundsMaxY;
  return {
    minX,
    maxX,
    minY,
    maxY,
    cx: (minX + maxX) * 0.5,
    cy: (minY + maxY) * 0.5,
    spanW: Math.max(400, maxX - minX),
    spanH: Math.max(400, maxY - minY),
  };
}

export function renderCosmicWeather(ctx: CanvasRenderingContext2D, level: LevelState): void {
  const weather = level.weather;
  if (!weather) return;

  const time = level.timeElapsed;
  const view = getFxViewportBounds(ctx, level);

  ctx.save();

  if (weather.id === 'meteor_shower') {
    const meteors = weather.meteors ?? [];
    for (let i = 0; i < meteors.length; i++) {
      const m = meteors[i];
      const maxT = Math.max(0.05, m.maxTimer);
      const frac = clamp(m.timer / maxT, 0, 1); // 1 = spawned, 0 = impact!
      const prog = 1 - frac;
      const pulse = 0.5 + 0.5 * Math.sin(time * 16 + i * 2.1);

      // 1. Pulsing crimson-gold ground impact telegraph circle
      ctx.save();
      ctx.translate(m.x, m.y);

      const fillGrad = ctx.createRadialGradient(0, 0, 4, 0, 0, m.radius);
      fillGrad.addColorStop(0, `rgba(255, 209, 102, ${(0.12 + prog * 0.2).toFixed(3)})`);
      fillGrad.addColorStop(0.62, `rgba(255, 36, 66, ${(0.16 + prog * 0.24).toFixed(3)})`);
      fillGrad.addColorStop(1, 'rgba(255, 36, 66, 0.04)');
      ctx.fillStyle = fillGrad;
      ctx.beginPath();
      ctx.arc(0, 0, m.radius, 0, TWO_PI);
      ctx.fill();

      // Dark-ink contrast backing + rotating crimson outer telegraph ring
      ctx.save();
      ctx.rotate(time * 1.4 + i);
      ctx.beginPath();
      ctx.arc(0, 0, m.radius, 0, TWO_PI);
      ctx.strokeStyle = ENEMY_INK;
      ctx.globalAlpha = 0.72;
      ctx.lineWidth = 4.4;
      ctx.stroke();

      ctx.strokeStyle = ENEMY_CRIMSON;
      ctx.globalAlpha = 0.85 + pulse * 0.15;
      ctx.lineWidth = 2.4;
      ctx.setLineDash([10, 7]);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      // Shrinking golden-hot countdown ring showing exact impact moment
      const shrinkR = Math.max(3.5, m.radius * frac);
      ctx.beginPath();
      ctx.arc(0, 0, shrinkR, 0, TWO_PI);
      ctx.strokeStyle = prog > 0.72 ? '#fff4b8' : '#ffd166';
      ctx.globalAlpha = 0.72 + prog * 0.28;
      ctx.lineWidth = 2.2 + prog * 1.4;
      ctx.stroke();

      // Center hazard crosshair & warning diamond
      const crossR = 7 + pulse * 2.5;
      ctx.strokeStyle = '#ffd166';
      ctx.globalAlpha = 0.75 + prog * 0.25;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-crossR, 0);
      ctx.lineTo(crossR, 0);
      ctx.moveTo(0, -crossR);
      ctx.lineTo(0, crossR);
      ctx.stroke();

      drawRegularPolygon(ctx, 0, 0, 3.8 + prog * 2.2, 4, 0);
      ctx.fillStyle = prog > 0.7 ? '#ffffff' : '#ff6348';
      ctx.fill();
      ctx.restore();

      // 2. Blazing streaking meteor descending from the sky toward (m.x, m.y)
      const skyAngle = -Math.PI * 0.36 + ((i % 3) - 1) * 0.09;
      const skyDist = frac * 540;
      const hx = m.x + Math.cos(skyAngle) * skyDist;
      const hy = m.y + Math.sin(skyAngle) * skyDist;
      const tailLen = 84 + prog * 46;
      const tx = hx + Math.cos(skyAngle) * tailLen;
      const ty = hy + Math.sin(skyAngle) * tailLen;

      ctx.save();
      ctx.lineCap = 'round';

      // Wide fiery crimson outer streak
      const tailGrad = ctx.createLinearGradient(hx, hy, tx, ty);
      tailGrad.addColorStop(0, 'rgba(255, 241, 168, 0.96)');
      tailGrad.addColorStop(0.28, 'rgba(255, 138, 43, 0.88)');
      tailGrad.addColorStop(0.68, 'rgba(255, 36, 66, 0.42)');
      tailGrad.addColorStop(1, 'rgba(255, 36, 66, 0)');

      ctx.beginPath();
      ctx.moveTo(hx, hy);
      ctx.lineTo(tx, ty);
      ctx.strokeStyle = tailGrad;
      ctx.lineWidth = 16 + prog * 5;
      ctx.stroke();

      // Focused bright orange-gold inner fire jet
      ctx.beginPath();
      ctx.moveTo(hx, hy);
      ctx.lineTo(
        hx + Math.cos(skyAngle) * tailLen * 0.65,
        hy + Math.sin(skyAngle) * tailLen * 0.65
      );
      ctx.strokeStyle = '#ffd166';
      ctx.globalAlpha = 0.88;
      ctx.lineWidth = 7.5 + prog * 2.5;
      ctx.stroke();

      // White-hot core filament
      ctx.beginPath();
      ctx.moveTo(hx, hy);
      ctx.lineTo(
        hx + Math.cos(skyAngle) * tailLen * 0.34,
        hy + Math.sin(skyAngle) * tailLen * 0.34
      );
      ctx.strokeStyle = '#ffffff';
      ctx.globalAlpha = 0.95;
      ctx.lineWidth = 3.2;
      ctx.stroke();

      // Bold dark-inked blazing comet head
      ctx.globalAlpha = 1;
      ctx.beginPath();
      ctx.arc(hx, hy, 10.5 + prog * 3.2, 0, TWO_PI);
      ctx.fillStyle = ENEMY_CRIMSON;
      ctx.fill();
      ctx.strokeStyle = ENEMY_INK;
      ctx.lineWidth = 2.6;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(hx, hy, 6.4 + prog * 2, 0, TWO_PI);
      ctx.fillStyle = '#ff9f43';
      ctx.fill();

      ctx.beginPath();
      ctx.arc(hx, hy, 3.6 + prog * 1.1, 0, TWO_PI);
      ctx.fillStyle = '#fff9db';
      ctx.fill();
      ctx.restore();
    }
  } else if (weather.id === 'solar_wind') {
    const angle = weather.windAngle;
    const dx = Math.cos(angle);
    const dy = Math.sin(angle);
    const nx = -dy;
    const ny = dx;
    const isGust = weather.activePhase;
    const diag = Math.hypot(view.spanW, view.spanH) + 260;
    const ribbonCount = isGust ? 16 : 7;
    const speed = isGust ? 520 : 165;

    ctx.lineCap = 'round';
    for (let i = 0; i < ribbonCount; i++) {
      const h1 = hash2D(i * 13 + 7, 101);
      const h2 = hash2D(i * 29 + 3, 211);
      const lane = (h1 - 0.5) * diag * 0.92;
      const loopLen = diag * 1.15;
      const along = (((time * (speed * (0.82 + h2 * 0.36)) + h2 * loopLen) % loopLen) + loopLen) % loopLen - loopLen * 0.5;
      const segLen = (isGust ? 150 : 90) + h1 * (isGust ? 120 : 65);
      const waveAmp = (isGust ? 11 : 6) * (0.6 + h2 * 0.6);

      const sx = view.cx + nx * lane + dx * (along - segLen * 0.5);
      const sy = view.cy + ny * lane + dy * (along - segLen * 0.5);
      const ex = view.cx + nx * lane + dx * (along + segLen * 0.5);
      const ey = view.cy + ny * lane + dy * (along + segLen * 0.5);
      const wave = Math.sin(time * 5.2 + i * 1.9) * waveAmp;
      const mx = (sx + ex) * 0.5 + nx * wave;
      const my = (sy + ey) * 0.5 + ny * wave;

      const edgeFade = Math.sin(clamp((along + loopLen * 0.5) / loopLen, 0, 1) * Math.PI);
      const baseAlpha = (isGust ? 0.44 : 0.14) * edgeFade;
      if (baseAlpha <= 0.01) continue;

      const grad = ctx.createLinearGradient(sx, sy, ex, ey);
      grad.addColorStop(0, 'rgba(255, 209, 102, 0)');
      grad.addColorStop(0.28, isGust ? 'rgba(255, 159, 67, 0.72)' : 'rgba(255, 209, 102, 0.55)');
      grad.addColorStop(0.65, isGust ? 'rgba(255, 244, 184, 0.95)' : 'rgba(255, 209, 102, 0.45)');
      grad.addColorStop(1, 'rgba(255, 209, 102, 0)');

      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.quadraticCurveTo(mx, my, ex, ey);
      ctx.strokeStyle = grad;
      ctx.globalAlpha = baseAlpha * 0.52;
      ctx.lineWidth = isGust ? 6.2 : 3.2;
      ctx.stroke();

      ctx.globalAlpha = baseAlpha;
      ctx.lineWidth = isGust ? 2.1 : 1.3;
      ctx.stroke();

      if (isGust && i % 2 === 0) {
        ctx.beginPath();
        ctx.arc(ex - dx * 18, ey - dy * 18, 2.2, 0, TWO_PI);
        ctx.fillStyle = '#fff9db';
        ctx.globalAlpha = baseAlpha * 1.15;
        ctx.fill();
      }
    }
  } else if (weather.id === 'gravity_tide') {
    const pad = 220;
    const isSurging = weather.activePhase;

    for (const p of level.planets) {
      if (!isPlanetSolid(p)) continue;
      if (
        p.x < view.minX - pad ||
        p.x > view.maxX + pad ||
        p.y < view.minY - pad ||
        p.y > view.maxY + pad
      ) {
        continue;
      }

      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rotation);

      for (let wi = 0; wi < 2; wi++) {
        const rawT = (time * 0.48 + wi * 0.5 + (p.seed % 7) * 0.13) % 1;
        const t = isSurging ? rawT : 1 - rawT;
        const expand = 8 + t * 52;
        const alpha = Math.sin(rawT * Math.PI) * (isSurging ? 0.34 : 0.24);

        tracePlanetPath(ctx, p, expand);
        ctx.strokeStyle = wi === 0 ? '#c77dff' : '#5cf2ff';
        ctx.globalAlpha = alpha;
        ctx.lineWidth = wi === 0 ? 2.4 : 1.7;
        ctx.stroke();
      }
      ctx.restore();
    }
  } else if (weather.id === 'low_gravity' || weather.id === 'mana_storm') {
    const isMana = weather.id === 'mana_storm';
    const cell = isMana ? 150 : 175;
    const startCol = Math.floor(view.minX / cell) - 1;
    const endCol = Math.ceil(view.maxX / cell) + 1;
    const startRow = Math.floor(view.minY / cell) - 1;
    const endRow = Math.ceil(view.maxY / cell) + 1;

    for (let gx = startCol; gx <= endCol; gx++) {
      for (let gy = startRow; gy <= endRow; gy++) {
        const h1 = hash2D(gx * 7 + 19, gy * 11 - 31);
        if (h1 < (isMana ? 0.42 : 0.48)) continue;
        const h2 = hash2D(gx * 17 - 5, gy * 3 + 47);
        const h3 = hash2D(gx * 5 + 83, gy * 13 + 7);

        const driftX = isMana
          ? Math.sin(time * 2.2 + h2 * TWO_PI) * 14
          : Math.sin(time * 0.9 + h2 * TWO_PI) * 18;
        const driftY = isMana
          ? Math.cos(time * 2.5 + h3 * TWO_PI) * 14
          : -(((time * (16 + h3 * 16) + h2 * cell) % cell) - cell * 0.5);

        const px = (gx + 0.15 + h2 * 0.7) * cell + driftX;
        const py = (gy + 0.15 + h3 * 0.7) * cell + driftY;
        const twinkle = 0.5 + 0.5 * Math.sin(time * (isMana ? 8.5 : 3.6) + h1 * 18);

        if (isMana) {
          const sparkColor = h3 > 0.5 ? '#5cf2ff' : '#c77dff';
          const r = 2.6 + twinkle * 2.6;
          ctx.globalAlpha = 0.24 + twinkle * (weather.activePhase ? 0.44 : 0.3);
          ctx.fillStyle = sparkColor;
          drawFourPointStar(ctx, px, py, r, r * 0.32);
          ctx.fill();

          if (twinkle > 0.78) {
            // Subtle crackling electric mana micro-arc
            const a = h2 * TWO_PI + time * 4;
            const len = 10 + h3 * 12;
            const mx = px + Math.cos(a) * len * 0.5 - Math.sin(a) * 3.5;
            const my = py + Math.sin(a) * len * 0.5 + Math.cos(a) * 3.5;
            ctx.beginPath();
            ctx.moveTo(px, py);
            ctx.lineTo(mx, my);
            ctx.lineTo(px + Math.cos(a) * len, py + Math.sin(a) * len);
            ctx.strokeStyle = '#ffffff';
            ctx.globalAlpha = (twinkle - 0.78) * 2.4;
            ctx.lineWidth = 1.25;
            ctx.stroke();
          }
        } else {
          // Low-gravity buoyant stardust sparkles
          const r = 2.2 + twinkle * 2.4;
          ctx.globalAlpha = 0.22 + twinkle * 0.38;
          ctx.fillStyle = h3 > 0.55 ? '#a8f9ff' : '#e0c3fc';
          drawFourPointStar(ctx, px, py, r, r * 0.34);
          ctx.fill();

          ctx.beginPath();
          ctx.arc(px, py, 1.1, 0, TWO_PI);
          ctx.fillStyle = '#ffffff';
          ctx.globalAlpha = 0.3 + twinkle * 0.45;
          ctx.fill();
        }
      }
    }
  }

  ctx.restore();
}

export function renderTethers(ctx: CanvasRenderingContext2D, level: LevelState): void {
  // World-space Cosmic Weather FX rendered every frame cleanly under beams & projectiles
  renderCosmicWeather(ctx, level);

  const time = level.timeElapsed;
  for (const t of level.tethers) {
    renderTether(ctx, t, time);
  }
}

// ============================================================================
// 7. BEAM HAZARDS (Clipped cleanly to b.actualLength + Impact Spark Glow!)
// ============================================================================

function renderBeam(
  ctx: CanvasRenderingContext2D,
  b: BeamHazard,
  time: number
): void {
  const beamLen = Math.max(0, b.actualLength > 0 ? b.actualLength : b.length);
  const blocked = b.actualLength > 0 && b.actualLength < b.length - 3;
  const cos = Math.cos(b.angle);
  const sin = Math.sin(b.angle);
  const ex = b.x + cos * beamLen;
  const ey = b.y + sin * beamLen;

  ctx.save();
  ctx.lineCap = 'round';

  if (b.phase === 'telegraph') {
    const prog = 1 - clamp(b.timer / Math.max(0.01, b.maxTimer), 0, 1);
    const pulse = 0.5 + 0.5 * Math.sin(time * (18 + prog * 24));
    const dashWidth = 2.0 + prog * 2.4;

    // Soft crimson telegraph warning halo
    ctx.beginPath();
    ctx.moveTo(b.x, b.y);
    ctx.lineTo(ex, ey);
    ctx.strokeStyle = ENEMY_CRIMSON;
    ctx.globalAlpha = 0.16 + prog * 0.24;
    ctx.lineWidth = dashWidth + 7;
    ctx.stroke();

    // Crisp dark-bordered Crimson-Red dashed telegraph warning line
    ctx.setLineDash([10, 7]);
    ctx.lineDashOffset = -time * 48;

    ctx.beginPath();
    ctx.moveTo(b.x, b.y);
    ctx.lineTo(ex, ey);
    ctx.strokeStyle = ENEMY_INK;
    ctx.globalAlpha = 0.45 + prog * 0.5;
    ctx.lineWidth = dashWidth + ENEMY_OUTLINE_WIDTH * 1.8;
    ctx.stroke();

    ctx.strokeStyle = ENEMY_CRIMSON;
    ctx.globalAlpha = 0.52 + prog * 0.46;
    ctx.lineWidth = dashWidth;
    ctx.stroke();

    if (prog > 0.45) {
      ctx.strokeStyle = ENEMY_CORE;
      ctx.globalAlpha = (prog - 0.45) * 1.5;
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
    ctx.setLineDash([]);

    // Origin charge flash (crimson danger halo + dark-ringed hot core)
    const chargeR = 6 + prog * 7 + pulse * 2;
    ctx.beginPath();
    ctx.arc(b.x, b.y, chargeR * 1.55, 0, TWO_PI);
    ctx.fillStyle = ENEMY_HALO;
    ctx.globalAlpha = 0.55 + prog * 0.45;
    ctx.fill();

    ctx.beginPath();
    ctx.arc(b.x, b.y, chargeR * 0.72, 0, TWO_PI);
    ctx.fillStyle = ENEMY_CRIMSON;
    ctx.globalAlpha = 0.7 + prog * 0.3;
    ctx.fill();
    ctx.strokeStyle = ENEMY_INK;
    ctx.lineWidth = ENEMY_OUTLINE_WIDTH;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(b.x, b.y, chargeR * 0.34, 0, TWO_PI);
    ctx.fillStyle = ENEMY_CORE;
    ctx.globalAlpha = 0.8 + prog * 0.2;
    ctx.fill();

    // Telegraph hit dot where planet blocks the beam!
    if (blocked) {
      const dotR = 4.6 + prog * 2.4;
      ctx.beginPath();
      ctx.arc(ex, ey, dotR, 0, TWO_PI);
      ctx.fillStyle = ENEMY_CRIMSON;
      ctx.globalAlpha = 0.65 + prog * 0.35;
      ctx.fill();
      ctx.strokeStyle = ENEMY_INK;
      ctx.lineWidth = ENEMY_OUTLINE_WIDTH;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(ex, ey, dotR * 0.45, 0, TWO_PI);
      ctx.fillStyle = ENEMY_CORE;
      ctx.globalAlpha = 0.8 + prog * 0.2;
      ctx.fill();
    }
  } else {
    // FIRING ENEMY BEAM clipped strictly at b.actualLength!
    const flicker = 0.9 + 0.14 * Math.sin(time * 46 + b.id);
    const w = b.width * flicker;

    ctx.beginPath();
    ctx.moveTo(b.x, b.y);
    ctx.lineTo(ex, ey);

    // Blazing crimson outer glow
    ctx.strokeStyle = ENEMY_CRIMSON;
    ctx.globalAlpha = 0.36;
    ctx.lineWidth = w * 2.6;
    ctx.stroke();

    // Crisp dark ink outer contrast frame
    ctx.strokeStyle = ENEMY_INK;
    ctx.globalAlpha = 0.92;
    ctx.lineWidth = w + ENEMY_OUTLINE_WIDTH * 2;
    ctx.stroke();

    // Vivid Crimson-Red laser body
    ctx.strokeStyle = ENEMY_CRIMSON;
    ctx.globalAlpha = 0.98;
    ctx.lineWidth = w;
    ctx.stroke();

    // Blazing Hazard Orange inner heat sheath
    ctx.strokeStyle = ENEMY_ORANGE;
    ctx.globalAlpha = 0.92;
    ctx.lineWidth = Math.max(2.8, w * 0.66);
    ctx.stroke();

    // Hot white-yellow warning core
    ctx.strokeStyle = ENEMY_CORE;
    ctx.globalAlpha = 1;
    ctx.lineWidth = Math.max(2.2, w * 0.4);
    ctx.stroke();

    // Origin muzzle burst
    ctx.beginPath();
    ctx.arc(b.x, b.y, w * 0.82, 0, TWO_PI);
    ctx.fillStyle = ENEMY_CRIMSON;
    ctx.fill();
    ctx.strokeStyle = ENEMY_INK;
    ctx.lineWidth = ENEMY_OUTLINE_WIDTH;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(b.x, b.y, w * 0.48, 0, TWO_PI);
    ctx.fillStyle = ENEMY_CORE;
    ctx.fill();

    // Impact spark glow at the planet block point!
    if (blocked) {
      const sparkR = w * 1.15 + Math.sin(time * 36) * 2.5;
      const impactGrad = ctx.createRadialGradient(ex, ey, 2, ex, ey, sparkR * 2.2);
      impactGrad.addColorStop(0, ENEMY_CORE);
      impactGrad.addColorStop(0.38, ENEMY_ORANGE);
      impactGrad.addColorStop(0.68, ENEMY_CRIMSON);
      impactGrad.addColorStop(1, 'rgba(255, 36, 66, 0)');
      ctx.fillStyle = impactGrad;
      ctx.beginPath();
      ctx.arc(ex, ey, sparkR * 2.2, 0, TWO_PI);
      ctx.fill();

      ctx.save();
      ctx.translate(ex, ey);
      ctx.rotate(time * 10);
      ctx.fillStyle = ENEMY_CRIMSON;
      ctx.strokeStyle = ENEMY_INK;
      ctx.lineWidth = 1.8;
      drawFourPointStar(ctx, 0, 0, sparkR * 1.45, sparkR * 0.42);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = ENEMY_CORE;
      drawFourPointStar(ctx, 0, 0, sparkR * 0.95, sparkR * 0.26);
      ctx.fill();
      ctx.restore();
    }
  }

  ctx.restore();
}

export function renderBeams(ctx: CanvasRenderingContext2D, level: LevelState): void {
  const time = level.timeElapsed;
  for (const b of level.beams) {
    if (b.dead) continue;
    renderBeam(ctx, b, time);
  }
}

// ============================================================================
// 8. LASER RAYS (Multi-Bounce Star Prism Cannon + Orbital Railgun Blasts!)
// ============================================================================

function renderLaserRay(
  ctx: CanvasRenderingContext2D,
  ray: LaserRayFx,
  time: number
): void {
  if (ray.points.length < 2) return;
  const alpha = clamp(ray.timer / Math.max(0.001, ray.duration), 0, 1);

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  ctx.beginPath();
  ctx.moveTo(ray.points[0].x, ray.points[0].y);
  for (let i = 1; i < ray.points.length; i++) {
    ctx.lineTo(ray.points[i].x, ray.points[i].y);
  }

  if (ray.piercing) {
    // Massive full-screen Orbital Railgun Blast!
    ctx.strokeStyle = ray.color;
    ctx.globalAlpha = alpha * 0.35;
    ctx.lineWidth = ray.width * 3.2 * alpha + 6;
    ctx.stroke();

    ctx.globalAlpha = alpha * 0.92;
    ctx.lineWidth = ray.width * 1.35 * alpha + 2;
    ctx.stroke();

    ctx.strokeStyle = '#ffffff';
    ctx.globalAlpha = alpha;
    ctx.lineWidth = Math.max(2.5, ray.width * 0.55 * alpha);
    ctx.stroke();

    // Shockwave rings along the railgun path
    const a = ray.points[0];
    const b = ray.points[ray.points.length - 1];
    const ang = Math.atan2(b.y - a.y, b.x - a.x);
    const dist = Math.hypot(b.x - a.x, b.y - a.y);
    const ringCount = Math.min(8, Math.max(2, Math.floor(dist / 110)));
    for (let i = 1; i <= ringCount; i++) {
      const u = i / (ringCount + 1);
      const rx = a.x + (b.x - a.x) * u;
      const ry = a.y + (b.y - a.y) * u;
      ctx.save();
      ctx.translate(rx, ry);
      ctx.rotate(ang);
      ctx.strokeStyle = '#ffffff';
      ctx.globalAlpha = alpha * 0.72;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, 0, 5, (ray.width * 1.4 + 8) * (1.2 - alpha * 0.4), 0, 0, TWO_PI);
      ctx.stroke();
      ctx.restore();
    }
  } else {
    // Multi-Bounce Star Prism Cannon Beam!
    ctx.strokeStyle = ray.color;
    ctx.globalAlpha = alpha * 0.42;
    ctx.lineWidth = ray.width * 2.5;
    ctx.stroke();

    ctx.globalAlpha = alpha * 0.96;
    ctx.lineWidth = ray.width;
    ctx.stroke();

    ctx.strokeStyle = '#ffffff';
    ctx.globalAlpha = alpha;
    ctx.lineWidth = Math.max(1.6, ray.width * 0.44);
    ctx.stroke();

    // Sparkling reflection diamond nodes at every planet bounce point!
    for (let i = 1; i < ray.points.length; i++) {
      const pt = ray.points[i];
      const isBounce = i < ray.points.length - 1;
      const nodeSize = (isBounce ? 12 : 8.5) * alpha;
      ctx.save();
      ctx.translate(pt.x, pt.y);
      ctx.rotate(time * 7 + i);
      ctx.fillStyle = ray.color;
      ctx.globalAlpha = alpha * 0.7;
      drawFourPointStar(ctx, 0, 0, nodeSize * 1.3, nodeSize * 0.4);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.globalAlpha = alpha;
      drawFourPointStar(ctx, 0, 0, nodeSize * 0.85, nodeSize * 0.28);
      ctx.fill();
      ctx.restore();
    }
  }

  ctx.restore();
}

export function renderLaserRays(ctx: CanvasRenderingContext2D, level: LevelState): void {
  const time = level.timeElapsed;
  for (const ray of level.laserRays) {
    renderLaserRay(ctx, ray, time);
  }
}

// ============================================================================
// 9. MELEE SWINGS (Blade, Hammer, 360° Ring, Shield Crescent, Crimson Katana)
// ============================================================================

function renderMeleeSwing(ctx: CanvasRenderingContext2D, sw: MeleeSwingFx): void {
  const alpha = clamp(sw.timer / Math.max(0.001, sw.duration), 0, 1);
  const progress = 1 - alpha;

  ctx.save();
  ctx.translate(sw.x, sw.y);

  if (sw.kind === 'ring' || sw.arc >= TWO_PI - 0.05) {
    // 360° Whirlwind Blade Ring anchored around the player's body!
    const spin = progress * Math.PI * 1.85;
    ctx.rotate(sw.angle + spin);

    // Swept translucent aura band
    ctx.beginPath();
    ctx.arc(0, 0, sw.radius, 0, TWO_PI);
    ctx.arc(0, 0, Math.max(10, sw.radius - 16), TWO_PI, 0, true);
    ctx.closePath();
    ctx.fillStyle = sw.color;
    ctx.globalAlpha = alpha * 0.22;
    ctx.fill();

    ctx.beginPath();
    ctx.arc(0, 0, sw.radius, 0, TWO_PI);
    ctx.strokeStyle = sw.color;
    ctx.globalAlpha = alpha * 0.42;
    ctx.lineWidth = 14 * alpha + 3;
    ctx.stroke();

    for (let i = 0; i < 3; i++) {
      const a = (i * TWO_PI) / 3;
      ctx.beginPath();
      ctx.arc(0, 0, sw.radius, a, a + 1.55);
      ctx.strokeStyle = sw.color;
      ctx.globalAlpha = alpha * 0.96;
      ctx.lineWidth = 6.5 * alpha + 2.2;
      ctx.lineCap = 'round';
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(0, 0, sw.radius * 0.88, a + 0.18, a + 1.42);
      ctx.strokeStyle = '#ffffff';
      ctx.globalAlpha = alpha * 0.9;
      ctx.lineWidth = 2.6;
      ctx.stroke();
    }
  } else {
    // Animated body-centered wrap-around curved blade-sweep wedge!
    const halfArc = sw.arc * 0.5;
    const sweepStart = sw.angle - halfArc;
    const leadProg = Math.min(1, Math.pow(Math.max(0.06, progress) / 0.5, 0.55));
    const tailProg = Math.max(0, (progress - 0.16) / 0.84) * 0.62;
    const curLead = sweepStart + sw.arc * leadProg;
    const curTail = sweepStart + sw.arc * tailProg;
    const span = Math.max(0.12, curLead - curTail);
    const thickness =
      sw.kind === 'hammer'
        ? 25
        : sw.kind === 'shield'
          ? 21
          : sw.kind === 'katana'
            ? 19
            : 16;

    // 1. Subtle residual full-sweep coverage arc
    ctx.beginPath();
    ctx.arc(0, 0, sw.radius, sweepStart, curLead);
    ctx.arc(0, 0, Math.max(8, sw.radius - thickness * 0.65), curLead, sweepStart, true);
    ctx.closePath();
    ctx.fillStyle = sw.color;
    ctx.globalAlpha = alpha * 0.16;
    ctx.fill();

    // 2. Chunky tapered curved blade-sweep wedge from curTail -> curLead
    const steps = 16;
    ctx.beginPath();
    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      const a = curTail + span * u;
      const px = Math.cos(a) * sw.radius;
      const py = Math.sin(a) * sw.radius;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    for (let i = steps; i >= 0; i--) {
      const u = i / steps;
      const a = curTail + span * u;
      const taper = 0.2 + 1.0 * Math.pow(u, 0.68);
      const innerR = Math.max(8, sw.radius - thickness * taper);
      ctx.lineTo(Math.cos(a) * innerR, Math.sin(a) * innerR);
    }
    ctx.closePath();
    ctx.fillStyle = sw.color;
    ctx.globalAlpha = alpha * (sw.kind === 'shield' ? 0.52 : 0.44);
    ctx.fill();

    // 3. Vivid outer neon blade rim
    ctx.beginPath();
    ctx.arc(0, 0, sw.radius, curTail, curLead);
    ctx.strokeStyle = sw.color;
    ctx.globalAlpha = alpha * 0.98;
    ctx.lineWidth = (sw.kind === 'hammer' ? 9 : 6.2) * alpha + 2.2;
    ctx.lineCap = 'round';
    ctx.stroke();

    // 4. Hot white leading razor edge
    const hotStart = curTail + span * 0.22;
    ctx.beginPath();
    ctx.arc(0, 0, sw.radius - 2.2, hotStart, curLead);
    ctx.strokeStyle = '#ffffff';
    ctx.globalAlpha = alpha;
    ctx.lineWidth = sw.kind === 'katana' ? 3.8 : 2.8;
    ctx.stroke();

    // 5. Crisp leading tip spark flare
    const tipX = Math.cos(curLead) * (sw.radius - 2);
    const tipY = Math.sin(curLead) * (sw.radius - 2);
    ctx.fillStyle = '#ffffff';
    ctx.globalAlpha = alpha * 0.95;
    drawFourPointStar(ctx, tipX, tipY, (sw.kind === 'hammer' ? 14 : 10) * alpha + 3, 3.2 * alpha + 1);
    ctx.fill();

    if (sw.kind === 'shield') {
      // Extra blue hexagonal shield shimmer arc
      ctx.beginPath();
      ctx.arc(0, 0, sw.radius - 10, curTail + 0.08, curLead);
      ctx.strokeStyle = '#a8f9ff';
      ctx.globalAlpha = alpha * 0.82;
      ctx.lineWidth = 2.2;
      ctx.setLineDash([7, 5]);
      ctx.stroke();
      ctx.setLineDash([]);
    } else if (sw.kind === 'hammer') {
      // Heavy golden impact burst along swing head
      const hx = Math.cos(curLead) * (sw.radius - 8);
      const hy = Math.sin(curLead) * (sw.radius - 8);
      ctx.fillStyle = '#ffd166';
      ctx.globalAlpha = alpha;
      drawFourPointStar(ctx, hx, hy, 16 * alpha + 5, 5 * alpha + 1.5);
      ctx.fill();
    } else if (sw.kind === 'katana') {
      // Secondary razor inner echo slash
      ctx.beginPath();
      ctx.arc(0, 0, sw.radius * 0.78, hotStart, curLead);
      ctx.strokeStyle = '#ffffff';
      ctx.globalAlpha = alpha * 0.55;
      ctx.lineWidth = 1.8;
      ctx.stroke();
    }
  }

  ctx.restore();
}

export function renderMeleeSwings(ctx: CanvasRenderingContext2D, level: LevelState): void {
  for (const sw of level.meleeSwings) {
    renderMeleeSwing(ctx, sw);
  }
}

// ============================================================================
// 10. SLASH & SHOCKWAVE EFFECTS
// ============================================================================

function renderSlashEffect(
  ctx: CanvasRenderingContext2D,
  s: SlashEffect,
  time: number
): void {
  const alpha = clamp(s.timer / Math.max(0.001, s.duration), 0, 1);
  const progress = 1 - alpha;
  const r = Math.max(4, s.radius);

  ctx.save();
  ctx.translate(s.x, s.y);

  if (s.kind === 'slash') {
    ctx.rotate(progress * 2.8);
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, TWO_PI);
    ctx.strokeStyle = s.color;
    ctx.globalAlpha = alpha * 0.45;
    ctx.lineWidth = 10 * alpha + 2;
    ctx.stroke();

    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      ctx.beginPath();
      ctx.arc(0, 0, r, a, a + 1.05);
      ctx.strokeStyle = '#ffffff';
      ctx.globalAlpha = alpha * 0.92;
      ctx.lineWidth = 3.2;
      ctx.stroke();
    }
  } else if (s.kind === 'supernova' || s.kind === 'blackhole_boom') {
    const coreGrad = ctx.createRadialGradient(0, 0, 2, 0, 0, r);
    coreGrad.addColorStop(0, `rgba(255, 255, 255, ${alpha * 0.85})`);
    coreGrad.addColorStop(0.4, s.kind === 'supernova' ? `rgba(255, 209, 102, ${alpha * 0.5})` : `rgba(199, 125, 255, ${alpha * 0.55})`);
    coreGrad.addColorStop(1, 'rgba(199, 125, 255, 0)');
    ctx.fillStyle = coreGrad;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, TWO_PI);
    ctx.fill();

    ctx.beginPath();
    ctx.arc(0, 0, r, 0, TWO_PI);
    ctx.strokeStyle = s.color;
    ctx.globalAlpha = alpha;
    ctx.lineWidth = 7 * alpha + 2;
    ctx.stroke();

    ctx.rotate(time * 2.5);
    ctx.fillStyle = '#ffffff';
    ctx.globalAlpha = alpha * 0.85;
    drawFourPointStar(ctx, 0, 0, r * 0.72, r * 0.16);
    ctx.fill();
  } else if (s.kind === 'mortar_blast') {
    const coreGrad = ctx.createRadialGradient(0, 0, 2, 0, 0, r);
    coreGrad.addColorStop(0, `rgba(255, 248, 220, ${alpha * 0.68})`);
    coreGrad.addColorStop(0.45, `rgba(255, 195, 75, ${alpha * 0.36})`);
    coreGrad.addColorStop(1, 'rgba(255, 94, 58, 0)');
    ctx.fillStyle = coreGrad;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, TWO_PI);
    ctx.fill();

    ctx.beginPath();
    ctx.arc(0, 0, r, 0, TWO_PI);
    ctx.strokeStyle = '#ff9f43';
    ctx.globalAlpha = alpha * 0.96;
    ctx.lineWidth = 5.5 * alpha + 2;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, r * 0.74, 0, TWO_PI);
    ctx.strokeStyle = '#fff3b0';
    ctx.globalAlpha = alpha * 0.82;
    ctx.lineWidth = 2.4 * alpha + 1;
    ctx.stroke();
  } else if (s.kind === 'chrono') {
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, TWO_PI);
    ctx.strokeStyle = '#ffd166';
    ctx.globalAlpha = alpha * 0.9;
    ctx.lineWidth = 4 * alpha + 1.5;
    ctx.stroke();

    ctx.lineWidth = 2;
    for (let i = 0; i < 12; i++) {
      const a = (i * TWO_PI) / 12;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * (r - 10), Math.sin(a) * (r - 10));
      ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      ctx.stroke();
    }
  } else {
    // nova, emp, jump_pulse
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, TWO_PI);
    ctx.fillStyle = s.color;
    ctx.globalAlpha = alpha * 0.16;
    ctx.fill();

    ctx.strokeStyle = s.color;
    ctx.globalAlpha = alpha * 0.95;
    ctx.lineWidth = (s.kind === 'jump_pulse' ? 3.5 : 6) * alpha + 1.8;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, r * 0.78, 0, TWO_PI);
    ctx.strokeStyle = '#ffffff';
    ctx.globalAlpha = alpha * 0.65;
    ctx.lineWidth = 1.8;
    ctx.stroke();
  }

  ctx.restore();
}

export function renderSlashes(ctx: CanvasRenderingContext2D, level: LevelState): void {
  const time = level.timeElapsed;
  for (const s of level.slashes) {
    renderSlashEffect(ctx, s, time);
  }
}

// ============================================================================
// 11. ALL PROJECTILES (Unified Friend-vs-Foe Visual Language — All 21 Kinds!)
// ============================================================================

function getFriendlyTrailColor(kind: Projectile['kind']): string {
  switch (kind) {
    case 'glaive':
    case 'staff_orb':
    case 'flame':
      return FRIENDLY_AQUA;
    case 'rivet':
    case 'meteor':
    case 'firework':
      return FRIENDLY_SKY;
    default:
      return FRIENDLY_CYAN;
  }
}

function renderPlayerProjectile(
  ctx: CanvasRenderingContext2D,
  p: Projectile,
  time: number,
  velAngle: number
): void {
  const r = Math.max(4, p.radius);

  switch (p.kind) {
    case 'katana_wave': {
      // Luminous cyan-white crescent wave
      ctx.rotate(velAngle);
      const arcR = Math.max(14, p.radius * 1.35);
      ctx.lineCap = 'round';

      ctx.beginPath();
      ctx.arc(-arcR * 0.35, 0, arcR, -1.18, 1.18);
      ctx.strokeStyle = FRIENDLY_CYAN;
      ctx.globalAlpha = 0.34;
      ctx.lineWidth = 13;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(-arcR * 0.35, 0, arcR, -1.15, 1.15);
      ctx.strokeStyle = FRIENDLY_AQUA;
      ctx.globalAlpha = 0.96;
      ctx.lineWidth = 7.2;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(-arcR * 0.35, 0, arcR - 1.4, -1.02, 1.02);
      ctx.strokeStyle = FRIENDLY_CORE;
      ctx.globalAlpha = 1;
      ctx.lineWidth = 2.8;
      ctx.stroke();
      break;
    }

    case 'glaive': {
      // Spinning mint-cyan 4-blade star
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.65, 0, TWO_PI);
      ctx.fillStyle = FRIENDLY_HALO;
      ctx.fill();

      ctx.rotate(p.spin || time * 18);
      for (let i = 0; i < 4; i++) {
        ctx.rotate(Math.PI / 2);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(r * 0.85, -r * 0.65, r * 1.5, 0);
        ctx.quadraticCurveTo(r * 0.62, r * 0.24, 0, 0);
        ctx.fillStyle = i % 2 === 0 ? FRIENDLY_AQUA : FRIENDLY_CYAN;
        ctx.fill();
        ctx.strokeStyle = FRIENDLY_CORE;
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(2.8, r * 0.42), 0, TWO_PI);
      ctx.fillStyle = FRIENDLY_CORE;
      ctx.fill();
      break;
    }

    case 'rivet': {
      // Glowing sky-blue magnetic bolt (no dark danger border)
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.65, 0, TWO_PI);
      ctx.fillStyle = 'rgba(116, 185, 255, 0.28)';
      ctx.fill();

      ctx.rotate(velAngle);
      // Sleek magnetic bolt body
      ctx.beginPath();
      ctx.moveTo(r + 4.5, 0);
      ctx.lineTo(0, -(r * 0.85 + 1.2));
      ctx.lineTo(-(r + 3), 0);
      ctx.lineTo(0, r * 0.85 + 1.2);
      ctx.closePath();
      ctx.fillStyle = FRIENDLY_SKY;
      ctx.fill();
      ctx.strokeStyle = FRIENDLY_CYAN;
      ctx.lineWidth = 1.8;
      ctx.stroke();

      // Magnetic field cheek arcs
      ctx.strokeStyle = FRIENDLY_CORE;
      ctx.globalAlpha = 0.85;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.68, -0.7, 0.7);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.68, Math.PI - 0.7, Math.PI + 0.7);
      ctx.stroke();
      ctx.globalAlpha = 1;

      // Pure white luminous core
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(2.4, r * 0.4), 0, TWO_PI);
      ctx.fillStyle = FRIENDLY_CORE;
      ctx.fill();
      break;
    }

    case 'arrow':
    case 'bolt': {
      // Cyan-white energy arrow / directional bolt
      ctx.rotate(velAngle);
      const len = p.kind === 'arrow' ? 17 : 13.5;

      // Soft cyan glow behind arrow
      ctx.beginPath();
      ctx.ellipse(0, 0, len * 0.78, Math.max(5.5, r * 1.15), 0, 0, TWO_PI);
      ctx.fillStyle = FRIENDLY_HALO;
      ctx.fill();

      // Sleek energy arrow head
      ctx.beginPath();
      ctx.moveTo(len * 0.78, 0);
      ctx.lineTo(-len * 0.58, -Math.max(3.6, r * 0.68));
      ctx.lineTo(-len * 0.3, 0);
      ctx.lineTo(-len * 0.58, Math.max(3.6, r * 0.68));
      ctx.closePath();
      ctx.fillStyle = p.kind === 'arrow' ? FRIENDLY_CYAN : FRIENDLY_SKY;
      ctx.fill();
      ctx.strokeStyle = FRIENDLY_CORE;
      ctx.lineWidth = 1.4;
      ctx.stroke();

      // Pure white luminous spine
      ctx.beginPath();
      ctx.moveTo(len * 0.55, 0);
      ctx.lineTo(-len * 0.25, 0);
      ctx.strokeStyle = FRIENDLY_CORE;
      ctx.lineWidth = 2.0;
      ctx.lineCap = 'round';
      ctx.stroke();
      break;
    }

    case 'rocket':
    case 'missile': {
      // Sleek cyan-white thruster missile (including parried missiles!)
      ctx.rotate(velAngle);
      const flame = 7 + Math.sin(time * 42 + p.id) * 2.6;

      // Cool luminous halo
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.8, r * 1.25, 0, 0, TWO_PI);
      ctx.fillStyle = FRIENDLY_HALO;
      ctx.fill();

      // Cyan-white plasma thruster plume
      ctx.beginPath();
      ctx.moveTo(-r * 0.9, -3.8);
      ctx.lineTo(-r - flame, 0);
      ctx.lineTo(-r * 0.9, 3.8);
      ctx.closePath();
      ctx.fillStyle = FRIENDLY_CYAN;
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(-r * 0.9, -2.0);
      ctx.lineTo(-r - flame * 0.65, 0);
      ctx.lineTo(-r * 0.9, 2.0);
      ctx.closePath();
      ctx.fillStyle = FRIENDLY_CORE;
      ctx.fill();

      // Sleek missile fuselage with side fins
      ctx.beginPath();
      ctx.moveTo(r + 5.5, 0);
      ctx.lineTo(r * 0.25, -r * 0.6);
      ctx.lineTo(-r * 0.55, -r * 0.52);
      ctx.lineTo(-r - 1.5, -r * 0.98);
      ctx.lineTo(-r, -r * 0.42);
      ctx.lineTo(-r, r * 0.42);
      ctx.lineTo(-r - 1.5, r * 0.98);
      ctx.lineTo(-r * 0.55, r * 0.52);
      ctx.lineTo(r * 0.25, r * 0.6);
      ctx.closePath();
      ctx.fillStyle = FRIENDLY_SKY;
      ctx.fill();
      ctx.strokeStyle = FRIENDLY_CORE;
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Luminous pure white nose core
      ctx.beginPath();
      ctx.arc(r * 0.35, 0, Math.max(2.4, r * 0.36), 0, TWO_PI);
      ctx.fillStyle = FRIENDLY_CORE;
      ctx.fill();
      break;
    }

    case 'flame': {
      // Bright aqua-gold plasma starfire (unmistakably friendly, zero enemy red/orange!)
      const alpha = clamp(p.life / Math.max(0.01, p.maxLife), 0, 1);
      const outerR = r * (1.32 - alpha * 0.3);

      // Luminous aqua outer starfire aura
      ctx.globalAlpha = 0.36 + alpha * 0.48;
      ctx.beginPath();
      ctx.arc(0, 0, outerR, 0, TWO_PI);
      ctx.fillStyle = FRIENDLY_AQUA;
      ctx.fill();

      // Bright cyan-to-starlight-gold plasma body
      ctx.globalAlpha = 0.65 + alpha * 0.35;
      ctx.beginPath();
      ctx.arc(0, 0, outerR * 0.74, 0, TWO_PI);
      ctx.fillStyle = alpha > 0.45 ? FRIENDLY_STARFIRE_GOLD : FRIENDLY_CYAN;
      ctx.fill();

      // Pure white luminous starfire core
      ctx.globalAlpha = 0.8 + alpha * 0.2;
      ctx.fillStyle = FRIENDLY_CORE;
      drawFourPointStar(ctx, 0, 0, outerR * 0.62, outerR * 0.26);
      ctx.fill();
      break;
    }

    case 'meteor':
    case 'firework':
    case 'mortar': {
      // Radiant starlight-blue comet (and parried mortar shells!)
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.65, 0, TWO_PI);
      ctx.fillStyle = 'rgba(116, 185, 255, 0.3)';
      ctx.fill();

      ctx.beginPath();
      ctx.arc(0, 0, r, 0, TWO_PI);
      ctx.fillStyle = FRIENDLY_SKY;
      ctx.fill();
      ctx.strokeStyle = FRIENDLY_CYAN;
      ctx.lineWidth = 2.0;
      ctx.stroke();

      ctx.rotate(time * 5 + p.id);
      ctx.fillStyle = FRIENDLY_CORE;
      drawFourPointStar(ctx, 0, 0, r * 0.85, r * 0.3);
      ctx.fill();
      break;
    }

    case 'staff_orb': {
      // Radiant aqua-white star orb
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.65, 0, TWO_PI);
      ctx.fillStyle = 'rgba(0, 245, 212, 0.28)';
      ctx.fill();

      ctx.beginPath();
      ctx.arc(0, 0, r * 0.92, 0, TWO_PI);
      ctx.fillStyle = FRIENDLY_CYAN;
      ctx.fill();

      ctx.rotate(time * 5.5 + p.id);
      ctx.fillStyle = FRIENDLY_AQUA;
      drawFourPointStar(ctx, 0, 0, r * 1.55, r * 0.52);
      ctx.fill();

      ctx.fillStyle = FRIENDLY_CORE;
      drawFourPointStar(ctx, 0, 0, r * 0.92, r * 0.32);
      ctx.fill();
      break;
    }

    case 'stardust':
    case 'firework_sub': {
      // Bright cyan sparkle
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.5, 0, TWO_PI);
      ctx.fillStyle = FRIENDLY_HALO;
      ctx.fill();

      ctx.rotate(time * 6 + p.id);
      ctx.fillStyle = FRIENDLY_CYAN;
      drawFourPointStar(ctx, 0, 0, r * 1.48, r * 0.5);
      ctx.fill();

      ctx.fillStyle = FRIENDLY_CORE;
      drawFourPointStar(ctx, 0, 0, r * 0.78, r * 0.26);
      ctx.fill();
      break;
    }

    default: {
      // pulse, scatter, and any parried enemy projectiles (boss_orb, spread_orb, frost_shard, gear_shot, sniper_shot)
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.6, 0, TWO_PI);
      ctx.fillStyle = FRIENDLY_HALO;
      ctx.fill();

      ctx.beginPath();
      ctx.arc(0, 0, r, 0, TWO_PI);
      ctx.fillStyle = p.kind === 'scatter' ? FRIENDLY_SKY : FRIENDLY_CYAN;
      ctx.fill();
      ctx.strokeStyle = FRIENDLY_CORE;
      ctx.lineWidth = 1.4;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(0, 0, r * 0.48, 0, TWO_PI);
      ctx.fillStyle = FRIENDLY_CORE;
      ctx.fill();
      break;
    }
  }
}

function renderEnemyProjectile(
  ctx: CanvasRenderingContext2D,
  p: Projectile,
  time: number,
  velAngle: number
): void {
  const r = Math.max(4.5, p.radius);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Universal soft crimson danger halo behind EVERY enemy projectile
  ctx.beginPath();
  ctx.arc(0, 0, Math.max(r * 1.75, r + 5), 0, TWO_PI);
  ctx.fillStyle = ENEMY_HALO;
  ctx.fill();

  switch (p.kind) {
    case 'missile': {
      // Hostile missile with distinct fins + unified crimson/orange + dark ink ring + hot yellow-white core
      ctx.rotate(velAngle);
      const flame = 6.5 + Math.sin(time * 42 + p.id) * 2.5;

      // Hazard orange-yellow thruster flame
      ctx.beginPath();
      ctx.moveTo(-r * 0.9, -3.8);
      ctx.lineTo(-r - flame, 0);
      ctx.lineTo(-r * 0.9, 3.8);
      ctx.closePath();
      ctx.fillStyle = ENEMY_ORANGE;
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(-r * 0.9, -2.0);
      ctx.lineTo(-r - flame * 0.62, 0);
      ctx.lineTo(-r * 0.9, 2.0);
      ctx.closePath();
      ctx.fillStyle = ENEMY_CORE;
      ctx.fill();

      // Finned warhead fuselage
      ctx.beginPath();
      ctx.moveTo(r + 5.5, 0);
      ctx.lineTo(r * 0.25, -r * 0.62);
      ctx.lineTo(-r * 0.45, -r * 0.54);
      ctx.lineTo(-r - 2.0, -r * 1.08);
      ctx.lineTo(-r * 0.85, -r * 0.42);
      ctx.lineTo(-r * 0.85, r * 0.42);
      ctx.lineTo(-r - 2.0, r * 1.08);
      ctx.lineTo(-r * 0.45, r * 0.54);
      ctx.lineTo(r * 0.25, r * 0.62);
      ctx.closePath();
      ctx.fillStyle = ENEMY_CRIMSON;
      ctx.fill();
      ctx.strokeStyle = ENEMY_INK;
      ctx.lineWidth = ENEMY_OUTLINE_WIDTH;
      ctx.stroke();

      // Blazing hazard-orange stripe
      ctx.beginPath();
      ctx.moveTo(r * 0.05, -r * 0.42);
      ctx.lineTo(-r * 0.42, -r * 0.36);
      ctx.lineTo(-r * 0.42, r * 0.36);
      ctx.lineTo(r * 0.05, r * 0.42);
      ctx.closePath();
      ctx.fillStyle = ENEMY_ORANGE;
      ctx.fill();

      // Hot yellow-white warning nose core
      ctx.beginPath();
      ctx.arc(r * 0.42, 0, Math.max(2.3, r * 0.36), 0, TWO_PI);
      ctx.fillStyle = ENEMY_CORE;
      ctx.fill();
      break;
    }

    case 'mortar': {
      // Heavy hostile mortar bomb with blinking fuse!
      const blink = Math.sin(time * 28 + p.id) > 0;

      // Blinking fuse stem + live spark star
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.85);
      ctx.quadraticCurveTo(r * 0.2, -r - 3.5, r * 0.55, -r - 4.5);
      ctx.strokeStyle = ENEMY_INK;
      ctx.lineWidth = 3.2;
      ctx.stroke();
      ctx.strokeStyle = ENEMY_ORANGE;
      ctx.lineWidth = 1.4;
      ctx.stroke();

      // Main crimson mortar shell with thick dark ink contrast ring
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, TWO_PI);
      ctx.fillStyle = ENEMY_CRIMSON;
      ctx.fill();
      ctx.strokeStyle = ENEMY_INK;
      ctx.lineWidth = ENEMY_OUTLINE_WIDTH;
      ctx.stroke();

      // Blazing hazard-orange inner ring
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.66, 0, TWO_PI);
      ctx.fillStyle = ENEMY_ORANGE;
      ctx.fill();

      // Hot yellow-white warning core
      ctx.beginPath();
      ctx.arc(0, 0, r * (blink ? 0.44 : 0.34), 0, TWO_PI);
      ctx.fillStyle = ENEMY_CORE;
      ctx.fill();

      // Blinking fuse spark at tip
      const fx = r * 0.55;
      const fy = -r - 4.5;
      ctx.fillStyle = blink ? ENEMY_CORE : ENEMY_ORANGE;
      drawFourPointStar(ctx, fx, fy, blink ? 6.2 : 3.8, blink ? 2.4 : 1.5);
      ctx.fill();
      break;
    }

    case 'frost_shard': {
      // Sharp 4-point hostile diamond (100% unified Threat Crimson-Orange + Dark Ink!)
      ctx.rotate(velAngle);
      ctx.beginPath();
      ctx.moveTo(r + 5.5, 0);
      ctx.lineTo(0, -r * 0.78);
      ctx.lineTo(-r - 3.5, 0);
      ctx.lineTo(0, r * 0.78);
      ctx.closePath();
      ctx.fillStyle = ENEMY_CRIMSON;
      ctx.fill();
      ctx.strokeStyle = ENEMY_INK;
      ctx.lineWidth = ENEMY_OUTLINE_WIDTH;
      ctx.stroke();

      // Inner hazard-orange diamond facet
      ctx.beginPath();
      ctx.moveTo(r * 0.75 + 2.5, 0);
      ctx.lineTo(0, -r * 0.48);
      ctx.lineTo(-r * 0.72 - 1, 0);
      ctx.lineTo(0, r * 0.48);
      ctx.closePath();
      ctx.fillStyle = ENEMY_ORANGE;
      ctx.fill();

      // Hot yellow-white warning core diamond
      ctx.beginPath();
      ctx.moveTo(r * 0.5, 0);
      ctx.lineTo(0, -r * 0.26);
      ctx.lineTo(-r * 0.38, 0);
      ctx.lineTo(0, r * 0.26);
      ctx.closePath();
      ctx.fillStyle = ENEMY_CORE;
      ctx.fill();
      break;
    }

    case 'gear_shot': {
      // Spinning toothed hostile gear (100% unified Threat Crimson-Orange + Dark Ink!)
      ctx.rotate(time * 14 + p.id);
      const teeth = 6;
      ctx.beginPath();
      for (let i = 0; i < teeth * 2; i++) {
        const a = (i * Math.PI) / teeth;
        const tr = i % 2 === 0 ? r + 2.8 : r - 1.8;
        const px = Math.cos(a) * tr;
        const py = Math.sin(a) * tr;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fillStyle = ENEMY_ORANGE;
      ctx.fill();
      ctx.strokeStyle = ENEMY_INK;
      ctx.lineWidth = ENEMY_OUTLINE_WIDTH;
      ctx.stroke();

      // Vivid crimson inner gear body
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.68, 0, TWO_PI);
      ctx.fillStyle = ENEMY_CRIMSON;
      ctx.fill();

      // Hot yellow-white warning hub core
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.38, 0, TWO_PI);
      ctx.fillStyle = ENEMY_CORE;
      ctx.fill();
      break;
    }

    case 'sniper_shot': {
      // High-velocity hostile sniper dart (100% unified Threat Crimson-Orange + Dark Ink!)
      ctx.rotate(velAngle);
      const len = 18;
      const halfW = Math.max(3.8, r * 0.72);
      ctx.beginPath();
      ctx.moveTo(len * 0.78, 0);
      ctx.lineTo(-len * 0.58, -halfW);
      ctx.lineTo(-len * 0.3, 0);
      ctx.lineTo(-len * 0.58, halfW);
      ctx.closePath();
      ctx.fillStyle = ENEMY_CRIMSON;
      ctx.fill();
      ctx.strokeStyle = ENEMY_INK;
      ctx.lineWidth = ENEMY_OUTLINE_WIDTH;
      ctx.stroke();

      // Hazard orange inner wedge
      ctx.beginPath();
      ctx.moveTo(len * 0.52, 0);
      ctx.lineTo(-len * 0.3, -halfW * 0.5);
      ctx.lineTo(-len * 0.16, 0);
      ctx.lineTo(-len * 0.3, halfW * 0.5);
      ctx.closePath();
      ctx.fillStyle = ENEMY_ORANGE;
      ctx.fill();

      // Hot yellow-white piercing core streak
      ctx.beginPath();
      ctx.moveTo(len * 0.45, 0);
      ctx.lineTo(-len * 0.14, 0);
      ctx.strokeStyle = ENEMY_CORE;
      ctx.lineWidth = 2.2;
      ctx.stroke();
      break;
    }

    default: {
      // spread_orb, boss_orb, and any future enemy projectile
      const pulse = p.kind === 'boss_orb' ? 1 + 0.08 * Math.sin(time * 18 + p.id) : 1;

      // Vivid Crimson-Red outer body with thick dark ink contrast ring
      ctx.beginPath();
      ctx.arc(0, 0, r * pulse, 0, TWO_PI);
      ctx.fillStyle = ENEMY_CRIMSON;
      ctx.fill();
      ctx.strokeStyle = ENEMY_INK;
      ctx.lineWidth = ENEMY_OUTLINE_WIDTH;
      ctx.stroke();

      // Blazing Hazard Orange inner ring
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.68 * pulse, 0, TWO_PI);
      ctx.fillStyle = ENEMY_ORANGE;
      ctx.fill();

      // Hot Yellow-White warning core
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.42 * pulse, 0, TWO_PI);
      ctx.fillStyle = ENEMY_CORE;
      ctx.fill();
      break;
    }
  }
}

function renderProjectile(
  ctx: CanvasRenderingContext2D,
  p: Projectile,
  time: number
): void {
  const enemyFade = !p.fromPlayer ? clamp(p.life / 0.26, 0, 1) : 1;
  if (enemyFade <= 0.01) return;

  // Unified faction-coded projectile ribbon trail
  if (p.trail.length >= 2) {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    if (p.fromPlayer) {
      const friendlyTint = getFriendlyTrailColor(p.kind);
      for (let i = 0; i < p.trail.length - 1; i++) {
        const a = p.trail[i];
        const b = p.trail[i + 1];
        const frac = (i + 1) / p.trail.length;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.strokeStyle = friendlyTint;
        ctx.globalAlpha = frac * 0.44;
        ctx.lineWidth = Math.max(1.6, p.radius * 1.12 * frac);
        ctx.stroke();

        ctx.strokeStyle = FRIENDLY_CORE;
        ctx.globalAlpha = frac * 0.56;
        ctx.lineWidth = Math.max(0.9, p.radius * 0.4 * frac);
        ctx.stroke();
      }
    } else {
      for (let i = 0; i < p.trail.length - 1; i++) {
        const a = p.trail[i];
        const b = p.trail[i + 1];
        const frac = (i + 1) / p.trail.length;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.strokeStyle = ENEMY_INK;
        ctx.globalAlpha = frac * 0.34 * enemyFade;
        ctx.lineWidth = Math.max(2.6, p.radius * 1.05 * frac + 1.8);
        ctx.stroke();

        ctx.strokeStyle = frac > 0.6 ? ENEMY_ORANGE : ENEMY_CRIMSON;
        ctx.globalAlpha = frac * 0.62 * enemyFade;
        ctx.lineWidth = Math.max(1.6, p.radius * 0.86 * frac);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  const velAngle = Math.atan2(p.vy, p.vx);

  ctx.save();
  ctx.translate(p.x, p.y);
  if (p.fromPlayer) {
    renderPlayerProjectile(ctx, p, time, velAngle);
  } else {
    if (enemyFade < 1) {
      const scale = 0.35 + 0.65 * enemyFade;
      ctx.globalAlpha = enemyFade;
      ctx.scale(scale, scale);
    }
    renderEnemyProjectile(ctx, p, time, velAngle);
  }
  ctx.restore();
}

export function renderProjectiles(ctx: CanvasRenderingContext2D, level: LevelState): void {
  const time = level.timeElapsed;
  // Pass 1: Friendly player projectiles underneath
  for (const p of level.projectiles) {
    if (p.dead || p.life <= 0 || !p.fromPlayer) continue;
    renderProjectile(ctx, p, time);
  }
  // Pass 2: Hostile enemy projectiles ALWAYS rendered on top for crystal-clear dodge readability!
  for (const p of level.projectiles) {
    if (p.dead || p.life <= 0 || p.fromPlayer) continue;
    renderProjectile(ctx, p, time);
  }
}

// ============================================================================
// 12. LIGHTNINGS, PARTICLES & FLOATING TEXTS
// ============================================================================

function renderLightningBolt(
  ctx: CanvasRenderingContext2D,
  bolt: LightningBolt,
  time: number
): void {
  if (bolt.points.length < 2) return;
  const alpha = clamp(bolt.timer / Math.max(0.001, bolt.duration), 0, 1);

  const jagged: { x: number; y: number }[] = [bolt.points[0]];
  for (let i = 0; i < bolt.points.length - 1; i++) {
    const a = bolt.points[i];
    const b = bolt.points[i + 1];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const dist = Math.hypot(dx, dy) || 1;
    const nx = -dy / dist;
    const ny = dx / dist;
    const steps = clamp(Math.floor(dist / 24), 2, 7);

    for (let s = 1; s < steps; s++) {
      const t = s / steps;
      const jitter = Math.sin(time * 95 + i * 17 + s * 31) * 9;
      jagged.push({
        x: a.x + dx * t + nx * jitter,
        y: a.y + dy * t + ny * jitter,
      });
    }
    jagged.push(b);
  }

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  ctx.beginPath();
  ctx.moveTo(jagged[0].x, jagged[0].y);
  for (let i = 1; i < jagged.length; i++) {
    ctx.lineTo(jagged[i].x, jagged[i].y);
  }

  ctx.strokeStyle = bolt.color;
  ctx.globalAlpha = alpha * 0.5;
  ctx.lineWidth = 8.5;
  ctx.stroke();

  ctx.globalAlpha = alpha * 0.9;
  ctx.lineWidth = 3.8;
  ctx.stroke();

  ctx.strokeStyle = '#ffffff';
  ctx.globalAlpha = alpha;
  ctx.lineWidth = 1.7;
  ctx.stroke();

  for (let i = 1; i < bolt.points.length; i++) {
    const pt = bolt.points[i];
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, 4.5 * alpha, 0, TWO_PI);
    ctx.fill();
  }

  ctx.restore();
}

export function renderLightnings(ctx: CanvasRenderingContext2D, level: LevelState): void {
  const time = level.timeElapsed;
  for (const bolt of level.lightnings) {
    renderLightningBolt(ctx, bolt, time);
  }
}

export function renderParticles(ctx: CanvasRenderingContext2D, particles: Particle[]): void {
  for (const pt of particles) {
    const alpha = clamp(pt.life / Math.max(0.001, pt.maxLife), 0, 1);
    const sz = pt.size * (0.35 + 0.65 * alpha);

    ctx.save();
    ctx.translate(pt.x, pt.y);
    ctx.rotate(pt.rotation);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = pt.color;

    if (pt.shape === 'circle') {
      ctx.beginPath();
      ctx.arc(0, 0, sz * 0.6, 0, TWO_PI);
      ctx.fill();
    } else if (pt.shape === 'square') {
      ctx.fillRect(-sz * 0.5, -sz * 0.5, sz, sz);
    } else {
      ctx.beginPath();
      ctx.moveTo(0, -sz * 0.8);
      ctx.lineTo(sz * 0.6, 0);
      ctx.lineTo(0, sz * 0.8);
      ctx.lineTo(-sz * 0.6, 0);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }
}

export function renderFloatingTexts(ctx: CanvasRenderingContext2D, texts: FloatingText[]): void {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  for (const ft of texts) {
    const frac = clamp(ft.life / Math.max(0.001, ft.maxLife), 0, 1);
    const progress = 1 - frac;
    const alpha = frac < 0.3 ? frac / 0.3 : 1;
    const pop = frac > 0.82 ? 1 + ((frac - 0.82) / 0.18) * 0.25 : 1;
    const fontSize = Math.round(14 * ft.scale * pop);

    ctx.save();
    ctx.translate(ft.x, ft.y);
    ctx.globalAlpha = alpha;

    if (ft.critPulse) {
      const pulseScale = 1 + Math.sin(progress * Math.PI * 3) * 0.14;
      ctx.scale(pulseScale, pulseScale);
    }

    ctx.font = `900 ${fontSize}px "Inter", "PingFang SC", system-ui, sans-serif`;
    ctx.lineJoin = 'round';

    if (ft.critPulse) {
      // Crisp dark ink outline first (unblurred) for high contrast
      ctx.lineWidth = 4.2;
      ctx.strokeStyle = 'rgba(15, 10, 26, 0.9)';
      ctx.strokeText(ft.text, 0, 0);

      // Radiant golden/cyan outer glow + bright inner rim highlight
      ctx.shadowColor = ft.color;
      ctx.shadowBlur = 10;
      ctx.lineWidth = 1.4;
      ctx.strokeStyle = '#fff9db';
      ctx.strokeText(ft.text, 0, 0);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, 0, 0);

      // Tiny flanking ✦ sparks on left and right of crit text
      const halfW = ctx.measureText(ft.text).width * 0.5;
      const sparkOffset = halfW + 7.5;
      const sparkR = clamp(fontSize * 0.24, 3.2, 5.4);
      const sparkSpin = progress * Math.PI * 0.9;
      for (const side of [-1, 1]) {
        ctx.save();
        ctx.translate(side * sparkOffset, -1);
        ctx.rotate(side * sparkSpin);
        ctx.fillStyle = '#fff9db';
        drawFourPointStar(ctx, 0, 0, sparkR, sparkR * 0.35);
        ctx.fill();
        ctx.restore();
      }
    } else {
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = 'rgba(15, 10, 26, 0.84)';
      ctx.strokeText(ft.text, 0, 0);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, 0, 0);
    }
    ctx.restore();
  }

  ctx.restore();
}

// ============================================================================
// 13. SCREEN-SPACE OVERLAYS (Chrono Vignette + Off-screen Monster Waypoint)
// ============================================================================

export function renderChronoVignette(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  chronoTimer: number,
  time: number
): void {
  if (chronoTimer <= 0) return;
  const fade = clamp(chronoTimer / 0.6, 0, 1);
  const pulse = 0.85 + 0.15 * Math.sin(time * 6);

  ctx.save();
  const cx = width * 0.5;
  const cy = height * 0.5;
  const innerR = Math.min(width, height) * 0.34;
  const outerR = Math.hypot(cx, cy);
  const grad = ctx.createRadialGradient(cx, cy, innerR, cx, cy, outerR);
  grad.addColorStop(0, 'rgba(255, 209, 102, 0)');
  grad.addColorStop(0.7, `rgba(255, 209, 102, ${0.1 * fade * pulse})`);
  grad.addColorStop(1, `rgba(255, 195, 70, ${0.32 * fade * pulse})`);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  ctx.strokeStyle = `rgba(255, 215, 110, ${0.48 * fade * pulse})`;
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, width - 8, height - 8);
  ctx.restore();
}

export function renderOffscreenMonsterWaypoint(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  level: LevelState,
  camera: RenderCamera,
  palette: BiomePalette
): void {
  const m = level.monster;
  if (m.fed) return;

  const zoom = Math.max(0.1, camera.zoom);
  const sx = (m.x - camera.x) * zoom + width * 0.5;
  const sy = (m.y - camera.y) * zoom + height * 0.5;

  const pad = 28;
  if (sx >= pad && sx <= width - pad && sy >= pad && sy <= height - pad) {
    return;
  }

  const cx = width * 0.5;
  const cy = height * 0.5;
  const dx = sx - cx;
  const dy = sy - cy;
  const angle = Math.atan2(dy, dx);

  const edgePad = 42;
  const halfW = Math.max(20, cx - edgePad);
  const halfH = Math.max(20, cy - edgePad);

  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const scaleX = Math.abs(cos) > 1e-4 ? halfW / Math.abs(cos) : Infinity;
  const scaleY = Math.abs(sin) > 1e-4 ? halfH / Math.abs(sin) : Infinity;
  const t = Math.min(scaleX, scaleY);

  const ax = cx + cos * t;
  const ay = cy + sin * t;

  const pulse = 1 + 0.1 * Math.sin(level.timeElapsed * 7);
  const badgeColor = m.isBoss && m.vulnerable ? '#ffd166' : palette.monsterBelly;

  ctx.save();
  ctx.translate(ax, ay);
  ctx.scale(pulse, pulse);

  // Directional arrow chevron pointing at monster
  ctx.save();
  ctx.rotate(angle);
  ctx.beginPath();
  ctx.moveTo(22, 0);
  ctx.lineTo(10, -8);
  ctx.lineTo(13, 0);
  ctx.lineTo(10, 8);
  ctx.closePath();
  ctx.fillStyle = badgeColor;
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.restore();

  // Iconic dark monster medallion
  ctx.beginPath();
  ctx.arc(0, 0, 12.5, 0, TWO_PI);
  ctx.fillStyle = palette.monsterBody;
  ctx.fill();
  ctx.strokeStyle = badgeColor;
  ctx.lineWidth = 2.4;
  ctx.stroke();

  // Tiny monster eyes
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(-3.6, -2, 2.5, 0, TWO_PI);
  ctx.arc(3.6, -2, 2.5, 0, TWO_PI);
  ctx.fill();
  ctx.fillStyle = '#120b1d';
  ctx.beginPath();
  ctx.arc(-3.2, -2, 1.1, 0, TWO_PI);
  ctx.arc(4.0, -2, 1.1, 0, TWO_PI);
  ctx.fill();

  // Tiny grin
  ctx.fillStyle = badgeColor;
  ctx.beginPath();
  ctx.arc(0, 3.8, 4.4, 0, Math.PI);
  ctx.fill();

  ctx.restore();
}

export function renderOffscreenPartnerWaypoint(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  level: LevelState,
  camera: { x: number; y: number; zoom: number }
): void {
  const partner = level.coopPartner;
  if (!partner || partner.player.eaten) return;

  const zoom = Math.max(0.1, camera.zoom);
  const sx = (partner.player.x - camera.x) * zoom + width * 0.5;
  const sy = (partner.player.y - camera.y) * zoom + height * 0.5;

  // Inside viewport (with 36px margin) -> no offscreen arrow needed
  const pad = 36;
  if (sx >= pad && sx <= width - pad && sy >= pad && sy <= height - pad) {
    return;
  }

  const cx = width * 0.5;
  const cy = height * 0.5;
  const dx = sx - cx;
  const dy = sy - cy;
  const angle = Math.atan2(dy, dx);

  const edgePad = 42;
  const halfW = Math.max(20, cx - edgePad);
  const halfH = Math.max(20, cy - edgePad);

  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const scaleX = Math.abs(cos) > 1e-4 ? halfW / Math.abs(cos) : Infinity;
  const scaleY = Math.abs(sin) > 1e-4 ? halfH / Math.abs(sin) : Infinity;
  const t = Math.min(scaleX, scaleY);

  const ax = cx + cos * t;
  const ay = cy + sin * t;

  const time = level.timeElapsed;
  const isDowned = Boolean(partner.downed || partner.player.downed);
  const shortLabel = partner.slot === 1 ? 'P1' : 'P2';
  const dist = Math.hypot(partner.player.x - camera.x, partner.player.y - camera.y);
  const distText = `${Math.max(1, Math.round(dist / 10))}m`;

  const flash = 0.5 + 0.5 * Math.sin(time * (isDowned ? 14 : 6.5));
  const pulse = isDowned ? 1 + 0.14 * flash : 1 + 0.06 * flash;
  const primaryColor = isDowned
    ? flash > 0.5
      ? '#ff4757'
      : '#ffd166'
    : '#48f5ff';
  const hpRatio = clamp(partner.hp / Math.max(1, partner.maxHp), 0, 1);
  const hpDotColor =
    hpRatio > 0.5 ? '#2ed573' : hpRatio > 0.25 ? '#ffd166' : '#ff4757';

  ctx.save();
  ctx.translate(ax, ay);

  // Expanding SOS ring when partner is downed
  if (isDowned) {
    const ripple = (time * 1.6) % 1;
    ctx.beginPath();
    ctx.arc(0, 0, 15 + ripple * 18, 0, TWO_PI);
    ctx.strokeStyle = ripple < 0.5 ? '#ff4757' : '#ffd166';
    ctx.globalAlpha = (1 - ripple) * 0.8;
    ctx.lineWidth = 2.4;
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  ctx.save();
  ctx.scale(pulse, pulse);

  // Glowing directional arrow pointing toward partner
  ctx.save();
  ctx.rotate(angle);
  ctx.shadowColor = primaryColor;
  ctx.shadowBlur = isDowned ? 14 : 9;
  ctx.beginPath();
  ctx.moveTo(25, 0);
  ctx.lineTo(13, -8.5);
  ctx.lineTo(16, 0);
  ctx.lineTo(13, 8.5);
  ctx.closePath();
  ctx.fillStyle = primaryColor;
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.restore();

  // Sleek dark-glass circular medallion
  ctx.save();
  ctx.shadowColor = primaryColor;
  ctx.shadowBlur = isDowned ? 12 : 8;
  ctx.beginPath();
  ctx.arc(0, 0, 14, 0, TWO_PI);
  ctx.fillStyle = isDowned ? 'rgba(38, 10, 22, 0.92)' : 'rgba(12, 16, 36, 0.88)';
  ctx.fill();
  ctx.strokeStyle = primaryColor;
  ctx.lineWidth = isDowned ? 2.6 : 2.1;
  ctx.stroke();
  ctx.restore();

  // Partner short label (P1 / P2)
  ctx.font = '900 10.5px "Trebuchet MS", "Arial Black", system-ui, sans-serif';
  ctx.fillStyle = isDowned ? '#fff6cc' : '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(shortLabel, 0, -1.5);

  // Tiny HP dot tucked cleanly at bottom of medallion
  ctx.beginPath();
  ctx.arc(0, 7.2, 2.7, 0, TWO_PI);
  ctx.fillStyle = isDowned ? (flash > 0.5 ? '#ffd166' : '#ff4757') : hpDotColor;
  ctx.fill();
  ctx.strokeStyle = '#120b1d';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.restore();

  // Compact distance + SOS rescue badge positioned cleanly inward so it never clips off-screen
  const badgeText = isDowned ? `🆘 救援! ${distText}` : distText;
  ctx.font = isDowned
    ? '900 10px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif'
    : '800 9.5px "Trebuchet MS", system-ui, sans-serif';
  const tw = ctx.measureText(badgeText).width;
  const bw = Math.max(isDowned ? 74 : 34, tw + 12);
  const bh = isDowned ? 17 : 15;

  // Offset slightly below medallion, or above if near bottom edge; clamp X inside viewport
  const localBy = ay > height - 72 ? -28 : 25;
  const desiredScreenBx = clamp(ax, bw * 0.5 + 8, width - bw * 0.5 - 8);
  const localBx = desiredScreenBx - ax;

  traceRoundedRect(ctx, localBx - bw * 0.5, localBy - bh * 0.5, bw, bh, bh * 0.5);
  ctx.fillStyle = isDowned ? 'rgba(42, 10, 20, 0.92)' : 'rgba(12, 12, 30, 0.84)';
  ctx.fill();
  ctx.strokeStyle = primaryColor;
  ctx.lineWidth = isDowned ? 1.6 : 1.15;
  ctx.stroke();

  ctx.fillStyle = isDowned ? '#fff5c4' : '#d8f9ff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(badgeText, localBx, localBy + 0.5);

  ctx.restore();
}
