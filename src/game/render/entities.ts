import { evaluateFeedingAlchemy, SEASONINGS } from '../data/biomes';
import { getCharacter } from '../data/characters';
import { clamp, isPlanetSolid } from '../math';
import type {
  BiomePalette,
  CharacterId,
  Enemy,
  LevelState,
  Monster,
  MonsterCore,
  Planet,
  PlayerState,
  RunState,
  SeasoningKind,
} from '../types';
import {
  TWO_PI,
  drawFourPointStar,
  drawHpBar,
  drawRegularPolygon,
  normalAngle,
  traceRoundedRect,
} from './world';

// ============================================================================
// 1. PLAYER (All 7 Iconic Silhouettes + Orbit Flow Ring + Energy & Hex Shields)
// ============================================================================

function drawPlayerEyes(
  ctx: CanvasRenderingContext2D,
  dir: number,
  y: number,
  eyeColor: string,
  eyeR = 3.1
): void {
  const shift = dir * 2.4;
  ctx.fillStyle = eyeColor;
  ctx.beginPath();
  ctx.arc(-3.6 + shift, y, eyeR, 0, TWO_PI);
  ctx.arc(3.6 + shift, y, eyeR, 0, TWO_PI);
  ctx.fill();

  ctx.fillStyle = '#120b1d';
  ctx.beginPath();
  ctx.arc(-3.6 + shift + dir * 1.0, y, eyeR * 0.44, 0, TWO_PI);
  ctx.arc(3.6 + shift + dir * 1.0, y, eyeR * 0.44, 0, TWO_PI);
  ctx.fill();
}

function drawCharacterSilhouette(
  ctx: CanvasRenderingContext2D,
  charId: CharacterId,
  accent: string,
  eyeColor: string,
  player: PlayerState,
  time: number
): void {
  const dir = player.facing >= 0 ? 1 : -1;
  const stride = player.grounded ? Math.sin(player.runCycle) : 0.45;
  const bodyInk = '#120d1d';

  // Iconic stubby animated TNTBF legs
  ctx.strokeStyle = bodyInk;
  ctx.lineWidth = 3.8;
  ctx.lineCap = 'round';

  const leftLegX = -4.2 + stride * 4.5;
  const rightLegX = 4.2 - stride * 4.5;
  const legLiftL = player.grounded ? Math.max(0, -stride) * 2.5 : 2.5;
  const legLiftR = player.grounded ? Math.max(0, stride) * 2.5 : 2.5;

  ctx.beginPath();
  ctx.moveTo(-3.8, 5);
  ctx.lineTo(leftLegX, player.radius - legLiftL);
  ctx.moveTo(3.8, 5);
  ctx.lineTo(rightLegX, player.radius - legLiftR);
  ctx.stroke();

  if (charId === 'pulse') {
    // PULSE: Bobbing cyan antenna + rounded explorer body + visor brow
    const bob = Math.sin(time * 9 + player.runCycle * 0.5) * 2.4;

    ctx.strokeStyle = bodyInk;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(0, -11);
    ctx.quadraticCurveTo(-dir * 4 + bob * 0.4, -18, -dir * 2 + bob, -23);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(-dir * 2 + bob, -23.5, 4.2, 0, TWO_PI);
    ctx.fillStyle = accent;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(-dir * 2 + bob, -23.5, 1.8, 0, TWO_PI);
    ctx.fillStyle = '#ffffff';
    ctx.fill();

    traceRoundedRect(ctx, -10.5, -13, 21, 21, 9.5);
    ctx.fillStyle = bodyInk;
    ctx.fill();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1.6;
    ctx.stroke();

    ctx.strokeStyle = accent;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-6 + dir * 2, -8.5);
    ctx.lineTo(6 + dir * 2, -8.5);
    ctx.stroke();

    drawPlayerEyes(ctx, dir, -2.5, eyeColor, 3.2);
  } else if (charId === 'blade') {
    // BLADE: Swept twin horns + angular assassin body + flowing crimson scarf collar
    ctx.fillStyle = bodyInk;
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1.4;

    ctx.beginPath();
    ctx.moveTo(-6, -11);
    ctx.lineTo(-dir * 13 - 3, -22);
    ctx.lineTo(-1, -13);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(6, -11);
    ctx.lineTo(-dir * 11 + 4, -20);
    ctx.lineTo(2, -13);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(-9.5, -11);
    ctx.quadraticCurveTo(0, -15, 9.5, -11);
    ctx.lineTo(10.5, 4);
    ctx.quadraticCurveTo(0, 9.5, -10.5, 4);
    ctx.closePath();
    ctx.fillStyle = bodyInk;
    ctx.fill();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1.6;
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(-10, 3.5);
    ctx.quadraticCurveTo(0, 7.5, 10, 3.5);
    ctx.lineTo(10, 7.5);
    ctx.quadraticCurveTo(0, 11, -10, 7.5);
    ctx.closePath();
    ctx.fillStyle = '#ff5e7e';
    ctx.fill();

    drawPlayerEyes(ctx, dir, -3.5, eyeColor, 3.0);
  } else if (charId === 'chrono') {
    // CHRONO: Floating golden halo ring + hooded scholar silhouette
    const hover = Math.sin(time * 5.2) * 2;

    ctx.save();
    ctx.translate(0, -20 + hover);
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.ellipse(0, 0, 11, 3.6, 0, 0, TWO_PI);
    ctx.stroke();

    const beadA = time * 4.2;
    ctx.fillStyle = '#fff9db';
    ctx.beginPath();
    ctx.arc(Math.cos(beadA) * 11, Math.sin(beadA) * 3.6, 2.2, 0, TWO_PI);
    ctx.fill();
    ctx.restore();

    ctx.beginPath();
    ctx.moveTo(-11, 7.5);
    ctx.bezierCurveTo(-12.5, -6, -9.5, -14.5, 0, -14.5);
    ctx.bezierCurveTo(9.5, -14.5, 12.5, -6, 11, 7.5);
    ctx.quadraticCurveTo(0, 10, -11, 7.5);
    ctx.closePath();
    ctx.fillStyle = bodyInk;
    ctx.fill();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1.7;
    ctx.stroke();

    // Golden hourglass clasp
    ctx.fillStyle = '#ffd166';
    drawFourPointStar(ctx, dir * 1.5, 4.2, 3.5, 1.4);
    ctx.fill();

    drawPlayerEyes(ctx, dir, -3.5, eyeColor, 3.1);
  } else if (charId === 'volt') {
    // VOLT: Twin Tesla-coil crown + armored blocky chassis + glowing visor bar
    const spark = 0.5 + 0.5 * Math.sin(time * 22);

    // Twin Tesla coils
    ctx.strokeStyle = bodyInk;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(-6, -12);
    ctx.lineTo(-8, -20);
    ctx.moveTo(6, -12);
    ctx.lineTo(8, -20);
    ctx.stroke();

    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.arc(-8, -20.5, 2.8, 0, TWO_PI);
    ctx.arc(8, -20.5, 2.8, 0, TWO_PI);
    ctx.fill();

    // Crackling arc between coils
    ctx.strokeStyle = '#74f2ff';
    ctx.lineWidth = 1.4;
    ctx.globalAlpha = 0.55 + spark * 0.45;
    ctx.beginPath();
    ctx.moveTo(-6, -20.5);
    ctx.lineTo(-2, -23 + spark * 2.5);
    ctx.lineTo(2, -18.5 - spark * 2);
    ctx.lineTo(6, -20.5);
    ctx.stroke();
    ctx.globalAlpha = 1;

    // Armored blocky silhouette
    traceRoundedRect(ctx, -11.5, -13, 23, 21.5, 5.5);
    ctx.fillStyle = bodyInk;
    ctx.fill();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2;
    ctx.stroke();

    // Glowing cyan visor bar
    const visorX = -7.5 + dir * 2;
    traceRoundedRect(ctx, visorX, -6.5, 15, 5.6, 2.8);
    ctx.fillStyle = '#74f2ff';
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    traceRoundedRect(ctx, visorX + 2.5, -5.2, 10, 2.2, 1.1);
    ctx.fill();
  } else if (charId === 'singularity') {
    // SINGULARITY: Engineer goggles + dark technician silhouette + tiny orbiting wrench/cog accent (#ff9f43)
    // Tiny orbiting cog behind/around shoulder
    const cogAngle = time * 2.8;
    const cogX = Math.cos(cogAngle) * 16.5;
    const cogY = -6 + Math.sin(cogAngle) * 6.5;

    ctx.save();
    ctx.translate(cogX, cogY);
    ctx.rotate(time * 4.5);
    ctx.fillStyle = accent;
    ctx.strokeStyle = '#120d1d';
    ctx.lineWidth = 1;
    for (let i = 0; i < 6; i++) {
      const a = (i * TWO_PI) / 6;
      ctx.fillRect(Math.cos(a) * 3.5 - 1.2, Math.sin(a) * 3.5 - 1.2, 2.4, 2.4);
    }
    ctx.beginPath();
    ctx.arc(0, 0, 3.6, 0, TWO_PI);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#120d1d';
    ctx.beginPath();
    ctx.arc(0, 0, 1.5, 0, TWO_PI);
    ctx.fill();
    ctx.restore();

    // Engineer rounded helmet/body
    traceRoundedRect(ctx, -10.5, -13.5, 21, 21.5, 8);
    ctx.fillStyle = bodyInk;
    ctx.fill();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1.8;
    ctx.stroke();

    // Goggle strap band
    ctx.fillStyle = '#5c3418';
    ctx.fillRect(-10.5, -7.2, 21, 4.2);

    // Big round brass/orange engineer goggles with bright lenses!
    const gx = dir * 2.2;
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.arc(-4.1 + gx, -4.6, 4.6, 0, TWO_PI);
    ctx.arc(4.1 + gx, -4.6, 4.6, 0, TWO_PI);
    ctx.fill();

    ctx.fillStyle = eyeColor;
    ctx.beginPath();
    ctx.arc(-4.1 + gx, -4.6, 3.0, 0, TWO_PI);
    ctx.arc(4.1 + gx, -4.6, 3.0, 0, TWO_PI);
    ctx.fill();

    // Goggle pupils
    ctx.fillStyle = '#120b1d';
    ctx.beginPath();
    ctx.arc(-4.1 + gx + dir * 0.9, -4.6, 1.2, 0, TWO_PI);
    ctx.arc(4.1 + gx + dir * 0.9, -4.6, 1.2, 0, TWO_PI);
    ctx.fill();

    // Toolbelt buckle
    ctx.fillStyle = accent;
    traceRoundedRect(ctx, -4, 3.5, 8, 3.2, 1.2);
    ctx.fill();
  } else if (charId === 'stareye') {
    // STAREYE: Sleek scoped visor eye + floating twin chevron wings (#00f5d4)
    const wingBob = Math.sin(time * 7) * 1.8;

    // Floating twin chevron wings flanking shoulders
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(side * 15, -4 + wingBob * side * 0.4);
      ctx.beginPath();
      ctx.moveTo(0, -7);
      ctx.lineTo(side * 6, 0);
      ctx.lineTo(0, 7);
      ctx.lineTo(side * 2.4, 0);
      ctx.closePath();
      ctx.fillStyle = accent;
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();
    }

    // Sleek aerodynamic head/torso
    ctx.beginPath();
    ctx.moveTo(0, -15.5);
    ctx.quadraticCurveTo(11, -13, 10.5, 4);
    ctx.quadraticCurveTo(0, 9.5, -10.5, 4);
    ctx.quadraticCurveTo(-11, -13, 0, -15.5);
    ctx.closePath();
    ctx.fillStyle = bodyInk;
    ctx.fill();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1.8;
    ctx.stroke();

    // Scoped visor slit + luminous targeting reticle eye
    const eyeX = dir * 2.5;
    traceRoundedRect(ctx, -7.5 + eyeX * 0.5, -7, 15, 6.2, 3);
    ctx.fillStyle = '#06262a';
    ctx.fill();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Focused bright scope iris
    ctx.beginPath();
    ctx.arc(eyeX + dir * 1.2, -3.9, 3.1, 0, TWO_PI);
    ctx.fillStyle = accent;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(eyeX + dir * 1.2, -3.9, 1.4, 0, TWO_PI);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
  } else {
    // FLARE: Pointed mage hood/hat silhouette + glowing lavender star crest (#c77dff)
    const tipSway = Math.sin(time * 5.8) * 2.2;

    // Cloak body
    ctx.beginPath();
    ctx.moveTo(-11.5, 8);
    ctx.bezierCurveTo(-11, -4, -9, -11, 0, -12);
    ctx.bezierCurveTo(9, -11, 11, -4, 11.5, 8);
    ctx.quadraticCurveTo(0, 10.5, -11.5, 8);
    ctx.closePath();
    ctx.fillStyle = bodyInk;
    ctx.fill();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1.7;
    ctx.stroke();

    // Pointed wizard hat + wide brim
    ctx.beginPath();
    ctx.moveTo(-14.5, -9.5);
    ctx.quadraticCurveTo(0, -13.5, 14.5, -9.5);
    ctx.lineTo(8, -13.5);
    ctx.quadraticCurveTo(3, -24, -dir * 7 + tipSway, -27);
    ctx.quadraticCurveTo(-5, -21, -8, -13.5);
    ctx.closePath();
    ctx.fillStyle = '#1b0f2e';
    ctx.fill();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1.8;
    ctx.stroke();

    // Glowing lavender 4-point star crest on wizard hat
    const starPulse = 1 + 0.14 * Math.sin(time * 7);
    ctx.fillStyle = accent;
    drawFourPointStar(ctx, dir * 1.5, -16.5, 4.6 * starPulse, 1.7 * starPulse);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    drawFourPointStar(ctx, dir * 1.5, -16.5, 2.2, 0.8);
    ctx.fill();

    // Expressive glowing golden eyes peering under hat brim
    drawPlayerEyes(ctx, dir, -3.2, eyeColor, 3.0);
  }
}

