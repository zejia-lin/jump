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
  type RenderCamera,
} from './world';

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

    // Outer neon bloom
    ctx.strokeStyle = wave.color;
    ctx.globalAlpha = frac * 0.42;
    ctx.lineWidth = wave.radius * 1.1;
    ctx.stroke();

    // Vivid wave crest
    ctx.globalAlpha = frac * 0.95;
    ctx.lineWidth = wave.radius * 0.5;
    ctx.stroke();

    // Hot white leading edge
    ctx.strokeStyle = '#ffffff';
    ctx.globalAlpha = frac;
    ctx.lineWidth = 2.4;
    ctx.stroke();

    // Bright leading crest flare
    const head = pts[0];
    ctx.fillStyle = '#ffffff';
    drawFourPointStar(ctx, head.x, head.y, 9 * frac + 2, 3.2 * frac + 1);
    ctx.fill();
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
// 3. BLACK HOLES (Swirling Event Horizon + Purple Accretion Rings)
// ============================================================================

function renderBlackHole(
  ctx: CanvasRenderingContext2D,
  bh: BlackHole,
  time: number
): void {
  const frac = clamp(bh.timer / Math.max(0.01, bh.maxTimer), 0, 1);
  const pulse = 1 + 0.08 * Math.sin(time * (bh.overloaded ? 26 : 11) + bh.id);
  const coreR = Math.max(8, bh.radius * (0.75 + 0.25 * Math.sin(frac * Math.PI)));

  ctx.save();
  ctx.translate(bh.x, bh.y);

  // Outer gravitational pull field halo
  const pullGrad = ctx.createRadialGradient(0, 0, coreR, 0, 0, bh.pullRadius);
  pullGrad.addColorStop(0, bh.overloaded ? 'rgba(255, 62, 165, 0.34)' : 'rgba(199, 125, 255, 0.26)');
  pullGrad.addColorStop(0.65, 'rgba(130, 60, 220, 0.08)');
  pullGrad.addColorStop(1, 'rgba(20, 8, 40, 0)');
  ctx.fillStyle = pullGrad;
  ctx.beginPath();
  ctx.arc(0, 0, bh.pullRadius, 0, TWO_PI);
  ctx.fill();

  // Inward-spiraling gravity distortion streaks
  ctx.save();
  ctx.rotate(-time * 3.2);
  ctx.strokeStyle = bh.overloaded ? '#ff9ff3' : '#c77dff';
  ctx.lineWidth = 1.8;
  ctx.lineCap = 'round';
  for (let arm = 0; arm < 4; arm++) {
    const base = (arm * Math.PI) / 2;
    ctx.globalAlpha = 0.48;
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

  // Spinning purple-magenta accretion rings
  ctx.save();
  ctx.rotate(time * 2.6);
  ctx.strokeStyle = '#ff9ff3';
  ctx.globalAlpha = 0.85;
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.ellipse(0, 0, coreR * 1.9 * pulse, coreR * 0.78 * pulse, 0.35, 0, TWO_PI);
  ctx.stroke();

  ctx.strokeStyle = '#c77dff';
  ctx.globalAlpha = 0.7;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.ellipse(0, 0, coreR * 1.65 * pulse, coreR * 0.65 * pulse, -0.85, 0, TWO_PI);
  ctx.stroke();
  ctx.restore();

  // Pitch-dark event horizon core with glowing white-violet photon ring
  ctx.beginPath();
  ctx.arc(0, 0, coreR * pulse, 0, TWO_PI);
  ctx.fillStyle = '#05020a';
  ctx.fill();
  ctx.strokeStyle = bh.overloaded ? '#ffd166' : '#ffffff';
  ctx.lineWidth = 2.4;
  ctx.stroke();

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
    // Crackling Magnet Chain with zigzag energy wave
    const steps = clamp(Math.floor(dist / 20), 3, 14);
    ctx.beginPath();
    ctx.moveTo(t.x1, t.y1);
    for (let i = 1; i < steps; i++) {
      const u = i / steps;
      const jitter = Math.sin(time * 42 + i * 2.7) * 6.5;
      ctx.lineTo(t.x1 + dx * u + nx * jitter, t.y1 + dy * u + ny * jitter);
    }
    ctx.lineTo(t.x2, t.y2);

    ctx.strokeStyle = t.color;
    ctx.globalAlpha = 0.42;
    ctx.lineWidth = t.width * 2.4;
    ctx.stroke();

    ctx.globalAlpha = 0.95;
    ctx.lineWidth = t.width;
    ctx.stroke();

    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.6;
    ctx.stroke();
  } else if (t.kind === 'plasma') {
    // Ramping Plasma Beam with hot core & surging energy pulses
    const pulse = 1 + 0.16 * Math.sin(time * 28);
    ctx.beginPath();
    ctx.moveTo(t.x1, t.y1);
    ctx.lineTo(t.x2, t.y2);

    ctx.strokeStyle = t.color;
    ctx.globalAlpha = 0.35;
    ctx.lineWidth = t.width * 2.8 * pulse;
    ctx.stroke();

    ctx.globalAlpha = 0.92;
    ctx.lineWidth = t.width * 1.25 * pulse;
    ctx.stroke();

    ctx.strokeStyle = '#ffffff';
    ctx.globalAlpha = 1;
    ctx.lineWidth = Math.max(1.8, t.width * 0.48);
    ctx.stroke();

    // Traveling plasma beads along beam
    for (let i = 0; i < 3; i++) {
      const u = (time * 2.4 + i / 3) % 1;
      ctx.beginPath();
      ctx.arc(t.x1 + dx * u, t.y1 + dy * u, t.width * 0.72, 0, TWO_PI);
      ctx.fillStyle = '#ffffff';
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
    // Deadly Twin Oracle magenta laser link!
    const flicker = 0.85 + 0.15 * Math.sin(time * 38);
    ctx.beginPath();
    ctx.moveTo(t.x1, t.y1);
    ctx.lineTo(t.x2, t.y2);

    ctx.strokeStyle = '#ff3ea5';
    ctx.globalAlpha = 0.42 * flicker;
    ctx.lineWidth = t.width * 2.6;
    ctx.stroke();

    ctx.globalAlpha = 0.96;
    ctx.lineWidth = t.width * 1.15;
    ctx.stroke();

    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = Math.max(2, t.width * 0.45);
    ctx.stroke();
  }

  ctx.restore();
}

export function renderTethers(ctx: CanvasRenderingContext2D, level: LevelState): void {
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

    ctx.beginPath();
    ctx.moveTo(b.x, b.y);
    ctx.lineTo(ex, ey);
    ctx.strokeStyle = b.color;
    ctx.globalAlpha = 0.25 + prog * 0.55;
    ctx.lineWidth = 1.8 + prog * 2.4;
    ctx.setLineDash([10, 7]);
    ctx.lineDashOffset = -time * 48;
    ctx.stroke();
    ctx.setLineDash([]);

    // Origin charge flash
    ctx.beginPath();
    ctx.arc(b.x, b.y, 6 + prog * 7 + pulse * 2, 0, TWO_PI);
    ctx.fillStyle = b.color;
    ctx.globalAlpha = 0.35 + prog * 0.45;
    ctx.fill();

    // Subtle telegraph hit dot where planet blocks the beam!
    if (blocked) {
      ctx.beginPath();
      ctx.arc(ex, ey, 4.5 + prog * 2.5, 0, TWO_PI);
      ctx.fillStyle = '#ffffff';
      ctx.globalAlpha = 0.5 + prog * 0.45;
      ctx.fill();
    }
  } else {
    // FIRING BEAM clipped strictly at b.actualLength!
    const flicker = 0.9 + 0.14 * Math.sin(time * 46 + b.id);
    const w = b.width * flicker;

    ctx.beginPath();
    ctx.moveTo(b.x, b.y);
    ctx.lineTo(ex, ey);

    // Outer neon bloom
    ctx.strokeStyle = b.color;
    ctx.globalAlpha = 0.32;
    ctx.lineWidth = w * 2.5;
    ctx.stroke();

    // Main laser body
    ctx.globalAlpha = 0.92;
    ctx.lineWidth = w;
    ctx.stroke();

    // Hot white core
    ctx.strokeStyle = '#ffffff';
    ctx.globalAlpha = 1;
    ctx.lineWidth = Math.max(2.2, w * 0.42);
    ctx.stroke();

    // Origin muzzle burst
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(b.x, b.y, w * 0.72, 0, TWO_PI);
    ctx.fill();

    // Impact spark glow at the planet block point!
    if (blocked) {
      const sparkR = w * 1.15 + Math.sin(time * 36) * 2.5;
      const impactGrad = ctx.createRadialGradient(ex, ey, 2, ex, ey, sparkR * 2.1);
      impactGrad.addColorStop(0, '#ffffff');
      impactGrad.addColorStop(0.45, b.color);
      impactGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = impactGrad;
      ctx.beginPath();
      ctx.arc(ex, ey, sparkR * 2.1, 0, TWO_PI);
      ctx.fill();

      ctx.save();
      ctx.translate(ex, ey);
      ctx.rotate(time * 10);
      ctx.fillStyle = '#ffffff';
      drawFourPointStar(ctx, 0, 0, sparkR * 1.35, sparkR * 0.36);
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
// 11. ALL PROJECTILES (All 21 Kinds!)
// ============================================================================

function renderProjectile(
  ctx: CanvasRenderingContext2D,
  p: Projectile,
  time: number
): void {
  // Smooth glowing ribbon trail
  if (p.trail.length >= 2) {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (let i = 0; i < p.trail.length - 1; i++) {
      const a = p.trail[i];
      const b = p.trail[i + 1];
      const frac = (i + 1) / p.trail.length;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.strokeStyle = p.color;
      ctx.globalAlpha = frac * 0.48;
      ctx.lineWidth = Math.max(1.4, p.radius * 1.15 * frac);
      ctx.stroke();
    }
    ctx.restore();
  }

  const velAngle = Math.atan2(p.vy, p.vx);

  ctx.save();
  ctx.translate(p.x, p.y);

  switch (p.kind) {
    case 'katana_wave': {
      // Sweeping piercing crimson crescent wave
      ctx.rotate(velAngle);
      const r = Math.max(14, p.radius * 1.35);
      ctx.beginPath();
      ctx.arc(-r * 0.35, 0, r, -1.15, 1.15);
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 7.5;
      ctx.lineCap = 'round';
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(-r * 0.35, 0, r - 1.5, -1.0, 1.0);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.8;
      ctx.stroke();
      break;
    }

    case 'glaive': {
      // Spinning 3-blade boomerang glaive
      ctx.rotate(p.spin || time * 18);
      for (let i = 0; i < 3; i++) {
        ctx.rotate(TWO_PI / 3);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(p.radius * 0.9, -p.radius * 0.7, p.radius * 1.45, 0);
        ctx.quadraticCurveTo(p.radius * 0.6, p.radius * 0.25, 0, 0);
        ctx.fillStyle = p.color;
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(0, 0, 3, 0, TWO_PI);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      break;
    }

    case 'bolt':
    case 'arrow':
    case 'sniper_shot': {
      // Crisp sleek directional bolt / star-arrow / sniper needle
      ctx.rotate(velAngle);
      const len = p.kind === 'sniper_shot' ? 18 : p.kind === 'arrow' ? 16 : 13;
      ctx.beginPath();
      ctx.moveTo(len * 0.75, 0);
      ctx.lineTo(-len * 0.6, -p.radius * 0.65);
      ctx.lineTo(-len * 0.35, 0);
      ctx.lineTo(-len * 0.6, p.radius * 0.65);
      ctx.closePath();
      ctx.fillStyle = p.color;
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      break;
    }

    case 'rocket':
    case 'missile': {
      // Guided rocket / enemy missile with fiery thruster tail
      ctx.rotate(velAngle);
      // Flame plume
      const flame = 6 + Math.sin(time * 42 + p.id) * 2.5;
      ctx.beginPath();
      ctx.moveTo(-p.radius, -3.5);
      ctx.lineTo(-p.radius - flame, 0);
      ctx.lineTo(-p.radius, 3.5);
      ctx.closePath();
      ctx.fillStyle = '#ffd166';
      ctx.fill();

      // Warhead fuselage
      ctx.beginPath();
      ctx.moveTo(p.radius + 5, 0);
      ctx.lineTo(p.radius * 0.2, -p.radius * 0.62);
      ctx.lineTo(-p.radius, -p.radius * 0.52);
      ctx.lineTo(-p.radius, p.radius * 0.52);
      ctx.lineTo(p.radius * 0.2, p.radius * 0.62);
      ctx.closePath();
      ctx.fillStyle = p.fromPlayer ? p.color : '#22142e';
      ctx.fill();
      ctx.strokeStyle = p.fromPlayer ? '#ffffff' : '#ff6b81';
      ctx.lineWidth = 1.8;
      ctx.stroke();

      // Warhead tip accent
      ctx.beginPath();
      ctx.arc(p.radius * 0.5, 0, 2.2, 0, TWO_PI);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      break;
    }

    case 'flame': {
      // Glowing expanding ember flame puff
      const alpha = clamp(p.life / Math.max(0.01, p.maxLife), 0, 1);
      ctx.globalAlpha = 0.4 + alpha * 0.6;
      ctx.beginPath();
      ctx.arc(0, 0, p.radius * (1.25 - alpha * 0.35), 0, TWO_PI);
      ctx.fillStyle = alpha > 0.55 ? '#ffd166' : '#ff6348';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(0, 0, p.radius * 0.48, 0, TWO_PI);
      ctx.fillStyle = '#fff9db';
      ctx.fill();
      break;
    }

    case 'frost_shard': {
      // Sharp crystalline ice dagger
      ctx.rotate(velAngle);
      ctx.beginPath();
      ctx.moveTo(p.radius + 5, 0);
      ctx.lineTo(0, -p.radius * 0.72);
      ctx.lineTo(-p.radius - 3, 0);
      ctx.lineTo(0, p.radius * 0.72);
      ctx.closePath();
      ctx.fillStyle = '#74f2ff';
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      break;
    }

    case 'gear_shot': {
      // Spinning spiked molten gear projectile
      ctx.rotate(time * 14 + p.id);
      const teeth = 6;
      ctx.beginPath();
      for (let i = 0; i < teeth * 2; i++) {
        const a = (i * Math.PI) / teeth;
        const r = i % 2 === 0 ? p.radius + 2.5 : p.radius - 2;
        const px = Math.cos(a) * r;
        const py = Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fillStyle = '#241724';
      ctx.fill();
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, p.radius * 0.35, 0, TWO_PI);
      ctx.fillStyle = '#ffd166';
      ctx.fill();
      break;
    }

    case 'meteor':
    case 'mortar':
    case 'firework': {
      // Heavy blazing orb / mortar shell
      ctx.beginPath();
      ctx.arc(0, 0, p.radius * 1.45, 0, TWO_PI);
      ctx.fillStyle = p.color;
      ctx.globalAlpha = 0.28;
      ctx.fill();
      ctx.globalAlpha = 1;

      ctx.beginPath();
      ctx.arc(0, 0, p.radius, 0, TWO_PI);
      ctx.fillStyle = p.kind === 'mortar' ? '#241426' : p.color;
      ctx.fill();
      ctx.strokeStyle = p.kind === 'mortar' ? '#ff9f43' : '#ffffff';
      ctx.lineWidth = 2.2;
      ctx.stroke();

      ctx.fillStyle = '#fff9db';
      drawFourPointStar(ctx, 0, 0, p.radius * 0.72, p.radius * 0.26);
      ctx.fill();
      break;
    }

    case 'stardust':
    case 'staff_orb':
    case 'firework_sub': {
      // Sparkling star-shaped projectile
      ctx.rotate(time * 6 + p.id);
      ctx.fillStyle = p.color;
      drawFourPointStar(ctx, 0, 0, p.radius * 1.45, p.radius * 0.52);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      drawFourPointStar(ctx, 0, 0, p.radius * 0.75, p.radius * 0.25);
      ctx.fill();
      break;
    }

    case 'rivet': {
      // Heavy magnetic diamond rivet
      ctx.rotate(velAngle);
      drawRegularPolygon(ctx, 0, 0, p.radius + 1.5, 4);
      ctx.fillStyle = '#1f152a';
      ctx.fill();
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 2.2;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, 2.2, 0, TWO_PI);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      break;
    }

    default: {
      // pulse, scatter, boss_orb, spread_orb
      // Outer soft glow
      ctx.beginPath();
      ctx.arc(0, 0, p.radius * 1.5, 0, TWO_PI);
      ctx.fillStyle = p.color;
      ctx.globalAlpha = 0.26;
      ctx.fill();
      ctx.globalAlpha = 1;

      // Crisp core sphere
      ctx.beginPath();
      ctx.arc(0, 0, p.radius, 0, TWO_PI);
      ctx.fillStyle = p.color;
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = !p.fromPlayer && p.parryable ? 2.0 : 1.3;
      ctx.stroke();

      // Bright inner highlight
      ctx.beginPath();
      ctx.arc(-p.radius * 0.22, -p.radius * 0.22, p.radius * 0.36, 0, TWO_PI);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      break;
    }
  }

  ctx.restore();
}

export function renderProjectiles(ctx: CanvasRenderingContext2D, level: LevelState): void {
  const time = level.timeElapsed;
  for (const p of level.projectiles) {
    if (p.dead) continue;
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
    const alpha = frac < 0.3 ? frac / 0.3 : 1;
    const pop = frac > 0.82 ? 1 + ((frac - 0.82) / 0.18) * 0.25 : 1;
    const fontSize = Math.round(14 * ft.scale * pop);

    ctx.save();
    ctx.translate(ft.x, ft.y);
    ctx.globalAlpha = alpha;
    ctx.font = `900 ${fontSize}px "Inter", "PingFang SC", system-ui, sans-serif`;
    ctx.lineWidth = 3.5;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(15, 10, 26, 0.84)';
    ctx.strokeText(ft.text, 0, 0);
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, 0, 0);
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