function renderPlayerShields(
  ctx: CanvasRenderingContext2D,
  player: PlayerState,
  run: RunState,
  time: number
): void {
  // 1. Subtle crisp energy shield rim when run.shield > 0
  if (run.shield > 0) {
    const ratio = clamp(run.shield / Math.max(1, run.maxShield), 0.25, 1);
    const pulse = 0.5 + 0.5 * Math.sin(time * 4.8);
    ctx.save();
    ctx.translate(player.x, player.y);

    ctx.beginPath();
    ctx.arc(0, 0, player.radius + 7.5, 0, TWO_PI);
    ctx.strokeStyle = '#74f2ff';
    ctx.globalAlpha = 0.22 + ratio * 0.24 + pulse * 0.1;
    ctx.lineWidth = 1.8 + ratio * 0.9;
    ctx.stroke();

    // Subtle specular arc along top
    ctx.rotate(time * 0.9);
    ctx.beginPath();
    ctx.arc(0, 0, player.radius + 7.5, -0.7, 0.7);
    ctx.strokeStyle = '#ffffff';
    ctx.globalAlpha = 0.35 + ratio * 0.25;
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.stroke();
    ctx.restore();
  }

  // 2. Bright purple hex barrier when player.aegisShieldHp > 0 (Volt Overdrive!)
  if (player.aegisShieldHp > 0) {
    const pulse = 1 + 0.06 * Math.sin(time * 11);
    const r = (player.radius + 14) * pulse;
    ctx.save();
    ctx.translate(player.x, player.y);

    // Translucent hex fill
    drawRegularPolygon(ctx, 0, 0, r, 6, time * 1.2);
    ctx.fillStyle = 'rgba(162, 155, 254, 0.18)';
    ctx.fill();
    ctx.strokeStyle = '#c77dff';
    ctx.lineWidth = 2.6;
    ctx.stroke();

    // Counter-rotating inner bright hex wireframe
    drawRegularPolygon(ctx, 0, 0, r * 0.82, 6, -time * 1.6);
    ctx.strokeStyle = '#e8d5ff';
    ctx.globalAlpha = 0.7;
    ctx.lineWidth = 1.5;
    ctx.setLineDash([6, 5]);
    ctx.stroke();
    ctx.setLineDash([]);

    // Glowing vertices on outer hex
    ctx.globalAlpha = 0.95;
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < 6; i++) {
      const a = time * 1.2 + (i * TWO_PI) / 6;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * r, Math.sin(a) * r, 2.3, 0, TWO_PI);
      ctx.fill();
    }
    ctx.restore();
  }
}

export function renderPlayer(
  ctx: CanvasRenderingContext2D,
  level: LevelState,
  player: PlayerState,
  run: RunState
): void {
  if (player.eaten) return;

  const char = getCharacter(run.characterId);
  const time = level.timeElapsed;

  // 1. Scarf / Energy Ribbon Trail
  if (player.scarfTrail.length >= 2) {
    const isBlade = run.characterId === 'blade';
    const ribbonColor = isBlade ? '#ff5e7e' : char.accentColor;

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (let i = 0; i < player.scarfTrail.length - 1; i++) {
      const a = player.scarfTrail[i];
      const b = player.scarfTrail[i + 1];
      const frac = 1 - i / (player.scarfTrail.length - 1);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.strokeStyle = ribbonColor;
      ctx.globalAlpha = frac * (isBlade ? 0.8 : 0.48);
      ctx.lineWidth = Math.max(1.5, frac * (isBlade ? 8.5 : 5.6));
      ctx.stroke();
    }
    ctx.restore();
  }

  // 2. Orbit Flow (星跃节奏) Landing Glow Ring when player.landedNewPlanetTimer > 0!
  if (player.landedNewPlanetTimer > 0) {
    const frac = clamp(player.landedNewPlanetTimer / 1.6, 0, 1);
    const pulse = 0.5 + 0.5 * Math.sin(time * 16);
    const flowR = player.radius + 11 + pulse * 4;

    ctx.save();
    ctx.translate(player.x, player.y);

    // Outer radiant Orbit Flow ring
    ctx.beginPath();
    ctx.arc(0, 0, flowR, 0, TWO_PI);
    ctx.strokeStyle = player.landedFirstHitReady ? '#ffd166' : char.accentColor;
    ctx.globalAlpha = 0.35 + frac * 0.55;
    ctx.lineWidth = player.landedFirstHitReady ? 3.0 : 2.2;
    ctx.setLineDash([9, 5]);
    ctx.lineDashOffset = -time * 36;
    ctx.stroke();
    ctx.setLineDash([]);

    // Orbiting charge star when first-hit Orbit Flow bonus is armed!
    if (player.landedFirstHitReady) {
      const sa = time * 8;
      ctx.globalAlpha = 0.95;
      ctx.fillStyle = '#fff3b0';
      drawFourPointStar(ctx, Math.cos(sa) * flowR, Math.sin(sa) * flowR, 6.2, 2.2);
      ctx.fill();
    }
    ctx.restore();
  }

  // 3. Cyclone Ring active spinning blades around player
  if (player.cycloneActive) {
    ctx.save();
    ctx.translate(player.x, player.y);
    ctx.rotate(time * 18);
    ctx.strokeStyle = '#00f5d4';
    ctx.lineWidth = 3.2;
    ctx.globalAlpha = 0.78;
    for (let i = 0; i < 3; i++) {
      const a = (i * TWO_PI) / 3;
      ctx.beginPath();
      ctx.arc(0, 0, 56, a, a + 1.25);
      ctx.stroke();
    }
    ctx.restore();
  }

  // 4. Orbital Railgun ground charge indicator
  if (player.railChargeTimer > 0) {
    const prog = clamp(player.railChargeTimer / 0.35, 0, 1);
    ctx.save();
    ctx.translate(player.x, player.y);
    ctx.beginPath();
    ctx.arc(0, 0, 26 - prog * 10, 0, TWO_PI);
    ctx.strokeStyle = '#5cf2ff';
    ctx.globalAlpha = 0.5 + prog * 0.5;
    ctx.lineWidth = 2.4;
    ctx.stroke();
    ctx.restore();
  }

  // 5. Player Silhouette Body
  const blinkAlpha =
    player.invulnTimer > 0 && Math.floor(time * 20) % 2 === 0 ? 0.42 : 1;

  ctx.save();
  ctx.translate(player.x, player.y);
  ctx.rotate(normalAngle(player.nx, player.ny));
  ctx.globalAlpha = blinkAlpha;

  ctx.translate(0, player.radius);
  ctx.scale(player.squashX, player.squashY);
  ctx.translate(0, -player.radius);

  drawCharacterSilhouette(ctx, run.characterId, char.accentColor, char.eyeColor, player, time);

  // Subtle frost chill sheen if chilled
  if (player.chillTimer > 0) {
    ctx.beginPath();
    ctx.arc(0, -2, player.radius + 2, 0, TWO_PI);
    ctx.fillStyle = 'rgba(116, 242, 255, 0.25)';
    ctx.fill();
  }

  ctx.restore();

  // 6. Energy Shield & Aegis Hex Barrier
  renderPlayerShields(ctx, player, run, time);
}

// ============================================================================
// 2. ALL ENEMY KINDS (14 Normal + 6 Elites + Status Overlays)
// ============================================================================

function drawEnemyStatusOverlays(
  ctx: CanvasRenderingContext2D,
  e: Enemy,
  time: number
): void {
  // Temporary shieldHp > 0 hex shell
  if (e.shieldHp > 0) {
    ctx.save();
    drawRegularPolygon(ctx, 0, 0, e.radius + 7, 6, time * 1.4);
    ctx.fillStyle = 'rgba(46, 213, 115, 0.14)';
    ctx.fill();
    ctx.strokeStyle = '#55efc4';
    ctx.lineWidth = 2.2;
    ctx.stroke();
    ctx.restore();
  }

  // Slow frost ring
  if (e.slowTimer > 0) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, e.radius + 4, 0, TWO_PI);
    ctx.strokeStyle = '#74f2ff';
    ctx.globalAlpha = 0.7;
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 4]);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  // Burn flame flickers
  if (e.burnTimer > 0) {
    ctx.save();
    for (let i = 0; i < 3; i++) {
      const a = time * 5.5 + i * 2.1;
      const fx = Math.cos(a) * (e.radius * 0.65);
      const fy = -e.radius * 0.3 + Math.sin(time * 14 + i) * 3.5;
      const h = 7 + Math.sin(time * 22 + i * 3) * 2.5;
      ctx.beginPath();
      ctx.moveTo(fx - 3, fy + 2);
      ctx.quadraticCurveTo(fx, fy - h, fx + 3, fy + 2);
      ctx.closePath();
      ctx.fillStyle = i % 2 === 0 ? '#ff6348' : '#ffd166';
      ctx.globalAlpha = 0.9;
      ctx.fill();
    }
    ctx.restore();
  }

  // Vulnerable purple target mark
  if (e.vulnTimer > 0) {
    const r = e.radius + 9;
    ctx.save();
    ctx.rotate(-time * 2.4);
    ctx.strokeStyle = '#c77dff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, TWO_PI);
    ctx.stroke();
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * (r - 4), Math.sin(a) * (r - 4));
      ctx.lineTo(Math.cos(a) * (r + 4), Math.sin(a) * (r + 4));
      ctx.stroke();
    }
    ctx.restore();
  }

  // Stunned orbiting dizzy stars
  if (e.stunTimer > 0) {
    for (let i = 0; i < 3; i++) {
      const a = time * 6.5 + (i * TWO_PI) / 3;
      const sx = Math.cos(a) * (e.radius * 0.85);
      const sy = -e.radius - 7 + Math.sin(a) * 3.5;
      ctx.fillStyle = '#ffd166';
      drawFourPointStar(ctx, sx, sy, 4.4, 1.7);
      ctx.fill();
    }
  }
}

function drawEliteAuraAndCrown(
  ctx: CanvasRenderingContext2D,
  e: Enemy,
  time: number
): void {
  const ringR = e.radius * 1.42;
  const pulse = 1 + 0.07 * Math.sin(time * 6 + e.id);

  // Rotating golden-magenta star-ring aura (1.4x scale)
  ctx.save();
  ctx.rotate(time * 1.6);
  ctx.beginPath();
  ctx.arc(0, 0, ringR * pulse, 0, TWO_PI);
  ctx.strokeStyle = '#ffd166';
  ctx.globalAlpha = 0.65;
  ctx.lineWidth = 2.4;
  ctx.setLineDash([10, 6]);
  ctx.stroke();
  ctx.setLineDash([]);

  // 4 star-points mounted on the elite aura ring
  ctx.fillStyle = '#ffeaa7';
  ctx.globalAlpha = 0.9;
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    drawFourPointStar(ctx, Math.cos(a) * ringR * pulse, Math.sin(a) * ringR * pulse, 5.2, 2.0);
    ctx.fill();
  }
  ctx.restore();
}

function drawEliteCrownBadge(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  time: number
): void {
  const bob = Math.sin(time * 5) * 1.8;
  ctx.save();
  ctx.translate(x, y + bob);
  ctx.beginPath();
  ctx.moveTo(-7.5, 4);
  ctx.lineTo(-9, -4);
  ctx.lineTo(-3.5, 0);
  ctx.lineTo(0, -6.5);
  ctx.lineTo(3.5, 0);
  ctx.lineTo(9, -4);
  ctx.lineTo(7.5, 4);
  ctx.closePath();
  ctx.fillStyle = '#ffd166';
  ctx.fill();
  ctx.strokeStyle = '#180f26';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.restore();
}

function renderEnemyBody(
  ctx: CanvasRenderingContext2D,
  e: Enemy,
  palette: BiomePalette,
  time: number
): void {
  const flash = e.hitFlash > 0;
  const chargeProg = clamp(e.chargeProgress, 0, 1);
  const dir = e.dir >= 0 ? 1 : -1;
  const ink = '#191026';

  switch (e.kind) {
    case 'crawler': {
      // Domed spiked beetle with scurrying legs
      const step = Math.sin(time * 14 + e.id) * 2.4;
      ctx.strokeStyle = flash ? '#ffffff' : ink;
      ctx.lineWidth = 2.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-10, 6);
      ctx.lineTo(-13 + step, 12);
      ctx.moveTo(-3, 7);
      ctx.lineTo(-4 - step, 12.5);
      ctx.moveTo(3, 7);
      ctx.lineTo(4 + step, 12.5);
      ctx.moveTo(10, 6);
      ctx.lineTo(13 - step, 12);
      ctx.stroke();

      // Back spines
      ctx.fillStyle = flash ? '#ffffff' : '#ff5e7e';
      for (const sx of [-7, 0, 7]) {
        ctx.beginPath();
        ctx.moveTo(sx - 3, -7);
        ctx.lineTo(sx, -14.5);
        ctx.lineTo(sx + 3, -7);
        ctx.closePath();
        ctx.fill();
      }

      // Armored beetle dome
      ctx.beginPath();
      ctx.arc(0, 6, 13.5, Math.PI, 0);
      ctx.closePath();
      ctx.fillStyle = flash ? '#ffffff' : ink;
      ctx.fill();
      ctx.strokeStyle = flash ? '#ffffff' : '#ff5e7e';
      ctx.lineWidth = 2;
      ctx.stroke();

      if (!flash) {
        ctx.fillStyle = '#ff5e7e';
        ctx.beginPath();
        ctx.arc(-4 + dir * 3, 0, 2.6, 0, TWO_PI);
        ctx.arc(4 + dir * 3, 0, 2.6, 0, TWO_PI);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(-3.5 + dir * 3.5, -0.5, 1, 0, TWO_PI);
        ctx.arc(4.5 + dir * 3.5, -0.5, 1, 0, TWO_PI);
        ctx.fill();
      }
      break;
    }

    case 'spitter': {
      // Wide fanged bulb-turret with pulsing plasma mouth orb
      const breathe = 1 + 0.08 * Math.sin(time * 7 + e.id) + chargeProg * 0.14;
      ctx.save();
      ctx.scale(breathe, 2 - breathe);

      ctx.beginPath();
      ctx.moveTo(-14, 11);
      ctx.bezierCurveTo(-17, -4, -10, -13, 0, -13);
      ctx.bezierCurveTo(10, -13, 17, -4, 14, 11);
      ctx.closePath();
      ctx.fillStyle = flash ? '#ffffff' : '#241236';
      ctx.fill();
      ctx.strokeStyle = flash ? '#ffffff' : '#ff5e7e';
      ctx.lineWidth = 2;
      ctx.stroke();

      if (!flash) {
        // Angry eyes
        ctx.fillStyle = '#ffd166';
        ctx.beginPath();
        ctx.arc(-5.5, -5.5, 2.4, 0, TWO_PI);
        ctx.arc(5.5, -5.5, 2.4, 0, TWO_PI);
        ctx.fill();

        // Glowing mouth orb
        const mouthR = 3.8 + chargeProg * 4.2;
        ctx.beginPath();
        ctx.arc(0, 3.8, mouthR + 2.2, 0, TWO_PI);
        ctx.fillStyle = 'rgba(255, 159, 67, 0.35)';
        ctx.fill();
        ctx.beginPath();
        ctx.arc(0, 3.8, mouthR, 0, TWO_PI);
        ctx.fillStyle = chargeProg > 0.5 ? '#ffd166' : '#ff9f43';
        ctx.fill();
        ctx.beginPath();
        ctx.arc(0, 3.8, mouthR * 0.45, 0, TWO_PI);
        ctx.fillStyle = '#ffffff';
        ctx.fill();
      }
      ctx.restore();
      break;
    }

    case 'laser_tower':
    case 'elite_frost_tower': {
      const isFrost = e.kind === 'elite_frost_tower';
      const accent = isFrost ? '#74f2ff' : chargeProg > 0.25 ? '#ff4757' : '#5cf2ff';
      const hScale = isFrost ? 1.32 : 1.0;

      ctx.save();
      ctx.scale(hScale, hScale);

      // Plinth
      ctx.beginPath();
      ctx.moveTo(-14, 12);
      ctx.lineTo(-10, 2);
      ctx.lineTo(10, 2);
      ctx.lineTo(14, 12);
      ctx.closePath();
      ctx.fillStyle = flash ? '#ffffff' : '#161124';
      ctx.fill();
      ctx.strokeStyle = flash ? '#ffffff' : isFrost ? '#a8f9ff' : palette.planetRim;
      ctx.lineWidth = 1.9;
      ctx.stroke();

      // Spire
      ctx.beginPath();
      ctx.moveTo(-8.5, 3);
      ctx.lineTo(-5.5, -14);
      ctx.lineTo(0, -17.5);
      ctx.lineTo(5.5, -14);
      ctx.lineTo(8.5, 3);
      ctx.closePath();
      ctx.fillStyle = flash ? '#ffffff' : isFrost ? '#12294a' : '#1d1530';
      ctx.fill();
      ctx.strokeStyle = flash ? '#ffffff' : accent;
      ctx.lineWidth = 1.8;
      ctx.stroke();

      // Side prism fins
      ctx.beginPath();
      ctx.moveTo(-8, 1);
      ctx.lineTo(-13.5, -5.5);
      ctx.lineTo(-7, -8);
      ctx.closePath();
      ctx.moveTo(8, 1);
      ctx.lineTo(13.5, -5.5);
      ctx.lineTo(7, -8);
      ctx.closePath();
      ctx.fillStyle = flash ? '#ffffff' : '#161124';
      ctx.fill();
      ctx.strokeStyle = flash ? '#ffffff' : accent;
      ctx.lineWidth = 1.4;
      ctx.stroke();

      if (!flash) {
        ctx.strokeStyle = accent;
        ctx.lineWidth = 2.4 + chargeProg * 1.4;
        ctx.beginPath();
        ctx.moveTo(0, 5);
        ctx.lineTo(0, -12);
        ctx.stroke();

        // Emitter diamond
        ctx.save();
        ctx.translate(0, -19);
        if (chargeProg > 0 || isFrost) {
          ctx.beginPath();
          ctx.arc(0, 0, Math.max(6, 18 * (1 - chargeProg * 0.65)), 0, TWO_PI);
          ctx.strokeStyle = accent;
          ctx.globalAlpha = 0.45 + chargeProg * 0.5;
          ctx.lineWidth = 2;
          ctx.setLineDash([5, 4]);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.globalAlpha = 1;
        }
        ctx.beginPath();
        ctx.moveTo(0, -7.5);
        ctx.lineTo(5.2, 0);
        ctx.lineTo(0, 6.2);
        ctx.lineTo(-5.2, 0);
        ctx.closePath();
        ctx.fillStyle = isFrost ? '#74f2ff' : '#ff4757';
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.4;
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
      break;
    }

    case 'sniper_bee': {
      // Free-hovering sleek sniper wasp drone
      const wingFlap = Math.sin(time * 36 + e.id) * 0.45;
      ctx.save();
      ctx.rotate(e.aimAngle);

      // Translucent buzzing wings
      ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
      ctx.save();
      ctx.rotate(-0.6 + wingFlap);
      ctx.beginPath();
      ctx.ellipse(-4, -9, 9, 4, -0.3, 0, TWO_PI);
      ctx.fill();
      ctx.restore();
      ctx.save();
      ctx.rotate(0.6 - wingFlap);
      ctx.beginPath();
      ctx.ellipse(-4, 9, 9, 4, 0.3, 0, TWO_PI);
      ctx.fill();
      ctx.restore();

      // Wasp body + yellow-black stripes
      ctx.beginPath();
      ctx.ellipse(0, 0, 14, 9.5, 0, 0, TWO_PI);
      ctx.fillStyle = flash ? '#ffffff' : '#1b1426';
      ctx.fill();
      ctx.strokeStyle = flash ? '#ffffff' : '#ffd166';
      ctx.lineWidth = 2;
      ctx.stroke();

      if (!flash) {
        ctx.strokeStyle = '#ffd166';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(-5, -8.5);
        ctx.lineTo(-5, 8.5);
        ctx.moveTo(-10, -6.5);
        ctx.lineTo(-10, 6.5);
        ctx.stroke();
      }

      // Long sniper needle barrel
      ctx.fillStyle = flash ? '#ffffff' : '#ff4757';
      ctx.beginPath();
      ctx.moveTo(12, -3);
      ctx.lineTo(24, 0);
      ctx.lineTo(12, 3);
      ctx.closePath();
      ctx.fill();

      // Glowing telescopic sniper lens
      if (!flash) {
        ctx.beginPath();
        ctx.arc(6.5, 0, 4.2, 0, TWO_PI);
        ctx.fillStyle = chargeProg > 0.3 ? '#ff4757' : '#ff6b81';
        ctx.fill();
        ctx.beginPath();
        ctx.arc(7.5, 0, 1.8, 0, TWO_PI);
        ctx.fillStyle = '#ffffff';
        ctx.fill();

        // Laser sight telegraph line while charging
        if (chargeProg > 0.15) {
          ctx.strokeStyle = '#ff4757';
          ctx.globalAlpha = 0.25 + chargeProg * 0.65;
          ctx.lineWidth = 1.2 + chargeProg * 1.2;
          ctx.setLineDash([6, 5]);
          ctx.beginPath();
          ctx.moveTo(24, 0);
          ctx.lineTo(140 + chargeProg * 180, 0);
          ctx.stroke();
          ctx.setLineDash([]);
        }
      }
      ctx.restore();
      break;
    }

    case 'ice_beetle':
    case 'elite_shield_captain': {
      const isCaptain = e.kind === 'elite_shield_captain';
      const sc = isCaptain ? 1.32 : 1.0;
      const shieldCol = isCaptain ? '#ffd166' : '#74f2ff';

      ctx.save();
      ctx.scale(sc, sc);

      // Armored carapace
      ctx.beginPath();
      ctx.moveTo(-14, 10);
      ctx.bezierCurveTo(-16, -4, -10, -11, 0, -11);
      ctx.bezierCurveTo(10, -11, 16, -4, 14, 10);
      ctx.closePath();
      ctx.fillStyle = flash ? '#ffffff' : isCaptain ? '#221536' : '#142d4c';
      ctx.fill();
      ctx.strokeStyle = flash ? '#ffffff' : shieldCol;
      ctx.lineWidth = 2.2;
      ctx.stroke();

      if (!flash) {
        // Icy / gilded crest eyes
        ctx.fillStyle = shieldCol;
        ctx.beginPath();
        ctx.arc(dir * 5, -2.5, 2.8, 0, TWO_PI);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(dir * 5.6, -3, 1.1, 0, TWO_PI);
        ctx.fill();
      }

      // BRIGHT FRONTAL ICE / ENERGY SHIELD ARC!
      const shieldArcCenter = dir >= 0 ? 0 : Math.PI;
      ctx.save();
      ctx.beginPath();
      ctx.arc(dir * 4, 0, 17, shieldArcCenter - 1.05, shieldArcCenter + 1.05);
      ctx.strokeStyle = shieldCol;
      ctx.lineWidth = isCaptain ? 6 : 4.8;
      ctx.lineCap = 'round';
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(dir * 4, 0, 17, shieldArcCenter - 0.9, shieldArcCenter + 0.9);
      ctx.strokeStyle = '#ffffff';
      ctx.globalAlpha = 0.85;
      ctx.lineWidth = 1.8;
      ctx.stroke();
      ctx.restore();

      ctx.restore();
      break;
    }

    case 'frost_cannon': {
      // Heavy cryo-mortar turret with crystalline ice barrel
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(-15, 11);
      ctx.lineTo(-11, -3);
      ctx.lineTo(11, -3);
      ctx.lineTo(15, 11);
      ctx.closePath();
      ctx.fillStyle = flash ? '#ffffff' : '#132a4a';
      ctx.fill();
      ctx.strokeStyle = flash ? '#ffffff' : '#74f2ff';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Crystalline barrel pointed upward
      ctx.save();
      ctx.rotate(dir * 0.25);
      traceRoundedRect(ctx, -6.5, -21, 13, 19, 3);
      ctx.fillStyle = flash ? '#ffffff' : '#1d4470';
      ctx.fill();
      ctx.strokeStyle = flash ? '#ffffff' : '#a8f9ff';
      ctx.lineWidth = 2;
      ctx.stroke();

      if (!flash) {
        // Glowing frost core inside muzzle
        ctx.beginPath();
        ctx.arc(0, -20, 4.5 + chargeProg * 3.5, 0, TWO_PI);
        ctx.fillStyle = '#74f2ff';
        ctx.fill();
        ctx.beginPath();
        ctx.arc(0, -20, 2.2, 0, TWO_PI);
        ctx.fillStyle = '#ffffff';
        ctx.fill();
      }
      ctx.restore();
      ctx.restore();
      break;
    }

    case 'bomber': {
      // Stout armored mortar-beetle with tilted barrel & glowing amber fuse spark
      const tiltDir = dir;
      ctx.save();
      ctx.translate(tiltDir * 2, -3);
      ctx.rotate(tiltDir * 0.42);
      traceRoundedRect(ctx, -6, -18, 12, 16, 2.5);
      ctx.fillStyle = flash ? '#ffffff' : '#251a36';
      ctx.fill();
      ctx.strokeStyle = flash ? '#ffffff' : '#ff9f43';
      ctx.lineWidth = 1.9;
      ctx.stroke();

      if (!flash) {
        const sparkR = 3.2 + chargeProg * 4.5;
        ctx.fillStyle = '#ffd166';
        drawFourPointStar(ctx, 0, -22, sparkR * 1.4, sparkR * 0.45);
        ctx.fill();
      }
      ctx.restore();

      ctx.beginPath();
      ctx.moveTo(-16, 10);
      ctx.bezierCurveTo(-17, -3, -10, -10, 0, -10);
      ctx.bezierCurveTo(10, -10, 17, -3, 16, 10);
      ctx.closePath();
      ctx.fillStyle = flash ? '#ffffff' : '#1a1226';
      ctx.fill();
      ctx.strokeStyle = flash ? '#ffffff' : '#ff9f43';
      ctx.lineWidth = 2;
      ctx.stroke();

      if (!flash) {
        ctx.fillStyle = '#ff9f43';
        ctx.beginPath();
        ctx.arc(-4.5 + tiltDir * 3, 0, 2.4, 0, TWO_PI);
        ctx.arc(4.5 + tiltDir * 3, 0, 2.4, 0, TWO_PI);
        ctx.fill();
      }
      break;
    }

    case 'gravity_jelly': {
      // Cosmic jellyfish with wavy tentacles + gravity pulse ring!
      const bob = Math.sin(time * 4.2 + e.id) * 2.5;
      const pulse = (time * 0.8 + e.id * 0.3) % 1;

      // Expanding gravity wave ring
      ctx.beginPath();
      ctx.arc(0, 0, e.radius + 8 + pulse * 26, 0, TWO_PI);
      ctx.strokeStyle = '#c77dff';
      ctx.globalAlpha = (1 - pulse) * 0.52;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.globalAlpha = 1;

      // Wavy trailing tentacles
      ctx.strokeStyle = flash ? '#ffffff' : '#ff9ff3';
      ctx.lineWidth = 2.2;
      ctx.lineCap = 'round';
      for (let i = -2; i <= 2; i++) {
        const tx = i * 4.5;
        const sway = Math.sin(time * 7 + i * 1.3 + e.id) * 4.5;
        ctx.beginPath();
        ctx.moveTo(tx, 3 + bob);
        ctx.quadraticCurveTo(tx + sway, 13 + bob, tx - sway * 0.5, 22 + bob);
        ctx.stroke();
      }

      // Jelly bell dome
      ctx.beginPath();
      ctx.arc(0, 3 + bob, 14.5, Math.PI, 0);
      ctx.quadraticCurveTo(0, 8 + bob, -14.5, 3 + bob);
      ctx.closePath();
      ctx.fillStyle = flash ? '#ffffff' : '#291242';
      ctx.fill();
      ctx.strokeStyle = flash ? '#ffffff' : '#c77dff';
      ctx.lineWidth = 2.2;
      ctx.stroke();

      if (!flash) {
        ctx.fillStyle = '#74f2ff';
        ctx.beginPath();
        ctx.arc(-4.5, -2.5 + bob, 2.5, 0, TWO_PI);
        ctx.arc(4.5, -2.5 + bob, 2.5, 0, TWO_PI);
        ctx.fill();
      }
      break;
    }

    case 'spark_bug': {
      // Volatile electric bug + URGENT RED FUSE COUNTDOWN RING!
      const isFusing = chargeProg > 0.02 || e.aiState === 'charge';
      const jitter = isFusing ? Math.sin(time * 55) * 2.2 : 0;

      if (isFusing && !flash) {
        const warnR = 26 + chargeProg * 14;
        ctx.beginPath();
        ctx.arc(0, 0, warnR, 0, TWO_PI);
        ctx.fillStyle = `rgba(255, 71, 87, ${0.12 + chargeProg * 0.25})`;
        ctx.fill();
        ctx.strokeStyle = '#ff4757';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(0, 0, warnR, -Math.PI / 2, -Math.PI / 2 + chargeProg * TWO_PI);
        ctx.stroke();
      }

      ctx.save();
      ctx.translate(jitter, 0);
      // Electric antennae
      ctx.strokeStyle = isFusing ? '#ff4757' : '#ffd166';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-4, -9);
      ctx.lineTo(-9, -17);
      ctx.moveTo(4, -9);
      ctx.lineTo(9, -17);
      ctx.stroke();

      // Round volatile body
      ctx.beginPath();
      ctx.arc(0, 0, 12, 0, TWO_PI);
      ctx.fillStyle = flash ? '#ffffff' : isFusing ? '#4a1020' : '#261433';
      ctx.fill();
      ctx.strokeStyle = flash ? '#ffffff' : isFusing ? '#ff4757' : '#ffd166';
      ctx.lineWidth = 2.4;
      ctx.stroke();

      if (!flash) {
        // Flashing danger core
        ctx.fillStyle = isFusing ? '#ff4757' : '#ffd166';
        drawFourPointStar(ctx, 0, 0, 6.5, 2.6);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(0, 0, 2.2, 0, TWO_PI);
        ctx.fill();
      }
      ctx.restore();
      break;
    }

    case 'turret': {
      // Bolted mechanical dual-barrel turret swiveling toward aimAngle
      ctx.beginPath();
      ctx.moveTo(-15, 11);
      ctx.lineTo(-10, 1);
      ctx.lineTo(10, 1);
      ctx.lineTo(15, 11);
      ctx.closePath();
      ctx.fillStyle = flash ? '#ffffff' : '#1b1726';
      ctx.fill();
      ctx.strokeStyle = flash ? '#ffffff' : '#ff9f43';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Swiveling turret head in world-relative angle
      const localAim = e.aimAngle - normalAngle(e.nx, e.ny);
      ctx.save();
      ctx.translate(0, -2);
      ctx.rotate(localAim);

      // Dual barrels
      ctx.fillStyle = flash ? '#ffffff' : '#2c253d';
      ctx.strokeStyle = flash ? '#ffffff' : '#ffd166';
      ctx.lineWidth = 1.6;
      ctx.fillRect(4, -6, 15, 4);
      ctx.strokeRect(4, -6, 15, 4);
      ctx.fillRect(4, 2, 15, 4);
      ctx.strokeRect(4, 2, 15, 4);

      // Turret housing
      ctx.beginPath();
      ctx.arc(0, 0, 10, 0, TWO_PI);
      ctx.fillStyle = flash ? '#ffffff' : '#191424';
      ctx.fill();
      ctx.strokeStyle = flash ? '#ffffff' : '#ff9f43';
      ctx.lineWidth = 2;
      ctx.stroke();

      if (!flash) {
        ctx.beginPath();
        ctx.arc(4, 0, 3.2, 0, TWO_PI);
        ctx.fillStyle = '#ff4757';
        ctx.fill();
      }
      ctx.restore();
      break;
    }

    case 'repair_bee': {
      // Hovering medic-drone bee with emerald '+' emblem & fluttering wings
      const wing = Math.sin(time * 32 + e.id) * 0.4;
      ctx.fillStyle = 'rgba(85, 239, 196, 0.35)';
      ctx.save();
      ctx.rotate(-0.45 + wing);
      ctx.beginPath();
      ctx.ellipse(-9, -7, 8, 4, -0.4, 0, TWO_PI);
      ctx.fill();
      ctx.restore();
      ctx.save();
      ctx.rotate(0.45 - wing);
      ctx.beginPath();
      ctx.ellipse(9, -7, 8, 4, 0.4, 0, TWO_PI);
      ctx.fill();
      ctx.restore();

      ctx.beginPath();
      ctx.arc(0, 0, 12.5, 0, TWO_PI);
      ctx.fillStyle = flash ? '#ffffff' : '#122e2a';
      ctx.fill();
      ctx.strokeStyle = flash ? '#ffffff' : '#2ed573';
      ctx.lineWidth = 2.2;
      ctx.stroke();

      if (!flash) {
        // Crisp emerald medic cross
        ctx.fillStyle = '#55efc4';
        ctx.fillRect(-2.2, -6.5, 4.4, 13);
        ctx.fillRect(-6.5, -2.2, 13, 4.4);
      }
      break;
    }

    case 'phase_worm': {
      // Segmented void-worm — semi-transparent ghost when phased!
      const isPhased = e.aiState === 'phased';
      ctx.save();
      if (isPhased) {
        ctx.globalAlpha = 0.32 + 0.14 * Math.sin(time * 18);
      }
      for (let i = 2; i >= 0; i--) {
        const segX = -dir * i * 8;
        const segY = Math.sin(time * 9 + i * 1.4 + e.id) * 2.6 + (i === 0 ? -1 : 2);
        const r = i === 0 ? 10.5 : 8.5 - i * 1.2;
        ctx.beginPath();
        ctx.arc(segX, segY, r, 0, TWO_PI);
        ctx.fillStyle = flash ? '#ffffff' : '#23103a';
        ctx.fill();
        ctx.strokeStyle = flash ? '#ffffff' : isPhased ? '#ffffff' : '#e056fd';
        ctx.lineWidth = 2;
        if (isPhased) ctx.setLineDash([4, 3]);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      if (!flash) {
        ctx.fillStyle = '#ff9ff3';
        ctx.beginPath();
        ctx.arc(dir * 3.5, -2.5, 2.5, 0, TWO_PI);
        ctx.fill();
      }
      ctx.restore();
      break;
    }

    case 'shadow_blink': {
      // Horned void assassin silhouette with glowing magenta eyes
      const flicker = e.aiState === 'dash' ? 0.55 : 1;
      ctx.save();
      ctx.globalAlpha = flicker;

      ctx.beginPath();
      ctx.moveTo(-12, 11);
      ctx.lineTo(-10, -8);
      ctx.lineTo(-14, -18);
      ctx.lineTo(-4, -11);
      ctx.lineTo(4, -11);
      ctx.lineTo(14, -18);
      ctx.lineTo(10, -8);
      ctx.lineTo(12, 11);
      ctx.lineTo(5, 7);
      ctx.lineTo(0, 11);
      ctx.lineTo(-5, 7);
      ctx.closePath();
      ctx.fillStyle = flash ? '#ffffff' : '#12061f';
      ctx.fill();
      ctx.strokeStyle = flash ? '#ffffff' : '#ff3ea5';
      ctx.lineWidth = 2;
      ctx.stroke();

      if (!flash) {
        ctx.fillStyle = '#ff3ea5';
        ctx.beginPath();
        ctx.moveTo(-7, -3);
        ctx.lineTo(-2, -1);
        ctx.lineTo(-6, 1);
        ctx.closePath();
        ctx.moveTo(7, -3);
        ctx.lineTo(2, -1);
        ctx.lineTo(6, 1);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
      break;
    }

    case 'elite_slime': {
      // Giant bouncy royal slime blob
      const squish = Math.sin(time * 6 + e.id) * 0.1;
      ctx.save();
      ctx.scale(1 + squish, 1 - squish);

      ctx.beginPath();
      ctx.moveTo(-22, 14);
      ctx.bezierCurveTo(-26, -8, -14, -22, 0, -22);
      ctx.bezierCurveTo(14, -22, 26, -8, 22, 14);
      ctx.quadraticCurveTo(0, 18, -22, 14);
      ctx.closePath();
      ctx.fillStyle = flash ? '#ffffff' : '#2b1047';
      ctx.fill();
      ctx.strokeStyle = flash ? '#ffffff' : '#2ed573';
      ctx.lineWidth = 3;
      ctx.stroke();

      if (!flash) {
        // Glossy slime highlight
        ctx.fillStyle = 'rgba(46, 213, 115, 0.35)';
        ctx.beginPath();
        ctx.ellipse(-8, -11, 5.5, 3, -0.5, 0, TWO_PI);
        ctx.fill();

        // Twin big eyes
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(-7, -2, 4.5, 0, TWO_PI);
        ctx.arc(7, -2, 4.5, 0, TWO_PI);
        ctx.fill();
        ctx.fillStyle = '#120b1d';
        ctx.beginPath();
        ctx.arc(-6.5 + dir * 1.4, -2, 2.2, 0, TWO_PI);
        ctx.arc(7.5 + dir * 1.4, -2, 2.2, 0, TWO_PI);
        ctx.fill();
      }
      ctx.restore();
      break;
    }

    case 'elite_roller_mech': {
      // Heavy spiked gear-juggernaut — spins with blazing sparks when rolling!
      const isRolling = e.aiState === 'rolling';
      const spin = isRolling ? time * 18 * dir : time * 2.2 * dir;

      ctx.save();
      ctx.rotate(spin);

      // Spiked gear rim
      const teeth = 10;
      ctx.beginPath();
      for (let i = 0; i < teeth * 2; i++) {
        const a = (i * Math.PI) / teeth;
        const r = i % 2 === 0 ? e.radius + 3.5 : e.radius - 2.5;
        const px = Math.cos(a) * r;
        const py = Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fillStyle = flash ? '#ffffff' : '#211624';
      ctx.fill();
      ctx.strokeStyle = flash ? '#ffffff' : isRolling ? '#ff4757' : '#ff9f43';
      ctx.lineWidth = 2.6;
      ctx.stroke();

      if (!flash) {
        ctx.beginPath();
        ctx.arc(0, 0, e.radius * 0.48, 0, TWO_PI);
        ctx.fillStyle = isRolling ? '#ff4757' : '#ffd166';
        ctx.fill();
        ctx.beginPath();
        ctx.arc(0, 0, e.radius * 0.22, 0, TWO_PI);
        ctx.fillStyle = '#ffffff';
        ctx.fill();
      }
      ctx.restore();
      break;
    }

    case 'elite_missile_carrier': {
      // Heavy hovering armored gunship with twin missile pods
      const hover = Math.sin(time * 4.5 + e.id) * 2.5;
      ctx.save();
      ctx.translate(0, hover);

      // Twin missile side pods
      ctx.fillStyle = flash ? '#ffffff' : '#281838';
      ctx.strokeStyle = flash ? '#ffffff' : '#ff6b81';
      ctx.lineWidth = 2;
      traceRoundedRect(ctx, -25, -10, 10, 20, 3);
      ctx.fill();
      ctx.stroke();
      traceRoundedRect(ctx, 15, -10, 10, 20, 3);
      ctx.fill();
      ctx.stroke();

      // Main armored hull
      drawRegularPolygon(ctx, 0, 0, 18, 6, Math.PI / 6);
      ctx.fillStyle = flash ? '#ffffff' : '#181026';
      ctx.fill();
      ctx.strokeStyle = flash ? '#ffffff' : '#ffd166';
      ctx.lineWidth = 2.4;
      ctx.stroke();

      if (!flash) {
        // Thruster exhaust flame
        const flameH = 6 + Math.sin(time * 28) * 2.5;
        ctx.fillStyle = '#ff9f43';
        ctx.beginPath();
        ctx.moveTo(-6, 15);
        ctx.lineTo(0, 15 + flameH);
        ctx.lineTo(6, 15);
        ctx.closePath();
        ctx.fill();

        // Crimson sensor visor
        traceRoundedRect(ctx, -9, -4, 18, 6, 3);
        ctx.fillStyle = '#ff4757';
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(-5, -2.5, 10, 2);
      }
      ctx.restore();
      break;
    }

    case 'elite_twin_oracle': {
      // Floating mystical geometric diamond eye with orbiting runes
      const hover = Math.sin(time * 4.5 + e.id) * 3;
      ctx.save();
      ctx.translate(0, hover);

      // Orbiting arcane square ring
      ctx.save();
      ctx.rotate(time * 2.2);
      drawRegularPolygon(ctx, 0, 0, 21, 4);
      ctx.strokeStyle = '#ff3ea5';
      ctx.lineWidth = 1.8;
      ctx.stroke();
      ctx.restore();

      // Core mystical diamond
      ctx.beginPath();
      ctx.moveTo(0, -19);
      ctx.lineTo(14, 0);
      ctx.lineTo(0, 19);
      ctx.lineTo(-14, 0);
      ctx.closePath();
      ctx.fillStyle = flash ? '#ffffff' : '#1a0a2e';
      ctx.fill();
      ctx.strokeStyle = flash ? '#ffffff' : '#ff9ff3';
      ctx.lineWidth = 2.4;
      ctx.stroke();

      if (!flash) {
        // All-seeing glowing magenta eye
        ctx.beginPath();
        ctx.ellipse(0, 0, 8.5, 5.2, 0, 0, TWO_PI);
        ctx.fillStyle = '#ffffff';
        ctx.fill();
        ctx.beginPath();
        ctx.arc(0, 0, 3.6, 0, TWO_PI);
        ctx.fillStyle = '#ff3ea5';
        ctx.fill();
        ctx.beginPath();
        ctx.arc(0, 0, 1.5, 0, TWO_PI);
        ctx.fillStyle = '#140821';
        ctx.fill();
      }
      ctx.restore();
      break;
    }

    default: {
      // Crystal loot cluster
      const glowPulse = 0.85 + 0.15 * Math.sin(time * 4.5 + e.id);
      ctx.beginPath();
      ctx.arc(0, -2, (e.radius + 6) * glowPulse, 0, TWO_PI);
      ctx.fillStyle = 'rgba(92, 242, 255, 0.18)';
      ctx.fill();

      const shards = [
        { ox: -7, oy: 10, ang: -0.42, w: 5.5, h: 16, col: '#22b8cf' },
        { ox: 7, oy: 10, ang: 0.4, w: 5.5, h: 17, col: '#3bc9db' },
        { ox: 0, oy: 10, ang: 0, w: 7.2, h: 24, col: '#5cf2ff' },
      ];
      for (const sh of shards) {
        ctx.save();
        ctx.translate(sh.ox, sh.oy);
        ctx.rotate(sh.ang);
        ctx.beginPath();
        ctx.moveTo(-sh.w, 0);
        ctx.lineTo(-sh.w * 0.72, -sh.h * 0.72);
        ctx.lineTo(0, -sh.h);
        ctx.lineTo(sh.w * 0.72, -sh.h * 0.72);
        ctx.lineTo(sh.w, 0);
        ctx.closePath();
        ctx.fillStyle = flash ? '#ffffff' : sh.col;
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.4;
        ctx.stroke();
        ctx.restore();
      }
      break;
    }
  }
}

export function renderEnemies(
  ctx: CanvasRenderingContext2D,
  level: LevelState,
  planetMap: Map<number, Planet>,
  palette: BiomePalette
): void {
  const time = level.timeElapsed;

  for (const e of level.enemies) {
    if (e.dead) continue;
    if (e.planetId >= 0) {
      const host = planetMap.get(e.planetId);
      if (host && !isPlanetSolid(host)) continue;
    }

    const isFreeHover = e.planetId < 0;
    const isElite = e.tier === 'elite';

    ctx.save();
    ctx.translate(e.x, e.y);
    if (!isFreeHover) {
      ctx.rotate(normalAngle(e.nx, e.ny));
    }

    if (isElite) {
      drawEliteAuraAndCrown(ctx, e, time);
    }

    renderEnemyBody(ctx, e, palette, time);
    drawEnemyStatusOverlays(ctx, e, time);

    ctx.restore();

    // Upright elite crown badge + top HP bar
    const upNx = isFreeHover ? 0 : e.nx;
    const upNy = isFreeHover ? -1 : e.ny;

    if (isElite) {
      const crownDist = e.radius + 17;
      drawEliteCrownBadge(ctx, e.x + upNx * crownDist, e.y + upNy * crownDist, time);
    }

    if (isElite || e.hp < e.maxHp || e.shieldHp > 0) {
      const barDist = e.radius + (isElite ? 30 : e.kind === 'laser_tower' ? 24 : 17);
      const barColor =
        isElite
          ? '#ffd166'
          : e.kind === 'crystal'
            ? '#5cf2ff'
            : e.kind === 'bomber'
              ? '#ff9f43'
              : '#ff5e7e';
      drawHpBar(
        ctx,
        e.x + upNx * barDist,
        e.y + upNy * barDist,
        e.hp / Math.max(1, e.maxHp),
        isElite ? 44 : 28,
        isElite ? 6 : 4.5,
        barColor,
        isElite ? '#ffd166' : undefined
      );
    }
  }
}

// ============================================================================
// 3. ALL 4 BOSS MONSTERS & REGULAR HUNGRY MONSTER
// ============================================================================

function renderCoreTether(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  color: string,
  time: number
): void {
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.strokeStyle = `${color}44`;
  ctx.lineWidth = 7;
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.2;
  ctx.setLineDash([8, 6]);
  ctx.lineDashOffset = time * 42;
  ctx.stroke();
  ctx.setLineDash([]);

  const t = (time * 0.9) % 1;
  ctx.beginPath();
  ctx.arc(x2 + (x1 - x2) * t, y2 + (y1 - y2) * t, 3.8, 0, TWO_PI);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.restore();
}

function renderBossCore(
  ctx: CanvasRenderingContext2D,
  c: MonsterCore,
  accent: string,
  time: number
): void {
  const flash = c.hitFlash > 0;
  const pulse = 1 + 0.1 * Math.sin(time * 7 + c.id);

  ctx.save();
  ctx.translate(c.x, c.y);

  ctx.save();
  ctx.rotate(time * 2.4 + c.id);
  ctx.beginPath();
  ctx.arc(0, 0, (c.radius + 5) * pulse, 0, TWO_PI);
  ctx.strokeStyle = flash ? '#ffffff' : accent;
  ctx.lineWidth = 2.2;
  ctx.setLineDash([7, 5]);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  ctx.save();
  ctx.rotate(-time * 1.5 + c.id);
  ctx.beginPath();
  const spikes = 8;
  for (let i = 0; i < spikes * 2; i++) {
    const a = (i * Math.PI) / spikes;
    const r = i % 2 === 0 ? c.radius + 2.5 : c.radius - 3;
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = flash ? '#ffffff' : '#261036';
  ctx.fill();
  ctx.strokeStyle = flash ? '#ffffff' : accent;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();

  ctx.beginPath();
  ctx.arc(0, 0, c.radius * 0.52 * pulse, 0, TWO_PI);
  ctx.fillStyle = flash ? '#ffffff' : accent;
  ctx.fill();

  ctx.beginPath();
  ctx.arc(0, 0, c.radius * 0.24, 0, TWO_PI);
  ctx.fillStyle = '#ffffff';
  ctx.fill();

  ctx.restore();

  drawHpBar(ctx, c.x, c.y - c.radius - 13, c.hp / Math.max(1, c.maxHp), 34, 5, accent);
}

function getBossThemeColor(m: Monster, palette: BiomePalette): string {
  switch (m.bossId) {
    case 'frost_whale':
      return '#74f2ff';
    case 'forge_tyrant':
      return '#ff9f43';
    case 'void_god':
      return '#ff3ea5';
    case 'glutton_prime':
      return '#ff6b81';
    default:
      return palette.monsterBelly;
  }
}

function drawBossHeadgear(
  ctx: CanvasRenderingContext2D,
  m: Monster,
  palette: BiomePalette,
  accent: string,
  time: number
): void {
  if (!m.isBoss) {
    // Classic cute stubby ear/horn tufts
    ctx.fillStyle = palette.monsterBody;
    ctx.beginPath();
    ctx.moveTo(-18, -14);
    ctx.lineTo(-24, -29);
    ctx.lineTo(-9, -22);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(18, -14);
    ctx.lineTo(24, -29);
    ctx.lineTo(9, -22);
    ctx.closePath();
    ctx.fill();
    return;
  }

  if (m.bossId === 'frost_whale') {
    // Icy Whale Crest & Crystalline Dorsal Ice Spikes
    ctx.fillStyle = '#153a61';
    ctx.strokeStyle = '#a8f9ff';
    ctx.lineWidth = 2.2;
    const spikes = [
      { bx: -20, by: -18, tx: -30, ty: -38, ex: -9, ey: -25 },
      { bx: -8, by: -28, tx: 0, ty: -48, ex: 8, ey: -28 },
      { bx: 20, by: -18, tx: 30, ty: -38, ex: 9, ey: -25 },
    ];
    for (const sp of spikes) {
      ctx.beginPath();
      ctx.moveTo(sp.bx, sp.by);
      ctx.lineTo(sp.tx, sp.ty);
      ctx.lineTo(sp.ex, sp.ey);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    // Side whale fluke fins
    ctx.beginPath();
    ctx.moveTo(-26, 4);
    ctx.quadraticCurveTo(-44, -6, -38, 12);
    ctx.quadraticCurveTo(-30, 14, -26, 12);
    ctx.closePath();
    ctx.moveTo(26, 4);
    ctx.quadraticCurveTo(44, -6, 38, 12);
    ctx.quadraticCurveTo(30, 14, 26, 12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (m.bossId === 'forge_tyrant') {
    // Molten Forge Horns + Interlocking Gear Halo
    ctx.save();
    ctx.translate(0, -10);
    ctx.rotate(time * (m.bossPhase === 2 ? 1.8 : 0.7));
    ctx.strokeStyle = '#ff9f43';
    ctx.globalAlpha = 0.55;
    ctx.lineWidth = 2.4;
    const teeth = 12;
    ctx.beginPath();
    for (let i = 0; i < teeth * 2; i++) {
      const a = (i * Math.PI) / teeth;
      const r = i % 2 === 0 ? 42 : 36;
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.stroke();
    ctx.restore();

    // Jagged molten forge horns
    ctx.fillStyle = '#2d1414';
    ctx.strokeStyle = m.bossPhase === 2 ? '#ffd166' : '#ff6348';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-18, -20);
    ctx.lineTo(-34, -30);
    ctx.lineTo(-28, -46);
    ctx.lineTo(-14, -30);
    ctx.closePath();
    ctx.moveTo(18, -20);
    ctx.lineTo(34, -30);
    ctx.lineTo(28, -46);
    ctx.lineTo(14, -30);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (m.bossId === 'void_god') {
    // Cosmic Void Halo + Orbiting Dimensional Shards
    ctx.save();
    ctx.translate(0, -14);
    ctx.rotate(-time * (m.bossPhase === 2 ? 2.2 : 1.0));
    ctx.beginPath();
    ctx.arc(0, 0, 42, 0, TWO_PI);
    ctx.strokeStyle = '#ff3ea5';
    ctx.lineWidth = 2.6;
    ctx.setLineDash([12, 8]);
    ctx.stroke();
    ctx.setLineDash([]);

    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      const sx = Math.cos(a) * 42;
      const sy = Math.sin(a) * 42;
      ctx.fillStyle = i % 2 === 0 ? '#ffffff' : '#c77dff';
      drawFourPointStar(ctx, sx, sy, 6.5, 2.2);
      ctx.fill();
    }
    ctx.restore();

    // Floating abyssal crown spire
    ctx.beginPath();
    ctx.moveTo(-12, -31);
    ctx.lineTo(0, -50);
    ctx.lineTo(12, -31);
    ctx.lineTo(0, -37);
    ctx.closePath();
    ctx.fillStyle = '#ff3ea5';
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.6;
    ctx.stroke();
  } else {
    // GLUTTON PRIME (Candy Crown + Curved Horns)
    ctx.fillStyle = palette.monsterBody;
    ctx.strokeStyle = m.vulnerable ? '#ffd166' : accent;
    ctx.lineWidth = 2.2;

    ctx.beginPath();
    ctx.moveTo(-20, -18);
    ctx.quadraticCurveTo(-36, -34, -27, -46);
    ctx.quadraticCurveTo(-20, -34, -12, -24);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(20, -18);
    ctx.quadraticCurveTo(36, -34, 27, -46);
    ctx.quadraticCurveTo(20, -34, 12, -24);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Candy Crown
    ctx.beginPath();
    ctx.moveTo(-13, -28);
    ctx.lineTo(-15, -42);
    ctx.lineTo(-6, -35);
    ctx.lineTo(0, -47);
    ctx.lineTo(6, -35);
    ctx.lineTo(15, -42);
    ctx.lineTo(13, -28);
    ctx.closePath();
    ctx.fillStyle = '#ffd166';
    ctx.fill();
    ctx.strokeStyle = palette.monsterBody;
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Candy crown jewels
    ctx.fillStyle = '#ff4d6d';
    ctx.beginPath();
    ctx.arc(0, -34, 2.6, 0, TWO_PI);
    ctx.fill();
    ctx.fillStyle = '#5cf2ff';
    ctx.beginPath();
    ctx.arc(-8, -33, 2, 0, TWO_PI);
    ctx.arc(8, -33, 2, 0, TWO_PI);
    ctx.fill();
  }
}

function renderFeedReactionFx(
  ctx: CanvasRenderingContext2D,
  m: Monster,
  time: number
): void {
  if (!m.fed || m.feedReaction === 'none') return;

  if (m.feedReaction === 'flame') {
    // Hilarious spicy fire breath billowing upward!
    ctx.save();
    for (let i = 0; i < 5; i++) {
      const phase = ((time * 3.4 + i * 0.22) % 1);
      const fx = Math.sin(time * 12 + i * 2) * (6 + phase * 14);
      const fy = 2 - phase * 48;
      const r = (1 - phase) * 10 + 3;
      ctx.beginPath();
      ctx.arc(fx, fy, r, 0, TWO_PI);
      ctx.fillStyle = phase < 0.35 ? '#fff3b0' : phase < 0.7 ? '#ff9f43' : '#ff4757';
      ctx.globalAlpha = (1 - phase) * 0.85;
      ctx.fill();
    }
    ctx.restore();
  } else if (m.feedReaction === 'burp') {
    // Satisfied shimmering mint bubbles drifting up!
    ctx.save();
    for (let i = 0; i < 6; i++) {
      const phase = ((time * 1.4 + i * 0.19) % 1);
      const bx = Math.sin(time * 4 + i * 2.3) * 14 + (i - 2.5) * 4;
      const by = -4 - phase * 52;
      const r = 3.2 + (i % 3) * 2.2;
      ctx.beginPath();
      ctx.arc(bx, by, r, 0, TWO_PI);
      ctx.fillStyle = 'rgba(116, 242, 255, 0.32)';
      ctx.fill();
      ctx.strokeStyle = '#a8f9ff';
      ctx.globalAlpha = 1 - phase;
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(bx - r * 0.3, by - r * 0.3, r * 0.25, 0, TWO_PI);
      ctx.fill();
    }
    ctx.restore();
  } else if (m.feedReaction === 'sparkle') {
    // Festive golden starbursts twinkling around the happy monster!
    ctx.save();
    for (let i = 0; i < 6; i++) {
      const a = time * 1.5 + (i * TWO_PI) / 6;
      const dist = 34 + Math.sin(time * 5 + i) * 6;
      const sx = Math.cos(a) * dist;
      const sy = -8 + Math.sin(a) * dist * 0.75;
      const pulse = 0.75 + 0.35 * Math.sin(time * 9 + i * 1.7);
      ctx.fillStyle = i % 2 === 0 ? '#ffd166' : '#ffffff';
      drawFourPointStar(ctx, sx, sy, 7 * pulse, 2.2 * pulse);
      ctx.fill();
    }
    ctx.restore();
  }
}

function renderMonsterBody(
  ctx: CanvasRenderingContext2D,
  m: Monster,
  player: PlayerState,
  seasonings: SeasoningKind[],
  palette: BiomePalette,
  time: number
): void {
  const rot = normalAngle(m.nx, m.ny);
  const scale = m.isBoss ? 1.4 : 1.0;
  const accent = getBossThemeColor(m, palette);

  const chompWave = m.chompAnim > 0 ? Math.sin(m.chompAnim * Math.PI * 2.5) * m.chompAnim : 0;
  const breath = Math.sin(time * (m.isBoss && m.bossPhase === 2 ? 6.2 : 3.4)) * 0.035;
  const sx = (1 + chompWave * 0.24 + breath) * scale;
  const sy = (1 - chompWave * 0.2 - breath) * scale;

  const dx = player.x - m.x;
  const dy = player.y - m.y;
  const cos = Math.cos(-rot);
  const sin = Math.sin(-rot);
  const localPx = dx * cos - dy * sin;
  const localPy = dx * sin + dy * cos;

  ctx.save();
  ctx.translate(m.x, m.y);
  ctx.rotate(rot);

  ctx.translate(0, 14 * scale);
  ctx.scale(sx, sy);
  ctx.translate(0, -14 * scale);

  // P2 RAGE AURA when Boss enters Phase 2!
  if (m.isBoss && m.bossPhase === 2 && !m.fed) {
    const ragePulse = 0.5 + 0.5 * Math.sin(time * 14);
    const rageR = 46 + ragePulse * 10;
    const rg = ctx.createRadialGradient(0, -6, 8, 0, -6, rageR);
    rg.addColorStop(0, 'rgba(255, 71, 87, 0.42)');
    rg.addColorStop(0.6, 'rgba(255, 159, 67, 0.18)');
    rg.addColorStop(1, 'rgba(255, 71, 87, 0)');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.arc(0, -6, rageR, 0, TWO_PI);
    ctx.fill();

    ctx.save();
    ctx.translate(0, -6);
    ctx.rotate(time * 3.2);
    ctx.beginPath();
    ctx.arc(0, 0, 38 + ragePulse * 4, 0, TWO_PI);
    ctx.strokeStyle = '#ff4757';
    ctx.globalAlpha = 0.65;
    ctx.lineWidth = 2.6;
    ctx.setLineDash([10, 6]);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  // Warm inviting golden halo when ready to be fed!
  if (m.vulnerable && !m.fed && m.mouthOpen > 0.2) {
    const glowR = 36 + m.mouthOpen * 18;
    const g = ctx.createRadialGradient(0, -4, 4, 0, -4, glowR);
    g.addColorStop(0, 'rgba(255, 209, 102, 0.42)');
    g.addColorStop(1, 'rgba(255, 77, 109, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, -4, glowR, 0, TWO_PI);
    ctx.fill();
  }

  // Boss attack telegraph ring
  const bossTelegraph = m.isBoss && !m.vulnerable && !m.fed ? clamp(m.bossTelegraph, 0, 1) : 0;
  if (bossTelegraph > 0) {
    const pulse = 0.5 + 0.5 * Math.sin(time * 24);
    ctx.beginPath();
    ctx.arc(0, -6, 32 + bossTelegraph * 20 + pulse * 4, 0, TWO_PI);
    ctx.strokeStyle = '#ff4757';
    ctx.globalAlpha = 0.4 + bossTelegraph * 0.55;
    ctx.lineWidth = 2.6 + bossTelegraph * 2;
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  // Distinct Boss headgear / horns / crown / fins / halo
  drawBossHeadgear(ctx, m, palette, accent, time);

  // Iconic bold dark silhouetted Monster body
  ctx.beginPath();
  ctx.moveTo(-28, 18);
  ctx.bezierCurveTo(-31, -8, -24, -30, 0, -31);
  ctx.bezierCurveTo(24, -30, 31, -8, 28, 18);
  ctx.quadraticCurveTo(0, 22, -28, 18);
  ctx.closePath();
  ctx.fillStyle = palette.monsterBody;
  ctx.fill();

  ctx.strokeStyle =
    m.isBoss && m.vulnerable
      ? '#ffd166'
      : m.isBoss && m.bossPhase === 2
        ? '#ff4757'
        : m.isBoss
          ? accent
          : palette.planetRim;
  ctx.globalAlpha = m.isBoss && (m.vulnerable || m.bossPhase === 2) ? 0.92 : 0.55;
  ctx.lineWidth = m.isBoss ? 2.6 : 2.2;
  ctx.stroke();
  ctx.globalAlpha = 1;

  // Dynamic jagged-teeth mouth
  const open = clamp(m.mouthOpen, 0, 1);
  const mouthW = 16 + open * 8.5;
  const mouthH = 3.5 + open * 16;
  const mouthY = 4;

  ctx.save();
  ctx.beginPath();
  ctx.ellipse(0, mouthY, mouthW, mouthH, 0, 0, TWO_PI);
  ctx.closePath();

  if (m.fed) {
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 2.8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, 1, 12, 0.2, Math.PI - 0.2);
    ctx.stroke();

    ctx.fillStyle = 'rgba(255, 107, 129, 0.48)';
    ctx.beginPath();
    ctx.ellipse(-16, -2, 4.5, 2.8, 0, 0, TWO_PI);
    ctx.ellipse(16, -2, 4.5, 2.8, 0, 0, TWO_PI);
    ctx.fill();
  } else {
    const bellyGrad = ctx.createRadialGradient(0, mouthY + 2, 2, 0, mouthY, mouthW + 4);
    bellyGrad.addColorStop(0, palette.monsterBelly);
    bellyGrad.addColorStop(0.72, '#9b1d3a');
    bellyGrad.addColorStop(1, '#3d0919');
    ctx.fillStyle = bellyGrad;
    ctx.fill();

    ctx.clip();

    if (open > 0.22) {
      ctx.fillStyle = '#ff8fa3';
      ctx.beginPath();
      ctx.ellipse(0, mouthY + mouthH * 0.72, mouthW * 0.55, mouthH * 0.42, 0, 0, TWO_PI);
      ctx.fill();
    }

    const toothCount = 5;
    const toothSpan = (mouthW * 1.75) / toothCount;
    const toothH = 4 + open * 4.5;
    ctx.fillStyle = '#fff9f0';

    ctx.beginPath();
    for (let i = 0; i < toothCount; i++) {
      const tx = -mouthW * 0.875 + i * toothSpan;
      ctx.moveTo(tx, mouthY - mouthH - 1);
      ctx.lineTo(tx + toothSpan * 0.5, mouthY - mouthH + toothH);
      ctx.lineTo(tx + toothSpan, mouthY - mouthH - 1);
    }
    ctx.fill();

    ctx.beginPath();
    for (let i = 0; i < toothCount; i++) {
      const tx = -mouthW * 0.875 + i * toothSpan;
      ctx.moveTo(tx, mouthY + mouthH + 1);
      ctx.lineTo(tx + toothSpan * 0.5, mouthY + mouthH - toothH * 0.85);
      ctx.lineTo(tx + toothSpan, mouthY + mouthH + 1);
    }
    ctx.fill();
  }
  ctx.restore();

  // Expressive white eyes tracking (player.x, player.y)
  const eyePositions = [
    { x: -10.5, y: -15.5, r: 7.4 },
    { x: 10.5, y: -15.5, r: 7.4 },
  ];

  for (const eye of eyePositions) {
    if (m.fed) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(eye.x, eye.y + 2, 5.5, Math.PI + 0.3, -0.3);
      ctx.stroke();
      continue;
    }

    ctx.beginPath();
    ctx.arc(eye.x, eye.y, eye.r, 0, TWO_PI);
    ctx.fillStyle = m.isBoss && m.bossPhase === 2 ? '#ffe5ec' : '#ffffff';
    ctx.fill();

    const ex = localPx - eye.x;
    const ey = localPy - eye.y;
    const ed = Math.hypot(ex, ey) || 1;
    const maxOffset = eye.r * 0.42;
    const px = eye.x + (ex / ed) * maxOffset;
    const py = eye.y + (ey / ed) * maxOffset;

    ctx.beginPath();
    ctx.arc(px, py, 3.4, 0, TWO_PI);
    ctx.fillStyle = m.isBoss && (bossTelegraph > 0.4 || m.bossPhase === 2) ? '#ff4757' : '#120b1d';
    ctx.fill();

    ctx.beginPath();
    ctx.arc(px - 1.1, py - 1.1, 1.2, 0, TWO_PI);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
  }

  // Fierce brows for shielded/enraged Boss
  if (m.isBoss && !m.vulnerable && !m.fed) {
    ctx.strokeStyle = m.bossPhase === 2 ? '#ff4757' : palette.monsterBody;
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-18, -22);
    ctx.lineTo(-5, -18);
    ctx.moveTo(18, -22);
    ctx.lineTo(5, -18);
    ctx.stroke();
  }

  // Fun Feed Reaction FX!
  renderFeedReactionFx(ctx, m, time);

  ctx.restore();

  // Cute playful Seasoning Craving Speech Bubble when player approaches with seasonings!
  if (!m.fed && m.vulnerable && seasonings.length > 0) {
    const dist = Math.hypot(player.x - m.x, player.y - m.y);
    if (dist <= 340) {
      const alchemy = evaluateFeedingAlchemy(seasonings, 1);
      const hasRecipe = alchemy.recipes.length > 0;
      const seasoningIcons = seasonings.map((s) => SEASONINGS[s].icon).join('');
      const text = hasRecipe
        ? `好香! ${alchemy.recipes.map((r) => r.icon).join('')}`
        : `再来份调味! ${seasoningIcons}`;

      const bob = Math.sin(time * 5.6) * 4;
      const offset = (m.isBoss ? m.radius + 94 : m.radius + 48) + bob;
      const bx = m.x + m.nx * offset;
      const by = m.y + m.ny * offset;
      const pulse = hasRecipe ? 1 + 0.045 * Math.sin(time * 7.5) : 1;

      ctx.save();
      ctx.translate(bx, by);
      ctx.scale(pulse, pulse);

      ctx.font = '900 12.5px "Inter", "PingFang SC", system-ui, sans-serif';
      const tw = ctx.measureText(text).width;
      const bw = tw + 22;
      const bh = 26;

      // Soft warm golden glow behind speech bubble when a recipe is ready
      if (hasRecipe) {
        ctx.save();
        ctx.shadowColor = 'rgba(255, 209, 102, 0.72)';
        ctx.shadowBlur = 14;
        traceRoundedRect(ctx, -bw * 0.5, -bh * 0.5, bw, bh, 13);
        ctx.fillStyle = 'rgba(28, 16, 44, 0.94)';
        ctx.fill();
        ctx.restore();
      } else {
        traceRoundedRect(ctx, -bw * 0.5, -bh * 0.5, bw, bh, 13);
        ctx.fillStyle = 'rgba(20, 12, 34, 0.9)';
        ctx.fill();
      }

      // Cute speech bubble pointer tail pointing back toward Monster
      const toMonster = Math.atan2(m.y - by, m.x - bx);
      const tailDist = bh * 0.5 - 1;
      const tx = Math.cos(toMonster) * tailDist;
      const ty = Math.sin(toMonster) * tailDist;
      const perpX = -Math.sin(toMonster);
      const perpY = Math.cos(toMonster);

      ctx.beginPath();
      ctx.moveTo(tx + perpX * 5.5, ty + perpY * 5.5);
      ctx.lineTo(tx + Math.cos(toMonster) * 9, ty + Math.sin(toMonster) * 9);
      ctx.lineTo(tx - perpX * 5.5, ty - perpY * 5.5);
      ctx.closePath();
      ctx.fillStyle = hasRecipe ? 'rgba(28, 16, 44, 0.94)' : 'rgba(20, 12, 34, 0.9)';
      ctx.fill();
      ctx.strokeStyle = hasRecipe ? '#ffd166' : 'rgba(255, 234, 167, 0.8)';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Bubble border (drawn after tail so top seam stays seamless)
      traceRoundedRect(ctx, -bw * 0.5, -bh * 0.5, bw, bh, 13);
      ctx.fillStyle = hasRecipe ? 'rgba(28, 16, 44, 0.94)' : 'rgba(20, 12, 34, 0.9)';
      ctx.fill();
      ctx.strokeStyle = hasRecipe ? '#ffd166' : 'rgba(255, 234, 167, 0.8)';
      ctx.lineWidth = hasRecipe ? 2.4 : 1.8;
      ctx.stroke();

      // Craving text
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = hasRecipe ? '#ffd166' : '#fff6d6';
      ctx.fillText(text, 0, 0.5);

      ctx.restore();
    }
  }
}

export function renderMonsterAndBoss(
  ctx: CanvasRenderingContext2D,
  level: LevelState,
  player: PlayerState,
  planetMap: Map<number, Planet>,
  palette: BiomePalette
): void {
  const m = level.monster;
  const host = planetMap.get(m.planetId);
  const time = level.timeElapsed;
  const accent = getBossThemeColor(m, palette);

  // Boss barrier & orbiting core tether beams
  if (m.isBoss && host && !m.fed && !m.vulnerable) {
    const shieldR = host.radius + 32;
    const pulse = 0.5 + 0.5 * Math.sin(time * 5);

    ctx.save();
    ctx.translate(host.x, host.y);
    ctx.beginPath();
    ctx.arc(0, 0, shieldR, 0, TWO_PI);
    ctx.fillStyle = `${accent}14`;
    ctx.fill();

    ctx.rotate(time * 0.45);
    ctx.beginPath();
    ctx.arc(0, 0, shieldR, 0, TWO_PI);
    ctx.strokeStyle = accent;
    ctx.globalAlpha = 0.55 + pulse * 0.25;
    ctx.lineWidth = 3.2;
    ctx.setLineDash([18, 10]);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    for (const c of m.cores) {
      if (c.dead) continue;
      renderCoreTether(ctx, host.x, host.y, c.x, c.y, accent, time);
    }
  }

  // Monster body
  renderMonsterBody(ctx, m, player, level.seasonings, palette, time);

  // Orbiting Boss Cores
  if (m.isBoss && !m.fed) {
    for (const c of m.cores) {
      if (c.dead) continue;
      renderBossCore(ctx, c, accent, time);
    }
  }

  // Pulsing golden "FEED ME! 跳进嘴里处决!" badge once Boss is vulnerable!
  if (m.isBoss && m.vulnerable && !m.fed) {
    const bob = Math.sin(time * 6.5) * 5;
    const callX = m.x + m.nx * (m.radius + 52 + bob);
    const callY = m.y + m.ny * (m.radius + 52 + bob);
    const pulse = 1 + 0.06 * Math.sin(time * 8);

    ctx.save();
    ctx.translate(callX, callY);
    ctx.scale(pulse, pulse);

    const text = 'FEED ME! 跳进嘴里处决!';
    ctx.font = '900 14px "Inter", "PingFang SC", system-ui, sans-serif';
    const tw = ctx.measureText(text).width;
    const bw = tw + 24;
    const bh = 30;

    traceRoundedRect(ctx, -bw * 0.5, -bh * 0.5, bw, bh, 15);
    ctx.fillStyle = 'rgba(20, 12, 30, 0.92)';
    ctx.fill();
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 2.6;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffd166';
    ctx.fillText(text, 0, 1);

    // Golden chevron pointing toward monster mouth
    const toMonsterAngle = Math.atan2(m.y - callY, m.x - callX);
    ctx.rotate(toMonsterAngle);
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.moveTo(bh * 0.5 + 11, 0);
    ctx.lineTo(bh * 0.5 + 3, -5);
    ctx.lineTo(bh * 0.5 + 3, 5);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }
}
