import { getCharacter } from '../data/characters';
import { RARITY_META, getWeaponDef } from '../data/weapons';
import { clamp, isPlanetSolid } from '../math';
import { STYLE_BURST_RADIUS, getStyleRank } from '../styleRank';
import type {
  BiomePalette,
  CharacterId,
  CoopPartnerView,
  Enemy,
  LevelState,
  Monster,
  MonsterCore,
  Planet,
  PlayerState,
  Projectile,
  RunState,
  StyleRank,
  WeaponId,
  WeaponRarity,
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

  if (charId === 'zephyr') {
    // ZEPHYR (流风 · 星风游侠): Streamlined hood/cowl + twin windswept scarves + curved cyan-gold visor + chest wind-chevron
    const wave = Math.sin(time * 10 + player.runCycle * 0.7);
    const wave2 = Math.cos(time * 8.5 + player.runCycle * 0.5);

    // 1. Windswept twin scarf ribbons trailing behind
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    // Upper luminous cyan wind ribbon
    ctx.beginPath();
    ctx.moveTo(-dir * 4, -2.5);
    ctx.quadraticCurveTo(-dir * 13, -7 + wave * 2.2, -dir * 22, -3.5 + wave * 3.0);
    ctx.quadraticCurveTo(-dir * 14, -1.5 + wave * 1.8, -dir * 5, 1.5);
    ctx.closePath();
    ctx.fillStyle = accent;
    ctx.fill();
    // Lower starlight-gold wind ribbon
    ctx.beginPath();
    ctx.moveTo(-dir * 3.5, 1.5);
    ctx.quadraticCurveTo(-dir * 11, 2.5 + wave2 * 1.8, -dir * 18.5, 6.2 + wave2 * 2.5);
    ctx.quadraticCurveTo(-dir * 11, 6.8 + wave2 * 1.3, -dir * 4, 4.5);
    ctx.closePath();
    ctx.fillStyle = '#ffd166';
    ctx.fill();
    ctx.restore();

    // 2. Streamlined Ranger hood/cowl & tapered cloak silhouette
    ctx.beginPath();
    ctx.moveTo(dir * 2.5, -15.5);
    ctx.quadraticCurveTo(-dir * 5.5, -16.8, -dir * 13.5, -12.5); // swept-back hood peak
    ctx.quadraticCurveTo(-dir * 10.5, -7.5, -dir * 10.5, 4.5);
    ctx.quadraticCurveTo(0, 10, dir * 10.5, 4.5);
    ctx.quadraticCurveTo(dir * 11.2, -9.5, dir * 2.5, -15.5);
    ctx.closePath();
    ctx.fillStyle = bodyInk;
    ctx.fill();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1.7;
    ctx.stroke();

    // Sleek scarf collar band hugging the shoulders
    ctx.beginPath();
    ctx.moveTo(-9.5, 0.2);
    ctx.quadraticCurveTo(0, 3.6, 9.5, 0.2);
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2.4;
    ctx.stroke();

    // 3. Luminous cyan-gold curved visor slit
    ctx.save();
    ctx.lineCap = 'round';
    const vx = dir * 2.4;
    const vy = -4.2;
    // Outer cyan visor glow
    ctx.strokeStyle = accent;
    ctx.globalAlpha = 0.65;
    ctx.lineWidth = 3.8;
    ctx.beginPath();
    ctx.moveTo(vx - 5.2, vy + 0.4);
    ctx.quadraticCurveTo(vx + dir * 1.2, vy - 2.4, vx + 5.6, vy + 0.2);
    ctx.stroke();
    // Crisp luminous gold-white visor core
    ctx.globalAlpha = 1;
    ctx.strokeStyle = eyeColor;
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(vx - 4.6, vy + 0.3);
    ctx.quadraticCurveTo(vx + dir * 1.2, vy - 2.1, vx + 5.0, vy + 0.1);
    ctx.stroke();
    // Forward visor glint dot
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.arc(vx + dir * 2.8, vy - 0.6, 1.35, 0, TWO_PI);
    ctx.fill();
    ctx.restore();

    // 4. Crisp gold wind-chevron emblem on the chest
    ctx.save();
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 1.7;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const cx = dir * 1.5;
    const cy = 4.5;
    ctx.beginPath();
    ctx.moveTo(cx - 3.6, cy - 1.4);
    ctx.lineTo(cx, cy + 1.8);
    ctx.lineTo(cx + 3.6, cy - 1.4);
    ctx.stroke();
    ctx.fillStyle = '#fff8d6';
    ctx.beginPath();
    ctx.arc(cx, cy - 1.1, 1.1, 0, TWO_PI);
    ctx.fill();
    ctx.restore();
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

// ============================================================================
// 1.5 HELD WEAPON ARTWORK (All 24 Iconic Cartoon Vector Silhouettes)
// ============================================================================

const heldWeaponAimCache = new WeakMap<PlayerState, { angle: number; time: number }>();

function wrapAngleRad(a: number): number {
  let r = a % TWO_PI;
  if (r > Math.PI) r -= TWO_PI;
  if (r < -Math.PI) r += TWO_PI;
  return r;
}

function getWeaponMuzzleX(weaponId: WeaponId): number {
  switch (weaponId) {
    case 'pulse_blaster':
      return 19;
    case 'twin_pulse_rifle':
      return 24;
    case 'recoil_crossbow':
      return 22;
    case 'stardust_gatling':
      return 26;
    case 'gravity_starbow':
      return 22;
    case 'starburst_scatter':
      return 20;
    case 'firework_cannon':
      return 22;
    case 'core_flamethrower':
      return 23;
    case 'pulse_rocket':
      return 26;
    case 'arc_zapper':
      return 21;
    case 'prism_cannon':
      return 23;
    case 'plasma_beam':
      return 28;
    case 'orbital_railgun':
      return 33;
    case 'orbit_rivet':
      return 21;
    case 'stardust_staff':
      return 24;
    case 'satellite_gun':
      return 21;
    case 'magnet_chain':
      return 21;
    case 'micro_blackhole':
      return 19;
    default:
      return 20;
  }
}

function drawHeldWeaponRarityAura(
  ctx: CanvasRenderingContext2D,
  rarity: WeaponRarity,
  rarityColor: string,
  muzzleX: number,
  time: number
): void {
  if (rarity !== 'rare' && rarity !== 'epic' && rarity !== 'legendary') return;

  const isLeg = rarity === 'legendary';
  const isEpic = rarity === 'epic';
  const pulse = 0.5 + 0.5 * Math.sin(time * (isLeg ? 7.2 : 5.4));
  const cx = muzzleX * 0.45;
  const rx = Math.max(12, muzzleX * 0.58);
  const ry = isLeg ? 9.5 : 8;

  ctx.save();
  // Soft rarity rim sheen behind weapon silhouette
  ctx.beginPath();
  ctx.ellipse(cx, 0, rx, ry, 0, 0, TWO_PI);
  ctx.fillStyle = rarityColor;
  ctx.globalAlpha = (isLeg ? 0.24 : isEpic ? 0.18 : 0.13) + pulse * 0.08;
  ctx.fill();

  // Crisp sweeping rarity glint star for Rare / Epic / Legendary
  const glintPhase = (time * (isLeg ? 2.4 : 1.7)) % 1;
  const gx = -2 + glintPhase * (muzzleX + 2);
  const gy = Math.sin(glintPhase * TWO_PI) * (isLeg ? 5.2 : 3.8);
  const glintAlpha = Math.sin(glintPhase * Math.PI);
  if (glintAlpha > 0.15) {
    ctx.globalAlpha = glintAlpha * (isLeg ? 0.95 : isEpic ? 0.8 : 0.62);
    ctx.fillStyle = isLeg ? '#fff7d6' : '#ffffff';
    const r = (isLeg ? 4.4 : isEpic ? 3.5 : 2.7) * (0.75 + pulse * 0.3);
    drawFourPointStar(ctx, gx, gy, r, r * 0.34);
    ctx.fill();
  }
  ctx.restore();
}

function drawHeldWeaponArt(
  ctx: CanvasRenderingContext2D,
  weaponId: WeaponId,
  color: string,
  rarity: WeaponRarity,
  rarityColor: string,
  player: PlayerState,
  time: number,
  recoilRaw: number
): void {
  const ink = '#140c24';
  const bodyDark = '#22203b';
  const metalMid = '#3d4568';
  const highlight = '#ffffff';
  const rimAccent =
    rarity === 'legendary' || rarity === 'epic' ? rarityColor : color;

  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  switch (weaponId) {
    // ===== A. MELEE / PARRY (5) =====
    case 'phase_blade': {
      // Pommel + grip
      traceRoundedRect(ctx, -5.5, -2.2, 8.5, 4.4, 1.8);
      ctx.fillStyle = bodyDark;
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2;
      ctx.stroke();

      // Glowing cyan energy blade
      ctx.beginPath();
      ctx.moveTo(4, -3.6);
      ctx.lineTo(22.5, -3.2);
      ctx.lineTo(27.5, -0.4);
      ctx.lineTo(21, 3.0);
      ctx.lineTo(4, 3.4);
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2;
      ctx.stroke();

      // Crisp inner plasma spine
      ctx.strokeStyle = highlight;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(6.5, -0.4);
      ctx.lineTo(24.5, -0.4);
      ctx.stroke();

      // Angled diamond handguard
      ctx.beginPath();
      ctx.moveTo(2.5, -6.5);
      ctx.lineTo(6.2, -3.5);
      ctx.lineTo(6.2, 3.5);
      ctx.lineTo(2.5, 6.5);
      ctx.lineTo(0.8, 2.5);
      ctx.lineTo(0.8, -2.5);
      ctx.closePath();
      ctx.fillStyle = metalMid;
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = rimAccent;
      ctx.beginPath();
      ctx.arc(3.5, 0, 1.5, 0, TWO_PI);
      ctx.fill();
      break;
    }

    case 'quake_hammer': {
      // Sturdy industrial haft
      traceRoundedRect(ctx, -7, -2.1, 23, 4.2, 1.6);
      ctx.fillStyle = metalMid;
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2;
      ctx.stroke();

      // Chunky chamfered industrial warhammer head
      ctx.beginPath();
      ctx.moveTo(14.5, -10.5);
      ctx.lineTo(23.5, -10.5);
      ctx.lineTo(26.5, -7.2);
      ctx.lineTo(26.5, 7.2);
      ctx.lineTo(23.5, 10.5);
      ctx.lineTo(14.5, 10.5);
      ctx.lineTo(12.2, 7.2);
      ctx.lineTo(12.2, -7.2);
      ctx.closePath();
      ctx.fillStyle = bodyDark;
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2.1;
      ctx.stroke();

      // Reinforced hazard trim bands
      ctx.fillStyle = '#ffd166';
      ctx.fillRect(14.5, -9.2, 9, 2.2);
      ctx.fillRect(14.5, 7.0, 9, 2.2);

      // Glowing seismic core window
      const pulse = 0.75 + 0.25 * Math.sin(time * 8);
      traceRoundedRect(ctx, 15.6, -4.6, 7.6, 9.2, 2.4);
      ctx.fillStyle = color;
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.4;
      ctx.stroke();

      ctx.fillStyle = highlight;
      ctx.globalAlpha = pulse;
      ctx.beginPath();
      ctx.arc(19.4, 0, 2.2, 0, TWO_PI);
      ctx.fill();
      ctx.globalAlpha = 1;
      break;
    }

    case 'cyclone_ring': {
      // Floating spinning neon chakram ring held/orbiting hand
      const spin = time * (player.cycloneActive ? 17 : 5.2) + recoilRaw * 2.4;
      const hoverX = 11.5 + Math.sin(time * 5.5) * 1.1;
      ctx.save();
      ctx.translate(hoverX, 0);
      ctx.rotate(spin);

      // 4 swept outer chakram blade fins
      for (let i = 0; i < 4; i++) {
        ctx.save();
        ctx.rotate((i * Math.PI) / 2);
        ctx.beginPath();
        ctx.moveTo(6.5, -2.5);
        ctx.quadraticCurveTo(12.5, -4.2, 13.4, 1.4);
        ctx.quadraticCurveTo(9.5, 2.2, 6.2, 2.4);
        ctx.closePath();
        ctx.fillStyle = color;
        ctx.fill();
        ctx.strokeStyle = ink;
        ctx.lineWidth = 1.8;
        ctx.stroke();
        ctx.restore();
      }

      // Main neon ring rim
      ctx.beginPath();
      ctx.arc(0, 0, 8.2, 0, TWO_PI);
      ctx.strokeStyle = ink;
      ctx.lineWidth = 5.4;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(0, 0, 8.2, 0, TWO_PI);
      ctx.strokeStyle = color;
      ctx.lineWidth = 2.6;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(0, 0, 8.2, -0.7, 0.8);
      ctx.strokeStyle = highlight;
      ctx.lineWidth = 1.3;
      ctx.stroke();
      ctx.restore();
      break;
    }

    case 'recoil_shield_blade': {
      // Compact energy buckler with front razor blade edge
      ctx.beginPath();
      ctx.moveTo(8, -11.5);
      ctx.quadraticCurveTo(18.5, -5.5, 19.5, 0);
      ctx.quadraticCurveTo(18.5, 5.5, 8, 11.5);
      ctx.lineTo(11, 0);
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2;
      ctx.stroke();

      // Bright specular blade edge
      ctx.beginPath();
      ctx.moveTo(10.5, -9.2);
      ctx.quadraticCurveTo(17.2, -4.2, 18.0, 0);
      ctx.quadraticCurveTo(17.2, 4.2, 10.5, 9.2);
      ctx.strokeStyle = highlight;
      ctx.lineWidth = 1.4;
      ctx.stroke();

      // Compact armored buckler body
      ctx.beginPath();
      ctx.moveTo(2, -9.5);
      ctx.quadraticCurveTo(11.5, -8, 12.2, 0);
      ctx.quadraticCurveTo(11.5, 8, 2, 9.5);
      ctx.quadraticCurveTo(4.2, 0, 2, -9.5);
      ctx.closePath();
      ctx.fillStyle = bodyDark;
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2.1;
      ctx.stroke();

      // Buckler energy chevron core
      ctx.strokeStyle = rimAccent;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(5.2, -4.4);
      ctx.lineTo(9.2, 0);
      ctx.lineTo(5.2, 4.4);
      ctx.stroke();
      break;
    }

    case 'star_katana': {
      // Wrapped dark tsuka hilt
      traceRoundedRect(ctx, -8.5, -1.9, 10.5, 3.8, 1.4);
      ctx.fillStyle = '#1b112c';
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2;
      ctx.stroke();

      // Sleek curved glowing cyan-white starlight blade
      ctx.beginPath();
      ctx.moveTo(2.5, -2.0);
      ctx.quadraticCurveTo(18, -3.5, 34, -6.2);
      ctx.lineTo(31.5, -1.2);
      ctx.quadraticCurveTo(17, 1.4, 2.5, 1.8);
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2;
      ctx.stroke();

      // Razor white starlight edge along top curve
      ctx.strokeStyle = highlight;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(4, -1.2);
      ctx.quadraticCurveTo(18, -2.6, 32.2, -5.0);
      ctx.stroke();

      // Small golden circular tsuba guard
      traceRoundedRect(ctx, 1.0, -5.0, 2.8, 10.0, 1.2);
      ctx.fillStyle = '#ffd166';
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.8;
      ctx.stroke();

      // Subtle starlight glint near blade tip
      ctx.fillStyle = highlight;
      drawFourPointStar(ctx, 27.5, -4.4, 3.2, 1.0);
      ctx.fill();
      break;
    }

    // ===== B. RAPID / BOW (5) =====
    case 'pulse_blaster': {
      // Angled sci-fi pistol grip
      ctx.beginPath();
      ctx.moveTo(-2.5, 1.5);
      ctx.lineTo(3.2, 1.5);
      ctx.lineTo(1.2, 7.6);
      ctx.lineTo(-4.0, 7.2);
      ctx.closePath();
      ctx.fillStyle = bodyDark;
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2;
      ctx.stroke();

      // Sleek rounded ray-pistol upper receiver
      traceRoundedRect(ctx, -4.5, -4.8, 18.5, 7.4, 3.2);
      ctx.fillStyle = metalMid;
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2;
      ctx.stroke();

      // Tapered emitter muzzle + glowing cyan tip
      traceRoundedRect(ctx, 13.2, -3.2, 5.2, 4.4, 1.6);
      ctx.fillStyle = bodyDark;
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.9;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(18.6, -1.0, 2.7, 0, TWO_PI);
      ctx.fillStyle = color;
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.6;
      ctx.stroke();

      // Glowing energy side strip
      ctx.fillStyle = color;
      traceRoundedRect(ctx, -1.5, -2.8, 11.5, 2.6, 1.2);
      ctx.fill();
      ctx.fillStyle = highlight;
      ctx.beginPath();
      ctx.arc(18.6, -1.0, 1.1, 0, TWO_PI);
      ctx.fill();
      break;
    }

    case 'twin_pulse_rifle': {
      // Compact stock + grip
      traceRoundedRect(ctx, -8.5, -3.2, 7.5, 5.8, 1.8);
      ctx.fillStyle = bodyDark;
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(-1, 2);
      ctx.lineTo(3, 2);
      ctx.lineTo(1.5, 7.5);
      ctx.lineTo(-2.5, 7.2);
      ctx.closePath();
      ctx.fillStyle = bodyDark;
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.8;
      ctx.stroke();

      // Dual stacked barrels
      traceRoundedRect(ctx, 11, -4.6, 13, 2.8, 1.2);
      ctx.fillStyle = metalMid;
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.8;
      ctx.stroke();

      traceRoundedRect(ctx, 11, -0.8, 13, 2.8, 1.2);
      ctx.fillStyle = metalMid;
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.8;
      ctx.stroke();

      // Twin cyan muzzle tips
      ctx.fillStyle = color;
      ctx.fillRect(21.5, -4.1, 2.5, 1.8);
      ctx.fillRect(21.5, -0.3, 2.5, 1.8);

      // Carbine receiver body
      traceRoundedRect(ctx, -2.5, -5.0, 15.5, 8.0, 2.4);
      ctx.fillStyle = '#242b4a';
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2;
      ctx.stroke();

      // Twin glowing cyan diagonal stripes
      ctx.strokeStyle = color;
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(1.5, -3.2);
      ctx.lineTo(4.8, 1.2);
      ctx.moveTo(6.2, -3.2);
      ctx.lineTo(9.5, 1.2);
      ctx.stroke();
      break;
    }

    case 'recoil_crossbow': {
      // Swept-back winged energy bow limbs
      ctx.beginPath();
      ctx.moveTo(13, -1.5);
      ctx.quadraticCurveTo(11, -8.5, 2.5, -11.2);
      ctx.lineTo(4.2, -8.2);
      ctx.quadraticCurveTo(9, -5.8, 10, -1.5);
      ctx.closePath();
      ctx.fillStyle = metalMid;
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.9;
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(13, 1.5);
      ctx.quadraticCurveTo(11, 8.5, 2.5, 11.2);
      ctx.lineTo(4.2, 8.2);
      ctx.quadraticCurveTo(9, 5.8, 10, 1.5);
      ctx.closePath();
      ctx.fillStyle = metalMid;
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.9;
      ctx.stroke();

      // Glowing energy bowstring
      const pullX = 3.5 + recoilRaw * 3.5;
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(3.5, -10.2);
      ctx.lineTo(pullX, 0);
      ctx.lineTo(3.5, 10.2);
      ctx.stroke();

      // Sleek crossbow rail stock
      traceRoundedRect(ctx, -6.5, -2.5, 24, 5.0, 2.0);
      ctx.fillStyle = bodyDark;
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2;
      ctx.stroke();

      // Loaded glowing bolt resting along top rail
      ctx.strokeStyle = highlight;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(pullX, 0);
      ctx.lineTo(20.5, 0);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(23.2, 0);
      ctx.lineTo(18.5, -2.8);
      ctx.lineTo(19.6, 0);
      ctx.lineTo(18.5, 2.8);
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.3;
      ctx.stroke();
      break;
    }

    case 'stardust_gatling': {
      const heat = clamp(player.gatlingHeat ?? 0, 0, 1);
      const barrelGlow =
        heat > 0.65 ? '#ff6b81' : heat > 0.3 ? '#ffd166' : color;

      // Top carry handle bar
      ctx.strokeStyle = ink;
      ctx.lineWidth = 4.2;
      ctx.beginPath();
      ctx.moveTo(-2.5, -4.5);
      ctx.lineTo(-1, -8.2);
      ctx.lineTo(6.5, -8.2);
      ctx.lineTo(8, -4.5);
      ctx.stroke();
      ctx.strokeStyle = metalMid;
      ctx.lineWidth = 2.0;
      ctx.stroke();

      // Rotary multi-barrel bundle (3 stacked barrels)
      for (const by of [-4.0, -0.8, 2.4]) {
        traceRoundedRect(ctx, 8.5, by, 17.5, 2.4, 0.9);
        ctx.fillStyle = heat > 0.15 ? barrelGlow : '#636e8a';
        ctx.fill();
        ctx.strokeStyle = ink;
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }

      // Rotating barrel clamp rings
      for (const cx of [14.5, 21.5]) {
        traceRoundedRect(ctx, cx, -5.0, 2.6, 10.6, 1.0);
        ctx.fillStyle = bodyDark;
        ctx.fill();
        ctx.strokeStyle = ink;
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }

      // Heat glow at muzzle when ramped up
      if (heat > 0.08) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(25.5, 0.4, 4.5 + heat * 3.5, 0, TWO_PI);
        ctx.fillStyle = barrelGlow;
        ctx.globalAlpha = 0.25 + heat * 0.45;
        ctx.fill();
        ctx.restore();
      }

      // Chunky rotary receiver + underslung ammo drum
      ctx.beginPath();
      ctx.arc(2.5, 4.5, 4.8, 0, TWO_PI);
      ctx.fillStyle = '#2d3556';
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2;
      ctx.stroke();

      traceRoundedRect(ctx, -6.5, -5.2, 16.5, 9.6, 3.0);
      ctx.fillStyle = bodyDark;
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2.1;
      ctx.stroke();

      // Heat indicator gauge bar on side
      traceRoundedRect(ctx, -3.5, -2.5, 9.5, 3.2, 1.2);
      ctx.fillStyle = '#0e091b';
      ctx.fill();
      traceRoundedRect(ctx, -3.2, -2.2, Math.max(2.5, 8.9 * (0.28 + heat * 0.72)), 2.6, 1.0);
      ctx.fillStyle = barrelGlow;
      ctx.fill();
      break;
    }

    case 'gravity_starbow': {
      // Glowing bowstring (pulls slightly with draw/recoil)
      const stringPull = -1.5 + recoilRaw * 5.0;
      ctx.strokeStyle = highlight;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(2.5, -13.5);
      ctx.lineTo(stringPull, 0);
      ctx.lineTo(2.5, 13.5);
      ctx.stroke();

      // Graceful curved crescent energy bow limbs
      ctx.beginPath();
      ctx.moveTo(2.0, -14.5);
      ctx.quadraticCurveTo(15.5, -7.5, 15.0, 0);
      ctx.quadraticCurveTo(15.5, 7.5, 2.0, 14.5);
      ctx.quadraticCurveTo(10.5, 6.2, 10.6, 0);
      ctx.quadraticCurveTo(10.5, -6.2, 2.0, -14.5);
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2;
      ctx.stroke();

      // Inner dark cosmic trim grip
      ctx.beginPath();
      ctx.moveTo(11.6, -4.5);
      ctx.lineTo(14.5, 0);
      ctx.lineTo(11.6, 4.5);
      ctx.closePath();
      ctx.fillStyle = bodyDark;
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.4;
      ctx.stroke();

      // Nocked glowing starlight arrow
      ctx.strokeStyle = highlight;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(stringPull, 0);
      ctx.lineTo(21.5, 0);
      ctx.stroke();

      ctx.fillStyle = '#fff9db';
      drawFourPointStar(ctx, 21.8, 0, 4.5, 1.6);
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.1;
      ctx.stroke();
      break;
    }

    // ===== C. BLAST / SCATTER (4) =====
    case 'starburst_scatter': {
      // Stubby curved shotgun stock
      ctx.beginPath();
      ctx.moveTo(-8.5, -1.0);
      ctx.lineTo(-1.5, -3.5);
      ctx.lineTo(-1.5, 3.0);
      ctx.lineTo(-7.2, 5.2);
      ctx.closePath();
      ctx.fillStyle = '#53354a';
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2;
      ctx.stroke();

      // Wide-bore flared starlight barrel
      ctx.beginPath();
      ctx.moveTo(9, -4.4);
      ctx.lineTo(20.5, -5.6);
      ctx.lineTo(20.5, 2.6);
      ctx.lineTo(9, 1.8);
      ctx.closePath();
      ctx.fillStyle = metalMid;
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2;
      ctx.stroke();

      // Glowing wide muzzle lip
      ctx.fillStyle = color;
      ctx.fillRect(17.5, -4.6, 2.6, 6.2);

      // Ribbed pump forend underneath
      traceRoundedRect(ctx, 5.5, 1.4, 9.0, 3.6, 1.4);
      ctx.fillStyle = color;
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.7;
      ctx.stroke();

      // Chunky shotgun receiver
      traceRoundedRect(ctx, -2.5, -4.8, 13.0, 7.6, 2.2);
      ctx.fillStyle = bodyDark;
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = highlight;
      drawFourPointStar(ctx, 4.0, -1.0, 2.8, 1.0);
      ctx.fill();
      break;
    }

    case 'firework_cannon': {
      // Festive handle grip
      traceRoundedRect(ctx, -3.2, 1.8, 5.2, 5.8, 1.6);
      ctx.fillStyle = bodyDark;
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.9;
      ctx.stroke();

      // Bulbous rounded mortar cannon barrel
      ctx.beginPath();
      ctx.moveTo(-4.5, -3.5);
      ctx.quadraticCurveTo(6.5, -8.5, 19.5, -5.5);
      ctx.lineTo(22.5, -7.2);
      ctx.lineTo(22.5, 7.2);
      ctx.lineTo(19.5, 5.5);
      ctx.quadraticCurveTo(6.5, 8.5, -4.5, 3.5);
      ctx.closePath();
      ctx.fillStyle = '#251a48';
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2.1;
      ctx.stroke();

      // Festive gold & cyan decorative bands
      ctx.fillStyle = '#ffd166';
      ctx.fillRect(18.2, -5.8, 3.2, 11.6);
      ctx.fillStyle = color;
      ctx.fillRect(1.5, -5.6, 3.0, 11.2);

      // Bright gold festive star emblem on belly
      ctx.fillStyle = '#ffd166';
      drawFourPointStar(ctx, 11.2, 0, 4.2, 1.7);
      ctx.fill();
      break;
    }

    case 'core_flamethrower': {
      // Underslung pressurized fuel tank
      traceRoundedRect(ctx, -2.0, 2.2, 12.2, 6.4, 3.0);
      ctx.fillStyle = '#ffd166';
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = color;
      ctx.fillRect(1.5, 3.8, 5.2, 3.0);

      // Elongated nozzle pipe with heat shield
      traceRoundedRect(ctx, 11.5, -2.5, 11.5, 4.2, 1.4);
      ctx.fillStyle = metalMid;
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.9;
      ctx.stroke();

      // Main chassis body
      traceRoundedRect(ctx, -6.5, -4.2, 19.5, 6.8, 2.4);
      ctx.fillStyle = bodyDark;
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2;
      ctx.stroke();

      // Glowing vent dots on nozzle
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(15.2, -0.4, 1.1, 0, TWO_PI);
      ctx.arc(18.4, -0.4, 1.1, 0, TWO_PI);
      ctx.fill();

      // Live flickering pilot flame at tip
      const flick = Math.sin(time * 26) * 1.4;
      ctx.beginPath();
      ctx.moveTo(23.2, -0.5);
      ctx.quadraticCurveTo(26.5, -4.2 + flick * 0.4, 29.8 + flick * 0.6, -0.5);
      ctx.quadraticCurveTo(26.5, 3.2 - flick * 0.4, 23.2, -0.5);
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();

      ctx.beginPath();
      ctx.arc(25.2, -0.5, 1.6, 0, TWO_PI);
      ctx.fillStyle = '#fff9db';
      ctx.fill();
      break;
    }

    case 'pulse_rocket': {
      // Side grip handle
      traceRoundedRect(ctx, -1.5, 2.5, 4.6, 5.8, 1.5);
      ctx.fillStyle = bodyDark;
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.9;
      ctx.stroke();

      // Flared rear exhaust bell
      ctx.beginPath();
      ctx.moveTo(-12.5, -4.8);
      ctx.lineTo(-16.0, -6.8);
      ctx.lineTo(-16.0, 4.8);
      ctx.lineTo(-12.5, 2.8);
      ctx.closePath();
      ctx.fillStyle = metalMid;
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2;
      ctx.stroke();

      // Protruding conical glowing rocket warhead peeking out front
      ctx.beginPath();
      ctx.moveTo(19.5, -4.2);
      ctx.quadraticCurveTo(25.5, -3.2, 28.0, -1.0);
      ctx.quadraticCurveTo(25.5, 1.2, 19.5, 2.2);
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.9;
      ctx.stroke();

      // Shoulder-style heavy launch tube
      traceRoundedRect(ctx, -13.0, -6.0, 33.5, 10.0, 2.8);
      ctx.fillStyle = '#252b47';
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2.1;
      ctx.stroke();

      // Glowing tactical bands
      ctx.fillStyle = color;
      ctx.fillRect(-6.0, -4.8, 3.2, 7.6);
      ctx.fillStyle = '#ffd166';
      ctx.fillRect(13.5, -4.8, 3.2, 7.6);

      // Warhead glint
      ctx.fillStyle = highlight;
      ctx.beginPath();
      ctx.arc(24.5, -1.6, 1.2, 0, TWO_PI);
      ctx.fill();
      break;
    }

    // ===== D. LASER / ARC / RAIL (4) =====
    case 'arc_zapper': {
      // Compact pistol grip
      traceRoundedRect(ctx, -3.5, 2.0, 4.8, 5.6, 1.6);
      ctx.fillStyle = bodyDark;
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.9;
      ctx.stroke();

      // Twin Tesla forward prongs
      ctx.strokeStyle = ink;
      ctx.lineWidth = 4.6;
      ctx.beginPath();
      ctx.moveTo(10, -2.5);
      ctx.lineTo(15.5, -5.8);
      ctx.lineTo(21.5, -5.2);
      ctx.moveTo(10, 1.5);
      ctx.lineTo(15.5, 4.8);
      ctx.lineTo(21.5, 4.2);
      ctx.stroke();

      ctx.strokeStyle = metalMid;
      ctx.lineWidth = 2.0;
      ctx.stroke();

      // Spherical Tesla prong tips
      for (const py of [-5.2, 4.2]) {
        ctx.beginPath();
        ctx.arc(21.5, py, 2.4, 0, TWO_PI);
        ctx.fillStyle = color;
        ctx.fill();
        ctx.strokeStyle = ink;
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }

      // Tiny live crackling electric arc jumping between the prongs
      const j1 = Math.sin(time * 38) * 2.4;
      const j2 = Math.cos(time * 44) * 2.2;
      ctx.strokeStyle = '#74f2ff';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(21.5, -3.4);
      ctx.lineTo(20.0 + j1, -1.2);
      ctx.lineTo(22.8 + j2, 1.0);
      ctx.lineTo(21.5, 2.6);
      ctx.stroke();

      ctx.strokeStyle = highlight;
      ctx.lineWidth = 1.0;
      ctx.stroke();

      // Tesla coil gun body + transformer rings
      traceRoundedRect(ctx, -5.5, -4.4, 16.5, 7.6, 2.5);
      ctx.fillStyle = bodyDark;
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = color;
      ctx.fillRect(1.2, -3.2, 2.0, 5.2);
      ctx.fillRect(5.2, -3.2, 2.0, 5.2);
      break;
    }

    case 'prism_cannon': {
      // Emitter cradle & grip
      traceRoundedRect(ctx, -5.5, -3.2, 14.5, 6.4, 2.2);
      ctx.fillStyle = bodyDark;
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2;
      ctx.stroke();

      // Cradle clamp arms
      ctx.strokeStyle = metalMid;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(7.5, -3.2);
      ctx.lineTo(12, -7.2);
      ctx.moveTo(7.5, 3.2);
      ctx.lineTo(12, 7.2);
      ctx.stroke();

      // Faceted triangular crystal prism emitter
      ctx.beginPath();
      ctx.moveTo(23.5, 0);
      ctx.lineTo(8.5, -7.8);
      ctx.lineTo(6.5, 0);
      ctx.lineTo(8.5, 7.8);
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2;
      ctx.stroke();

      // Upper bright white-cyan refractive facet
      ctx.beginPath();
      ctx.moveTo(22.0, 0);
      ctx.lineTo(9.0, -6.5);
      ctx.lineTo(7.6, 0);
      ctx.closePath();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.58)';
      ctx.fill();

      // Subtle prismatic accent facet below
      ctx.beginPath();
      ctx.moveTo(22.0, 0);
      ctx.lineTo(7.6, 0);
      ctx.lineTo(9.0, 6.5);
      ctx.closePath();
      ctx.fillStyle = 'rgba(199, 125, 255, 0.45)';
      ctx.fill();

      // Apex star glint
      ctx.fillStyle = highlight;
      drawFourPointStar(ctx, 23.2, 0, 3.0, 1.0);
      ctx.fill();
      break;
    }

    case 'plasma_beam': {
      // Rear power pack
      traceRoundedRect(ctx, -9.5, -4.4, 9.0, 8.2, 2.2);
      ctx.fillStyle = bodyDark;
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2;
      ctx.stroke();

      // Long twin projector rails framing glowing beam channel
      const glowPulse = 0.72 + 0.28 * Math.sin(time * 12);
      ctx.fillStyle = color;
      ctx.globalAlpha = 0.65 * glowPulse;
      ctx.fillRect(10.5, -2.0, 17.5, 3.2);
      ctx.globalAlpha = 1;

      traceRoundedRect(ctx, 10.0, -5.2, 18.5, 2.8, 1.1);
      ctx.fillStyle = metalMid;
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.9;
      ctx.stroke();

      traceRoundedRect(ctx, 10.0, 1.6, 18.5, 2.8, 1.1);
      ctx.fillStyle = metalMid;
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.9;
      ctx.stroke();

      // Glowing central plasma core chamber
      traceRoundedRect(ctx, -1.2, -4.6, 12.2, 8.6, 2.8);
      ctx.fillStyle = color;
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2;
      ctx.stroke();

      // Bright white plasma core strip
      traceRoundedRect(ctx, 1.2, -1.6, 7.6, 2.6, 1.2);
      ctx.fillStyle = highlight;
      ctx.fill();
      break;
    }

    case 'orbital_railgun': {
      const charge = clamp((player.railChargeTimer ?? 0) / 0.35, 0, 1);

      // Futuristic bullpup rear frame + angular scope
      traceRoundedRect(ctx, -11.0, -4.2, 16.5, 8.0, 2.4);
      ctx.fillStyle = bodyDark;
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2;
      ctx.stroke();

      // Top scope fin
      ctx.beginPath();
      ctx.moveTo(-4, -4.2);
      ctx.lineTo(-1.5, -7.6);
      ctx.lineTo(5.5, -7.6);
      ctx.lineTo(7.5, -4.2);
      ctx.closePath();
      ctx.fillStyle = metalMid;
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.7;
      ctx.stroke();

      // Luminous inner magnetic rail channel (intensifies with railChargeTimer!)
      ctx.fillStyle = charge > 0.35 ? highlight : color;
      ctx.globalAlpha = 0.55 + charge * 0.45;
      ctx.fillRect(4.5, -1.7, 29.0, 2.8);
      ctx.globalAlpha = 1;

      // Sleek long upper & lower magnetic rails
      traceRoundedRect(ctx, 4.5, -4.6, 29.0, 2.8, 1.1);
      ctx.fillStyle = '#2d3556';
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.9;
      ctx.stroke();

      traceRoundedRect(ctx, 4.5, 1.2, 29.0, 2.8, 1.1);
      ctx.fillStyle = '#2d3556';
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.9;
      ctx.stroke();

      // 4 glowing capacitor chevron coils along barrel
      ctx.fillStyle = charge > 0.2 ? '#ffffff' : color;
      for (const cx of [9.5, 15.5, 21.5, 27.5]) {
        ctx.fillRect(cx, -3.9, 2.2, 1.4);
        ctx.fillRect(cx, 1.9, 2.2, 1.4);
      }

      // Charging star bloom at railgun muzzle when charging
      if (charge > 0.04) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(34.2, -0.3, 4.2 + charge * 5.2, 0, TWO_PI);
        ctx.fillStyle = color;
        ctx.globalAlpha = 0.32 + charge * 0.45;
        ctx.fill();
        ctx.globalAlpha = 0.95;
        ctx.fillStyle = highlight;
        drawFourPointStar(ctx, 34.2, -0.3, 3.8 + charge * 4.5, 1.4 + charge * 1.1);
        ctx.fill();
        ctx.restore();
      }
      break;
    }

    // ===== E. GRAVITY / ORBIT SPECIAL (6) =====
    case 'orbit_glaive': {
      // Crescent 3-blade glowing boomerang glaive
      const spin = time * 3.6 + recoilRaw * 5.5;
      ctx.save();
      ctx.translate(10.5, 0);
      ctx.rotate(spin);

      for (let i = 0; i < 3; i++) {
        ctx.save();
        ctx.rotate((i * TWO_PI) / 3);
        ctx.beginPath();
        ctx.moveTo(2.5, -2.0);
        ctx.quadraticCurveTo(10.5, -7.2, 13.5, -0.8);
        ctx.quadraticCurveTo(8.5, -1.2, 4.2, 2.2);
        ctx.closePath();
        ctx.fillStyle = color;
        ctx.fill();
        ctx.strokeStyle = ink;
        ctx.lineWidth = 1.9;
        ctx.stroke();

        // Crisp white blade ridge
        ctx.strokeStyle = highlight;
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(4.5, -2.0);
        ctx.quadraticCurveTo(9.5, -4.8, 12.2, -1.0);
        ctx.stroke();
        ctx.restore();
      }

      // Central hub orb
      ctx.beginPath();
      ctx.arc(0, 0, 3.8, 0, TWO_PI);
      ctx.fillStyle = bodyDark;
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.8;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(0, 0, 1.6, 0, TWO_PI);
      ctx.fillStyle = highlight;
      ctx.fill();
      ctx.restore();
      break;
    }

    case 'orbit_rivet': {
      // Angled rivet-strip magazine underneath
      ctx.beginPath();
      ctx.moveTo(1.5, 2.8);
      ctx.lineTo(7.2, 2.8);
      ctx.lineTo(9.5, 9.2);
      ctx.lineTo(4.2, 9.2);
      ctx.closePath();
      ctx.fillStyle = '#57606f';
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.9;
      ctx.stroke();

      // Horseshoe magnet tip at front
      ctx.strokeStyle = ink;
      ctx.lineWidth = 6.2;
      ctx.beginPath();
      ctx.moveTo(20.5, -4.6);
      ctx.lineTo(13.5, -4.6);
      ctx.arc(13.5, -0.5, 4.1, -Math.PI * 0.5, Math.PI * 0.5, true);
      ctx.lineTo(20.5, 3.6);
      ctx.stroke();

      ctx.strokeStyle = '#ff6b81';
      ctx.lineWidth = 3.0;
      ctx.stroke();

      // Glowing magnetic pole tips
      ctx.fillStyle = '#dfe6e9';
      ctx.fillRect(18.5, -6.0, 3.0, 2.8);
      ctx.fillStyle = color;
      ctx.fillRect(18.5, 2.2, 3.0, 2.8);

      // Sturdy industrial nailgun body
      traceRoundedRect(ctx, -5.5, -4.8, 17.5, 8.2, 2.2);
      ctx.fillStyle = bodyDark;
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = color;
      traceRoundedRect(ctx, -2.5, -2.4, 9.5, 2.8, 1.0);
      ctx.fill();
      break;
    }

    case 'stardust_staff': {
      // Cosmic wizard staff shaft
      traceRoundedRect(ctx, -12.0, -1.8, 31.5, 3.6, 1.5);
      ctx.fillStyle = '#342454';
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2;
      ctx.stroke();

      // Gold collar rings
      ctx.fillStyle = '#ffd166';
      ctx.fillRect(14.5, -2.8, 2.8, 5.6);
      ctx.fillRect(-10.5, -2.5, 2.4, 5.0);

      // Crescent staff cradle prongs
      ctx.strokeStyle = ink;
      ctx.lineWidth = 4.6;
      ctx.beginPath();
      ctx.arc(23.5, 0, 7.2, Math.PI * 0.55, Math.PI * 1.45);
      ctx.stroke();
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = 2.1;
      ctx.stroke();

      // Floating glowing starlight crystal orb
      const orbPulse = 1 + 0.12 * Math.sin(time * 6.5);
      ctx.save();
      ctx.translate(24.0, 0);
      ctx.beginPath();
      ctx.arc(0, 0, 5.8 * orbPulse, 0, TWO_PI);
      ctx.fillStyle = color;
      ctx.globalAlpha = 0.28;
      ctx.fill();
      ctx.globalAlpha = 1;

      drawRegularPolygon(ctx, 0, 0, 4.8, 4, 0);
      ctx.fillStyle = color;
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.7;
      ctx.stroke();

      ctx.fillStyle = highlight;
      drawFourPointStar(ctx, 0, 0, 2.8, 1.0);
      ctx.fill();

      // Tiny orbiting starlight satellite dot
      const satA = time * 4.8;
      ctx.beginPath();
      ctx.arc(Math.cos(satA) * 7.8, Math.sin(satA) * 5.2, 1.6, 0, TWO_PI);
      ctx.fillStyle = '#fff9db';
      ctx.fill();
      ctx.restore();
      break;
    }

    case 'satellite_gun': {
      // Compact launcher grip & emitter chassis
      traceRoundedRect(ctx, -5.5, -3.8, 15.5, 7.0, 2.4);
      ctx.fillStyle = bodyDark;
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2;
      ctx.stroke();

      // Curved forward satellite dish parabola
      ctx.beginPath();
      ctx.moveTo(15.5, -8.5);
      ctx.quadraticCurveTo(8.5, 0, 15.5, 8.5);
      ctx.quadraticCurveTo(11.8, 0, 15.5, -8.5);
      ctx.closePath();
      ctx.fillStyle = metalMid;
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2;
      ctx.stroke();

      // Bright cyan parabolic inner rim
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(14.8, -6.8);
      ctx.quadraticCurveTo(10.8, 0, 14.8, 6.8);
      ctx.stroke();

      // Central feed-horn needle + tip
      ctx.strokeStyle = ink;
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(11.5, 0);
      ctx.lineTo(20.5, 0);
      ctx.stroke();
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.4;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(21.0, 0, 2.1, 0, TWO_PI);
      ctx.fillStyle = highlight;
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.2;
      ctx.stroke();

      // Orbiting micro-ping around feed-horn tip
      const pingA = time * 6.2;
      const px = 21.0 + Math.cos(pingA) * 5.2;
      const py = Math.sin(pingA) * 5.2;
      ctx.beginPath();
      ctx.arc(px, py, 1.7, 0, TWO_PI);
      ctx.fillStyle = color;
      ctx.fill();
      ctx.strokeStyle = highlight;
      ctx.lineWidth = 0.8;
      ctx.stroke();
      break;
    }

    case 'magnet_chain': {
      // Sturdy emitter chassis
      traceRoundedRect(ctx, -5.5, -4.4, 15.0, 8.0, 2.4);
      ctx.fillStyle = bodyDark;
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2;
      ctx.stroke();

      // U-shaped curved magnetic claw jaws
      ctx.strokeStyle = ink;
      ctx.lineWidth = 5.4;
      ctx.beginPath();
      ctx.moveTo(9.0, -3.2);
      ctx.quadraticCurveTo(17.5, -8.5, 22.0, -4.2);
      ctx.moveTo(9.0, 2.4);
      ctx.quadraticCurveTo(17.5, 7.7, 22.0, 3.4);
      ctx.stroke();

      ctx.strokeStyle = metalMid;
      ctx.lineWidth = 2.6;
      ctx.stroke();

      // Glowing teal claw tips
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(21.8, -4.2, 2.0, 0, TWO_PI);
      ctx.arc(21.8, 3.4, 2.0, 0, TWO_PI);
      ctx.fill();

      // Pulsing magnetic core orb suspended inside the U-claw
      const corePulse = 1 + 0.16 * Math.sin(time * 9.5);
      ctx.beginPath();
      ctx.arc(15.2, -0.4, 4.2 * corePulse, 0, TWO_PI);
      ctx.fillStyle = color;
      ctx.globalAlpha = 0.32;
      ctx.fill();
      ctx.globalAlpha = 1;

      ctx.beginPath();
      ctx.arc(15.2, -0.4, 2.7 * corePulse, 0, TWO_PI);
      ctx.fillStyle = color;
      ctx.fill();
      ctx.strokeStyle = highlight;
      ctx.lineWidth = 1.2;
      ctx.stroke();
      break;
    }

    case 'micro_blackhole': {
      // Heavy containment launcher body
      traceRoundedRect(ctx, -7.5, -5.0, 18.5, 9.6, 2.8);
      ctx.fillStyle = '#1b1130';
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2.1;
      ctx.stroke();

      // Twin curved containment ring arms cradling the singularity
      ctx.strokeStyle = ink;
      ctx.lineWidth = 4.6;
      ctx.beginPath();
      ctx.moveTo(10.0, -4.2);
      ctx.quadraticCurveTo(17.5, -10.2, 24.0, -5.2);
      ctx.moveTo(10.0, 3.8);
      ctx.quadraticCurveTo(17.5, 9.8, 24.0, 4.8);
      ctx.stroke();
      ctx.strokeStyle = '#c77dff';
      ctx.lineWidth = 1.9;
      ctx.stroke();

      // Cradled dark singularity orb + spinning accretion ring
      ctx.save();
      ctx.translate(18.5, -0.2);

      // Tilted glowing accretion ring
      ctx.save();
      ctx.rotate(time * 2.8);
      ctx.beginPath();
      ctx.ellipse(0, 0, 9.2, 3.8, -0.35, 0, TWO_PI);
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.8;
      ctx.stroke();
      ctx.restore();

      // Pitch-black singularity event horizon
      ctx.beginPath();
      ctx.arc(0, 0, 5.2, 0, TWO_PI);
      ctx.fillStyle = '#070312';
      ctx.fill();
      ctx.strokeStyle = '#c77dff';
      ctx.lineWidth = 1.9;
      ctx.stroke();

      // Tiny inner photon-ring arc
      ctx.beginPath();
      ctx.arc(0, 0, 3.8, -0.8, 1.1);
      ctx.strokeStyle = highlight;
      ctx.lineWidth = 1.1;
      ctx.stroke();
      ctx.restore();
      break;
    }
  }
}

function renderHeldWeapon(
  ctx: CanvasRenderingContext2D,
  level: LevelState,
  player: PlayerState,
  run: RunState,
  blinkAlpha: number,
  bodyAngle: number,
  accentColor: string
): void {
  const activeWeapon = run.weapons[run.activeWeaponIdx] ?? run.weapons[0];
  if (!activeWeapon) return;

  const def = getWeaponDef(activeWeapon.weaponId);
  if (!def) return;

  const rarityMeta = RARITY_META[activeWeapon.rarity] ?? RARITY_META.common;
  const time = level.timeElapsed;
  const facingDir = player.facing >= 0 ? 1 : -1;

  // 1. Compute target aim angle in player-local space
  // (Local +X = tangentCW, local -Y = planetary outward normal UP)
  let targetLocalAim = facingDir >= 0 ? -0.14 : -Math.PI + 0.14; // proud ~8 deg upward hero stance
  const lock = level.lockTarget;
  if (lock) {
    const dx = lock.x - player.x;
    const dy = lock.y - player.y;
    const dist = Math.hypot(dx, dy);
    const maxAimRange = Math.max(def.range + (run.mods?.lockRangeBonus ?? 0) + 140, 340);
    if (dist > 4 && dist <= maxAimRange) {
      const worldAim = Math.atan2(dy, dx);
      targetLocalAim = wrapAngleRad(worldAim - bodyAngle);
    }
  }

  // Smooth aim tracking per player (snaps cleanly on first render or large dt jumps)
  let localAim = targetLocalAim;
  const cached = heldWeaponAimCache.get(player);
  if (cached) {
    const dt = time - cached.time;
    if (dt > 0 && dt < 0.22) {
      const diff = wrapAngleRad(targetLocalAim - cached.angle);
      localAim = wrapAngleRad(cached.angle + diff * (1 - Math.exp(-20 * dt)));
    }
  }
  heldWeaponAimCache.set(player, { angle: localAim, time });

  // Clean horizontal flip: never render guns/bows upside-down when aiming left!
  const aimFlip = Math.cos(localAim) < 0 ? -1 : 1;

  // 2. Tactile recoil kickback (ranged) or quick forward swing/lunge (melee)
  const rateMult = Math.max(0.5, run.mods?.fireRateMult ?? 1);
  const estInterval = Math.max(0.08, def.fireInterval / rateMult);
  const cdFrac = clamp(player.fireCooldown / estInterval, 0, 1);
  const recoilRaw = cdFrac > 0.32 ? (cdFrac - 0.32) / 0.68 : 0;
  const recoilKick = recoilRaw * recoilRaw;

  let kickX = 0;
  let kickRot = 0;
  if (def.melee) {
    if (def.id === 'cyclone_ring') {
      kickX = recoilKick * 2.5;
    } else {
      kickX = recoilKick * 5.8;
      kickRot = recoilKick * 0.92;
    }
  } else {
    const kickMag =
      def.category === 'blast' || def.id === 'orbital_railgun'
        ? 5.8
        : def.continuous
          ? 2.2
          : 4.0;
    kickX = -recoilKick * kickMag;
    kickRot = -recoilKick * 0.14;
  }

  // Gentle idle breathing + run cycle bob
  const breathBob = Math.sin(time * 4.4) * 0.85;
  const runBob = player.grounded ? Math.abs(Math.sin(player.runCycle)) * 1.35 : Math.sin(time * 6.5) * 0.8;
  const handX = aimFlip * 6.2 + Math.cos(localAim) * 4.4;
  const handY = 0.8 + Math.sin(localAim) * 2.8 + breathBob - runBob * 0.65;

  const muzzleX = getWeaponMuzzleX(def.id);

  ctx.save();
  ctx.translate(player.x, player.y);
  ctx.rotate(bodyAngle);
  ctx.globalAlpha = blinkAlpha;

  ctx.translate(handX, handY);
  ctx.rotate(localAim);
  ctx.scale(1, aimFlip);
  ctx.translate(kickX, 0);
  ctx.rotate(kickRot);

  // Subtle rarity rim glint for Rare / Epic / Legendary gear
  drawHeldWeaponRarityAura(ctx, activeWeapon.rarity, rarityMeta.color, muzzleX, time);

  // Distinct cartoon vector weapon silhouette
  drawHeldWeaponArt(
    ctx,
    def.id,
    def.color,
    activeWeapon.rarity,
    rarityMeta.color,
    player,
    time,
    recoilRaw
  );

  // Crisp cartoon gloved hand gripping the weapon (except floating cyclone_ring)
  if (def.id !== 'cyclone_ring') {
    ctx.beginPath();
    ctx.arc(0.5, 1.2, 3.1, 0, TWO_PI);
    ctx.fillStyle = '#140c24';
    ctx.fill();
    ctx.strokeStyle = accentColor;
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }

  // Brief crisp muzzle flash star right as ranged weapons trigger
  if (!def.melee && recoilRaw > 0.72) {
    const flashFrac = (recoilRaw - 0.72) / 0.28;
    ctx.save();
    ctx.globalAlpha = flashFrac * 0.92;
    ctx.fillStyle = '#ffffff';
    drawFourPointStar(ctx, muzzleX + 2.5, -0.5, 4.5 + flashFrac * 3.2, 1.5 + flashFrac * 0.8);
    ctx.fill();
    ctx.restore();
  }

  ctx.restore();
}

function drawDashGhostSilhouette(
  ctx: CanvasRenderingContext2D,
  charId: CharacterId,
  accent: string,
  facing: number,
  radius: number
): void {
  const dir = facing >= 0 ? 1 : -1;

  // Translucent cyan core silhouette matching the character's iconic shape
  ctx.fillStyle = '#5cf2ff';
  ctx.strokeStyle = accent;
  ctx.lineWidth = 1.8;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  if (charId === 'blade') {
    // Swept horns + angular cloak silhouette
    ctx.beginPath();
    ctx.moveTo(-6, -11);
    ctx.lineTo(-dir * 13 - 3, -22);
    ctx.lineTo(-1, -13);
    ctx.moveTo(6, -11);
    ctx.lineTo(-dir * 11 + 4, -20);
    ctx.lineTo(2, -13);
    ctx.moveTo(-9.5, -11);
    ctx.quadraticCurveTo(0, -15, 9.5, -11);
    ctx.lineTo(10.5, 6);
    ctx.quadraticCurveTo(0, 11, -10.5, 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (charId === 'flare') {
    // Pointed wizard hat + cloak silhouette
    ctx.beginPath();
    ctx.moveTo(-14, -9.5);
    ctx.lineTo(-dir * 7, -26);
    ctx.lineTo(8, -13);
    ctx.lineTo(14, -9.5);
    ctx.lineTo(11, 8);
    ctx.quadraticCurveTo(0, 11, -11, 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (charId === 'chrono') {
    // Hooded scholar + halo ring
    ctx.beginPath();
    ctx.moveTo(-11, 8);
    ctx.bezierCurveTo(-12.5, -6, -9.5, -14.5, 0, -14.5);
    ctx.bezierCurveTo(9.5, -14.5, 12.5, -6, 11, 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(0, -20, 10.5, 3.4, 0, 0, TWO_PI);
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();
  } else if (charId === 'volt') {
    // Armored chassis + twin coils
    traceRoundedRect(ctx, -11.5, -13, 23, 21.5, 5.5);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(-8, -20, 2.8, 0, TWO_PI);
    ctx.arc(8, -20, 2.8, 0, TWO_PI);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
  } else if (charId === 'stareye') {
    // Aerodynamic torso + twin chevron wings
    ctx.beginPath();
    ctx.moveTo(0, -15.5);
    ctx.quadraticCurveTo(11, -13, 10.5, 4);
    ctx.quadraticCurveTo(0, 9.5, -10.5, 4);
    ctx.quadraticCurveTo(-11, -13, 0, -15.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(side * 15, -10);
      ctx.lineTo(side * 20, -4);
      ctx.lineTo(side * 15, 2);
      ctx.closePath();
      ctx.fill();
    }
  } else if (charId === 'zephyr') {
    // Sleek hooded Star-Wind Ranger silhouette + swept scarf ribbon
    ctx.beginPath();
    ctx.moveTo(dir * 2.5, -15.5);
    ctx.quadraticCurveTo(-dir * 5.5, -16.8, -dir * 13.5, -12.5);
    ctx.quadraticCurveTo(-dir * 10.5, -7.5, -dir * 10.5, 4.5);
    ctx.quadraticCurveTo(0, 10, dir * 10.5, 4.5);
    ctx.quadraticCurveTo(dir * 11.2, -9.5, dir * 2.5, -15.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Swept trailing twin scarf streaks
    ctx.beginPath();
    ctx.moveTo(-dir * 4, -2);
    ctx.quadraticCurveTo(-dir * 13, -6, -dir * 21, -2.5);
    ctx.lineTo(-dir * 16, 4.5);
    ctx.lineTo(-dir * 5, 3);
    ctx.closePath();
    ctx.fill();
  } else {
    // Singularity rounded explorer silhouette
    traceRoundedRect(ctx, -10.5, -13, 21, 21, 9);
    ctx.fill();
    ctx.stroke();
  }

  // Crisp glowing eyes / Ranger visor hint
  if (charId === 'zephyr') {
    ctx.strokeStyle = '#fff8d6';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(dir * 2.4 - 4.5, -4);
    ctx.quadraticCurveTo(dir * 3.6, -6.2, dir * 2.4 + 4.8, -4.1);
    ctx.stroke();
  } else {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(-3 + dir * 2.4, -3, 2.2, 0, TWO_PI);
    ctx.arc(3.4 + dir * 2.4, -3, 2.2, 0, TWO_PI);
    ctx.fill();
  }

  // Subtle trailing feet motion stub
  ctx.strokeStyle = '#a8f9ff';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(-3.5, 6);
  ctx.lineTo(-dir * 6, radius - 1);
  ctx.moveTo(3.5, 6);
  ctx.lineTo(-dir * 1, radius - 2);
  ctx.stroke();
}

function renderDashGhosts(
  ctx: CanvasRenderingContext2D,
  player: PlayerState,
  charId: CharacterId,
  accentColor: string
): void {
  if (!player.dashGhosts || player.dashGhosts.length === 0) return;

  // Render oldest ghosts first so newest afterimage layers cleanly on top
  for (let i = player.dashGhosts.length - 1; i >= 0; i--) {
    const g = player.dashGhosts[i];
    if (g.alpha <= 0.02) continue;
    const ghostAngle = normalAngle(g.nx, g.ny);
    const fade = clamp(g.alpha, 0, 1);

    ctx.save();
    ctx.translate(g.x, g.y);
    ctx.rotate(ghostAngle);
    ctx.globalAlpha = fade * 0.52;
    ctx.translate(0, player.radius);
    ctx.scale(1.14, 0.88);
    ctx.translate(0, -player.radius);

    drawDashGhostSilhouette(ctx, charId, accentColor, g.facing, player.radius);
    ctx.restore();
  }
}

function renderDashAura(
  ctx: CanvasRenderingContext2D,
  player: PlayerState,
  accentColor: string,
  time: number
): void {
  if (player.dashTimer <= 0) return;

  const frac = clamp(player.dashTimer / 0.18, 0, 1);
  const spd = Math.hypot(player.vx, player.vy);
  const dashAngle =
    Math.hypot(player.dashDirX, player.dashDirY) > 0.1
      ? Math.atan2(player.dashDirY, player.dashDirX)
      : spd > 10
        ? Math.atan2(player.vy, player.vx)
        : Math.atan2(player.nx, -player.ny);
  const pulse = 0.5 + 0.5 * Math.sin(time * 38);

  ctx.save();
  ctx.translate(player.x, player.y);

  // 1. Invulnerability glowing cyan-white energy shell
  const shellR = player.radius + 9 + pulse * 2.5;
  const glowGrad = ctx.createRadialGradient(0, 0, player.radius * 0.35, 0, 0, shellR + 6);
  glowGrad.addColorStop(0, 'rgba(255, 255, 255, 0.28)');
  glowGrad.addColorStop(0.6, 'rgba(92, 242, 255, 0.32)');
  glowGrad.addColorStop(1, 'rgba(92, 242, 255, 0)');
  ctx.fillStyle = glowGrad;
  ctx.beginPath();
  ctx.arc(0, 0, shellR + 6, 0, TWO_PI);
  ctx.fill();

  ctx.beginPath();
  ctx.arc(0, 0, shellR, 0, TWO_PI);
  ctx.strokeStyle = '#ffffff';
  ctx.globalAlpha = 0.55 + frac * 0.4;
  ctx.lineWidth = 2.4;
  ctx.stroke();

  // 2. Directional Mach slipstream & crisp wind streaks
  ctx.rotate(dashAngle);

  const coneGrad = ctx.createLinearGradient(26, 0, -44, 0);
  coneGrad.addColorStop(0, 'rgba(255, 255, 255, 0.65)');
  coneGrad.addColorStop(0.4, 'rgba(92, 242, 255, 0.34)');
  coneGrad.addColorStop(1, 'rgba(92, 242, 255, 0)');
  ctx.fillStyle = coneGrad;
  ctx.globalAlpha = 0.55 + frac * 0.45;
  ctx.beginPath();
  ctx.moveTo(26, 0);
  ctx.quadraticCurveTo(8, -22, -40, -15);
  ctx.lineTo(-18, 0);
  ctx.lineTo(-40, 15);
  ctx.quadraticCurveTo(8, 22, 26, 0);
  ctx.closePath();
  ctx.fill();

  // Outer bow-shock arc
  ctx.strokeStyle = '#5cf2ff';
  ctx.lineWidth = 2.8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-18, -19);
  ctx.quadraticCurveTo(13, -16, 27, 0);
  ctx.quadraticCurveTo(13, 16, -18, 19);
  ctx.stroke();

  // Inner bright white shock edge
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.7;
  ctx.beginPath();
  ctx.moveTo(-6, -12);
  ctx.quadraticCurveTo(14, -9, 24, 0);
  ctx.quadraticCurveTo(14, 9, -6, 12);
  ctx.stroke();

  // 5 crisp trailing wind streaks
  for (let i = -2; i <= 2; i++) {
    const sy = i * 7.5;
    const phase = ((time * 160 + (i + 3) * 13) % 24);
    const x1 = -10 - phase;
    const len = 18 + (2 - Math.abs(i)) * 6;
    ctx.strokeStyle = i % 2 === 0 ? '#ffffff' : accentColor;
    ctx.lineWidth = i === 0 ? 2.2 : 1.5;
    ctx.globalAlpha = (0.45 + frac * 0.5) * (1 - phase / 24);
    ctx.beginPath();
    ctx.moveTo(x1, sy);
    ctx.lineTo(x1 - len, sy);
    ctx.stroke();
  }

  ctx.restore();
}

function renderZephyrEmpoweredAura(
  ctx: CanvasRenderingContext2D,
  player: PlayerState,
  time: number,
  bodyAngle: number
): void {
  const shots = player.evadeEmpoweredShots ?? 0;
  const timer = player.evadeEmpoweredTimer ?? 0;
  if (shots <= 0 || timer <= 0) return;

  const fade = timer < 0.6 ? clamp(timer / 0.6, 0.25, 1) : 1;
  const pulse = 0.5 + 0.5 * Math.sin(time * 14);
  const ringR = player.radius + 15 + pulse * 1.8;

  ctx.save();
  ctx.translate(player.x, player.y);

  // 1. Soft golden-cyan energy aura halo
  const halo = ctx.createRadialGradient(0, 0, player.radius * 0.5, 0, 0, ringR + 8);
  halo.addColorStop(0, 'rgba(255, 209, 102, 0.16)');
  halo.addColorStop(0.65, 'rgba(72, 245, 255, 0.16)');
  halo.addColorStop(1, 'rgba(72, 245, 255, 0)');
  ctx.fillStyle = halo;
  ctx.globalAlpha = fade;
  ctx.beginPath();
  ctx.arc(0, 0, ringR + 8, 0, TWO_PI);
  ctx.fill();

  // 2. Crisp orbiting golden-cyan ring (counter-rotating dual arcs)
  ctx.lineCap = 'round';
  ctx.save();
  ctx.rotate(time * 3.8);
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 2.3;
  ctx.globalAlpha = (0.68 + pulse * 0.25) * fade;
  ctx.setLineDash([12, 8]);
  ctx.beginPath();
  ctx.arc(0, 0, ringR, 0, TWO_PI);
  ctx.stroke();
  ctx.restore();

  ctx.save();
  ctx.rotate(-time * 2.9);
  ctx.strokeStyle = '#48f5ff';
  ctx.lineWidth = 1.6;
  ctx.globalAlpha = (0.55 + pulse * 0.25) * fade;
  ctx.setLineDash([7, 13]);
  ctx.beginPath();
  ctx.arc(0, 0, ringR + 3.2, 0, TWO_PI);
  ctx.stroke();
  ctx.restore();
  ctx.setLineDash([]);

  // 3. Remaining empowered shot pips (1..3 glowing diamond arrowheads hovering gently above hero)
  const count = clamp(Math.round(shots), 1, 3);
  ctx.rotate(bodyAngle);
  const pipRadius = player.radius + 23.5;
  const spacing = 11.5;

  for (let i = 0; i < count; i++) {
    const offset = (i - (count - 1) / 2) * spacing;
    const bob = Math.sin(time * 7.5 + i * 1.35) * 2.2;
    const px = offset;
    const py = -pipRadius - bob + Math.abs(offset) * 0.14;

    ctx.save();
    ctx.translate(px, py);
    ctx.globalAlpha = (0.85 + pulse * 0.15) * fade;

    // Outer cyan glow halo
    ctx.fillStyle = 'rgba(72, 245, 255, 0.35)';
    ctx.beginPath();
    ctx.arc(0, 0, 5.8, 0, TWO_PI);
    ctx.fill();

    // Crisp diamond arrow pip pointing skyward
    ctx.beginPath();
    ctx.moveTo(0, -5.6);
    ctx.lineTo(3.8, 0.4);
    ctx.lineTo(0, 4.2);
    ctx.lineTo(-3.8, 0.4);
    ctx.closePath();
    ctx.fillStyle = '#ffd166';
    ctx.fill();
    ctx.strokeStyle = '#48f5ff';
    ctx.lineWidth = 1.25;
    ctx.stroke();

    // Bright starlight white core
    ctx.beginPath();
    ctx.moveTo(0, -2.8);
    ctx.lineTo(1.7, 0.3);
    ctx.lineTo(0, 2.0);
    ctx.lineTo(-1.7, 0.3);
    ctx.closePath();
    ctx.fillStyle = '#fff8d6';
    ctx.fill();
    ctx.restore();
  }

  ctx.restore();
}

function renderChromaticHaloAura(
  ctx: CanvasRenderingContext2D,
  player: PlayerState,
  time: number
): void {
  const baseHue = (time * 130) % 360;
  const pulse = 0.5 + 0.5 * Math.sin(time * 6.5);
  const haloR = player.radius + 9.5 + pulse * 1.6;

  ctx.save();
  ctx.translate(player.x, player.y);

  // 1. Soft radial prismatic shimmer aura behind hero
  const glowR = player.radius + 20;
  const auraGrad = ctx.createRadialGradient(0, 0, player.radius * 0.35, 0, 0, glowR);
  auraGrad.addColorStop(0, `hsla(${baseHue.toFixed(1)}, 95%, 68%, 0.30)`);
  auraGrad.addColorStop(0.55, `hsla(${((baseHue + 65) % 360).toFixed(1)}, 95%, 68%, 0.15)`);
  auraGrad.addColorStop(1, `hsla(${((baseHue + 130) % 360).toFixed(1)}, 95%, 68%, 0)`);
  ctx.fillStyle = auraGrad;
  ctx.beginPath();
  ctx.arc(0, 0, glowR, 0, TWO_PI);
  ctx.fill();

  // 2. Crisp dark-ink backing ring so prismatic arcs stay razor-sharp against bright backgrounds
  ctx.beginPath();
  ctx.arc(0, 0, haloR, 0, TWO_PI);
  ctx.strokeStyle = '#140c24';
  ctx.globalAlpha = 0.45;
  ctx.lineWidth = 4.2;
  ctx.stroke();

  // 3. Rotating multi-hue prismatic halo arcs
  ctx.save();
  ctx.rotate(time * 2.1);
  ctx.lineCap = 'round';
  for (let i = 0; i < 3; i++) {
    const startA = (i * TWO_PI) / 3;
    const segHue = (baseHue + i * 115) % 360;
    ctx.beginPath();
    ctx.arc(0, 0, haloR, startA + 0.12, startA + TWO_PI / 3 - 0.18);
    ctx.strokeStyle = `hsl(${segHue.toFixed(1)}, 95%, 68%)`;
    ctx.globalAlpha = 0.78 + pulse * 0.18;
    ctx.lineWidth = 2.3;
    ctx.stroke();
  }
  ctx.restore();

  // 4. Counter-rotating delicate starlight-gold filigree shimmer
  ctx.save();
  ctx.rotate(-time * 1.45);
  ctx.beginPath();
  ctx.arc(0, 0, haloR - 2.6, 0, TWO_PI);
  ctx.strokeStyle = '#fff3b0';
  ctx.globalAlpha = 0.45 + pulse * 0.2;
  ctx.lineWidth = 1.15;
  ctx.setLineDash([4, 8]);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  ctx.restore();
}

function renderChromaticStarMotes(
  ctx: CanvasRenderingContext2D,
  player: PlayerState,
  time: number
): void {
  const baseHue = (time * 130) % 360;
  const moteCount = 6;

  ctx.save();
  ctx.translate(player.x, player.y);

  for (let i = 0; i < moteCount; i++) {
    const orbitSpeed = 1.55 + (i % 3) * 0.42;
    const angle = time * orbitSpeed + (i * TWO_PI) / moteCount;
    const radialWave = Math.sin(time * (3.2 + i * 0.7) + i * 1.9) * 3.2;
    const dist = player.radius + 10.5 + (i % 2) * 5.2 + radialWave;
    const mx = Math.cos(angle) * dist;
    const my = Math.sin(angle) * dist;

    const twinkle = 0.35 + 0.65 * Math.pow(0.5 + 0.5 * Math.sin(time * (6.0 + i * 1.1) + i * 2.3), 1.4);
    const outerR = (2.6 + (i % 2) * 1.15) * (0.7 + twinkle * 0.45);
    const innerR = outerR * 0.36;
    const isGold = i % 2 === 1;
    const moteHue = (baseHue + i * 58) % 360;
    const fillColor = isGold ? '#ffd166' : `hsl(${moteHue.toFixed(1)}, 95%, 70%)`;

    ctx.save();
    ctx.translate(mx, my);
    ctx.rotate(time * 2.4 + i);
    ctx.globalAlpha = 0.45 + twinkle * 0.55;

    drawFourPointStar(ctx, 0, 0, outerR, innerR);
    ctx.strokeStyle = '#140c24';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.fillStyle = fillColor;
    ctx.fill();

    if (twinkle > 0.62) {
      ctx.fillStyle = '#fff9db';
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(0.85, outerR * 0.24), 0, TWO_PI);
      ctx.fill();
    }
    ctx.restore();
  }

  ctx.restore();
}

function renderStyleSupernovaBurst(
  ctx: CanvasRenderingContext2D,
  player: PlayerState,
  time: number
): void {
  const timer = player.styleBurstVisualTimer ?? 0;
  if (timer <= 0) return;

  const progress = clamp(1 - timer / 0.55, 0, 1);
  const eased = 1 - Math.pow(1 - progress, 2.5);
  const radius = 24 + (STYLE_BURST_RADIUS - 24) * eased;
  const fade = clamp(1 - Math.pow(progress, 1.45), 0, 1);
  if (fade <= 0.01) return;

  const bx = player.styleBurstX ?? player.x;
  const by = player.styleBurstY ?? player.y;

  ctx.save();
  ctx.translate(bx, by);

  // 1. Soft radiant shockwave rim wash
  const innerGradR = Math.max(4, radius * 0.58);
  const washGrad = ctx.createRadialGradient(0, 0, innerGradR, 0, 0, radius + 8);
  washGrad.addColorStop(0, 'rgba(255, 246, 194, 0)');
  washGrad.addColorStop(0.72, `rgba(255, 209, 102, ${(0.22 * fade).toFixed(3)})`);
  washGrad.addColorStop(0.92, `rgba(72, 245, 255, ${(0.16 * fade).toFixed(3)})`);
  washGrad.addColorStop(1, 'rgba(72, 245, 255, 0)');
  ctx.fillStyle = washGrad;
  ctx.beginPath();
  ctx.arc(0, 0, radius + 8, 0, TWO_PI);
  ctx.fill();

  // 2. 8 radial starburst rays expanding & fading smoothly
  ctx.save();
  ctx.rotate(time * 0.65);
  ctx.lineCap = 'round';
  const rayInner = Math.max(10, radius * 0.42);
  const rayOuter = radius + 11 * (1 - progress * 0.4);
  for (let i = 0; i < 8; i++) {
    const a = (i * TWO_PI) / 8;
    const isMajor = i % 2 === 0;
    const cos = Math.cos(a);
    const sin = Math.sin(a);
    const r0 = isMajor ? rayInner * 0.78 : rayInner * 1.08;
    const r1 = isMajor ? rayOuter : radius + 4;

    ctx.beginPath();
    ctx.moveTo(cos * r0, sin * r0);
    ctx.lineTo(cos * r1, sin * r1);
    ctx.strokeStyle = isMajor ? '#fff6c2' : '#ffd166';
    ctx.globalAlpha = fade * (isMajor ? 0.85 : 0.62);
    ctx.lineWidth = (isMajor ? 3.0 : 1.9) * (1 - progress * 0.35);
    ctx.stroke();

    if (isMajor) {
      ctx.fillStyle = '#fff6c2';
      ctx.globalAlpha = fade * 0.9;
      drawFourPointStar(
        ctx,
        cos * radius,
        sin * radius,
        7.5 * (1 - progress * 0.35),
        2.5 * (1 - progress * 0.35)
      );
      ctx.fill();
    }
  }
  ctx.restore();

  // 3. Outer cyan-gold shockwave crest
  ctx.beginPath();
  ctx.arc(0, 0, radius + 4.5, 0, TWO_PI);
  ctx.strokeStyle = '#48f5ff';
  ctx.globalAlpha = fade * 0.68;
  ctx.lineWidth = 3.2 * (1 - progress * 0.42);
  ctx.stroke();

  // 4. Primary blazing golden shockwave ring
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, TWO_PI);
  ctx.strokeStyle = '#ffd166';
  ctx.globalAlpha = fade * 0.94;
  ctx.lineWidth = 5.4 * (1 - progress * 0.45);
  ctx.stroke();

  // 5. Crisp incandescent solar-white core ring
  ctx.beginPath();
  ctx.arc(0, 0, Math.max(6, radius - 2.6), 0, TWO_PI);
  ctx.strokeStyle = '#fff6c2';
  ctx.globalAlpha = fade;
  ctx.lineWidth = 2.2 * (1 - progress * 0.4);
  ctx.stroke();

  ctx.restore();
}

function renderStyleStardustTrail(
  ctx: CanvasRenderingContext2D,
  player: PlayerState,
  styleRank: StyleRank,
  time: number,
  isChromatic: boolean
): void {
  if (styleRank === 'NONE' || player.scarfTrail.length < 2) return;

  const isS = styleRank === 'S';
  const airborneOrDashing = !player.grounded || player.dashTimer > 0;
  const boost = airborneOrDashing ? 1.38 : 1.0;
  const alphaScale = (isChromatic ? 0.72 : 1.0) * (airborneOrDashing ? 1.15 : 1.0);

  // Build extended trail points (elongate smoothly past tail tip when airborne/dashing)
  const pts: Array<{ x: number; y: number }> = player.scarfTrail.slice();
  const n = pts.length;
  if (n >= 2) {
    const tail = pts[n - 1];
    const prev = pts[n - 2];
    const dx = tail.x - prev.x;
    const dy = tail.y - prev.y;
    const segLen = Math.hypot(dx, dy);
    if (segLen > 0.5 && segLen < 64) {
      const extSteps = airborneOrDashing ? (isS ? 4 : 3) : isS ? 2 : 1;
      for (let s = 1; s <= extSteps; s++) {
        pts.push({
          x: tail.x + dx * s * 0.88,
          y: tail.y + dy * s * 0.88,
        });
      }
    }
  }

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const lastIdx = pts.length - 1;
  for (let i = 0; i < lastIdx; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    const segDist = Math.hypot(b.x - a.x, b.y - a.y);
    if (segDist > 120) continue; // Guard against portal teleports
    const frac = 1 - i / lastIdx;

    if (isS) {
      // S-Rank (超新星): Radiant solar-gold stardust ribbon (#fff6c2 -> #ffd166 -> #ff9f43)
      const outerW = Math.max(2.0, frac * 12.5 * boost);
      const midW = Math.max(1.4, frac * 7.6 * boost);

      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.strokeStyle = '#ff9f43';
      ctx.globalAlpha = clamp(frac * 0.34 * alphaScale, 0, 0.9);
      ctx.lineWidth = outerW;
      ctx.stroke();

      ctx.strokeStyle = frac > 0.45 ? '#ffd166' : '#ff9f43';
      ctx.globalAlpha = clamp(frac * 0.72 * alphaScale, 0, 0.95);
      ctx.lineWidth = midW;
      ctx.stroke();

      if (frac > 0.28) {
        ctx.strokeStyle = '#fff6c2';
        ctx.globalAlpha = clamp(frac * 0.85 * alphaScale, 0, 1);
        ctx.lineWidth = Math.max(1.1, midW * 0.38);
        ctx.stroke();
      }
    } else {
      // A-Rank (星流): Elongated cyan-gold stardust trail (#48f5ff -> #ffd166)
      const outerW = Math.max(1.6, frac * 9.8 * boost);
      const coreW = Math.max(1.0, frac * 4.8 * boost);

      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.strokeStyle = frac > 0.5 ? '#48f5ff' : '#ffd166';
      ctx.globalAlpha = clamp(frac * 0.3 * alphaScale, 0, 0.85);
      ctx.lineWidth = outerW;
      ctx.stroke();

      ctx.strokeStyle = frac > 0.35 ? '#48f5ff' : '#ffd166';
      ctx.globalAlpha = clamp(frac * 0.64 * alphaScale, 0, 0.9);
      ctx.lineWidth = coreW;
      ctx.stroke();

      if (frac > 0.45) {
        ctx.strokeStyle = '#fff8d6';
        ctx.globalAlpha = clamp(frac * 0.58 * alphaScale, 0, 0.9);
        ctx.lineWidth = Math.max(0.9, coreW * 0.36);
        ctx.stroke();
      }
    }
  }

  // Stardust diamond glints (A) / bright solar star motes (S) scattered cleanly along the ribbon
  const step = isS ? 2 : 3;
  for (let i = 1; i < pts.length; i += step) {
    const pt = pts[i];
    const prev = pts[i - 1];
    const dx = pt.x - prev.x;
    const dy = pt.y - prev.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 0.5 || dist > 120) continue;

    const frac = 1 - i / pts.length;
    const nx = -dy / dist;
    const ny = dx / dist;
    const side = i % 2 === 0 ? 1 : -1;
    const drift = side * (3.2 + (1 - frac) * 4.8) * Math.sin(time * 7 + i * 1.7);
    const gx = pt.x + nx * drift;
    const gy = pt.y + ny * drift;
    const twinkle = 0.45 + 0.55 * Math.sin(time * (isS ? 11 : 9) + i * 2.1);

    ctx.save();
    ctx.translate(gx, gy);
    ctx.rotate(time * (isS ? 3.2 : 2.2) + i);
    ctx.globalAlpha = clamp(frac * twinkle * alphaScale, 0, 0.95);

    if (isS) {
      const starR = (3.1 + frac * 2.1) * (airborneOrDashing ? 1.15 : 1);
      ctx.fillStyle = i % 4 === 1 ? '#fff6c2' : '#ffd166';
      drawFourPointStar(ctx, 0, 0, starR, starR * 0.34);
      ctx.fill();
    } else {
      const sz = (2.3 + frac * 1.5) * (airborneOrDashing ? 1.15 : 1);
      ctx.fillStyle = i % 2 === 0 ? '#48f5ff' : '#ffd166';
      ctx.beginPath();
      ctx.moveTo(0, -sz);
      ctx.lineTo(sz * 0.65, 0);
      ctx.lineTo(0, sz);
      ctx.lineTo(-sz * 0.65, 0);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  ctx.restore();
}

function renderStyleOrbitHalo(
  ctx: CanvasRenderingContext2D,
  player: PlayerState,
  styleRank: StyleRank,
  time: number,
  isChromatic: boolean
): void {
  if (styleRank === 'NONE') return;

  ctx.save();
  ctx.translate(player.x, player.y);

  if (styleRank === 'A') {
    // A-Rank (星流): Sleek rotating cyan-gold orbital ring + 2 orbiting star nodes
    const r = player.radius + 9;
    const baseAlpha = isChromatic ? 0.46 : 0.55;
    const spin = time * 2.35;

    ctx.lineCap = 'round';

    // Subtle dashed cyan orbital ring
    ctx.save();
    ctx.rotate(spin);
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, TWO_PI);
    ctx.strokeStyle = '#48f5ff';
    ctx.globalAlpha = baseAlpha;
    ctx.lineWidth = 1.75;
    ctx.setLineDash([8, 7]);
    ctx.stroke();
    ctx.setLineDash([]);

    // Twin sleek golden accent arcs riding opposite flanks
    ctx.strokeStyle = '#ffd166';
    ctx.globalAlpha = baseAlpha * 0.95;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, r, -0.42, 0.42);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, r, Math.PI - 0.42, Math.PI + 0.42);
    ctx.stroke();
    ctx.restore();

    // 2 small orbiting cyan-gold star nodes
    for (let i = 0; i < 2; i++) {
      const a = spin + i * Math.PI;
      const nx = Math.cos(a) * r;
      const ny = Math.sin(a) * r;
      const isCyan = i === 0;

      ctx.save();
      ctx.translate(nx, ny);
      ctx.rotate(-spin * 1.4);
      ctx.globalAlpha = isChromatic ? 0.72 : 0.86;
      ctx.fillStyle = isCyan ? '#48f5ff' : '#ffd166';
      drawFourPointStar(ctx, 0, 0, 3.8, 1.35);
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, 0, 1.05, 0, TWO_PI);
      ctx.fill();
      ctx.restore();
    }
  } else {
    // S-Rank (超新星): Radiant dual-ring pulsing golden starburst halo + 4 glowing star motes
    const pulse = 0.5 + 0.5 * Math.sin(time * 8.2);
    const rInner = player.radius + 11 + pulse * 1.0;
    const rOuter = player.radius + 16 + pulse * 1.4;
    const ringAlphaScale = isChromatic ? 0.78 : 1.0;

    // 1. Subtle warm solar radial glow behind hero
    const glowR = rOuter + 8;
    const glow = ctx.createRadialGradient(0, 0, player.radius * 0.4, 0, 0, glowR);
    glow.addColorStop(0, `rgba(255, 246, 194, ${(0.24 * ringAlphaScale).toFixed(3)})`);
    glow.addColorStop(0.55, `rgba(255, 209, 102, ${(0.15 * ringAlphaScale).toFixed(3)})`);
    glow.addColorStop(1, 'rgba(255, 159, 67, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, glowR, 0, TWO_PI);
    ctx.fill();

    ctx.lineCap = 'round';

    // 2. Inner rotating solar-gold ring (CW)
    ctx.save();
    ctx.rotate(time * 2.5);
    for (let i = 0; i < 4; i++) {
      const startA = (i * TWO_PI) / 4 + 0.14;
      const endA = startA + TWO_PI / 4 - 0.34;
      ctx.beginPath();
      ctx.arc(0, 0, rInner, startA, endA);
      ctx.strokeStyle = i % 2 === 0 ? '#ffd166' : '#fff6c2';
      ctx.globalAlpha = (0.62 + pulse * 0.22) * ringAlphaScale;
      ctx.lineWidth = 2.0;
      ctx.stroke();
    }
    ctx.restore();

    // 3. Outer counter-rotating radiant gold-amber starburst ring (CCW)
    ctx.save();
    ctx.rotate(-time * 1.85);
    ctx.beginPath();
    ctx.arc(0, 0, rOuter, 0, TWO_PI);
    ctx.strokeStyle = '#ff9f43';
    ctx.globalAlpha = (0.48 + pulse * 0.2) * ringAlphaScale;
    ctx.lineWidth = 1.55;
    ctx.setLineDash([10, 8]);
    ctx.stroke();
    ctx.setLineDash([]);

    // Delicate inner-outer solar highlight ticks
    ctx.strokeStyle = '#fff6c2';
    ctx.globalAlpha = (0.42 + pulse * 0.24) * ringAlphaScale;
    ctx.lineWidth = 1.3;
    for (let i = 0; i < 4; i++) {
      const a = (i * TWO_PI) / 4;
      const cos = Math.cos(a);
      const sin = Math.sin(a);
      ctx.beginPath();
      ctx.moveTo(cos * (rOuter - 2.6), sin * (rOuter - 2.6));
      ctx.lineTo(cos * (rOuter + 2.8), sin * (rOuter + 2.8));
      ctx.stroke();
    }
    ctx.restore();

    // 4. 4 glowing star motes counter-orbiting across the dual golden rings
    for (let i = 0; i < 4; i++) {
      const onOuter = i % 2 === 1;
      const orbitR = onOuter ? rOuter : rInner;
      const angle = (onOuter ? -time * 1.85 : time * 2.5) + (i * TWO_PI) / 4;
      const mx = Math.cos(angle) * orbitR;
      const my = Math.sin(angle) * orbitR;
      const twinkle = 0.72 + 0.28 * Math.sin(time * 10 + i * 1.7);
      const starR = (onOuter ? 4.4 : 3.8) * twinkle;

      ctx.save();
      ctx.translate(mx, my);
      ctx.rotate(time * 2.8 + i);

      ctx.fillStyle = 'rgba(255, 209, 102, 0.34)';
      ctx.globalAlpha = ringAlphaScale;
      ctx.beginPath();
      ctx.arc(0, 0, starR * 1.25, 0, TWO_PI);
      ctx.fill();

      ctx.fillStyle = onOuter ? '#fff6c2' : '#ffd166';
      ctx.globalAlpha = (0.84 + pulse * 0.16) * ringAlphaScale;
      drawFourPointStar(ctx, 0, 0, starR, starR * 0.34);
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, 0, 1.15, 0, TWO_PI);
      ctx.fill();
      ctx.restore();
    }
  }

  ctx.restore();
}

export function renderDownedBeacon(
  ctx: CanvasRenderingContext2D,
  player: PlayerState,
  label: string,
  accent: string,
  time: number
): void {
  const progress = clamp(player.reviveProgress ?? 0, 0, 1);
  const isRescuing = progress > 0.01;
  const pulse = 0.5 + 0.5 * Math.sin(time * (isRescuing ? 11 : 6.8));
  const wavePhase = (time * 0.95) % 1;
  const coreR = Math.max(12, player.radius + 1);
  const hexR = coreR + 11.5 + pulse * 1.8;
  const ringR = coreR + 17.5;

  ctx.save();
  ctx.translate(player.x, player.y);

  // 1. Dramatic pulsing golden / cyan radial SOS halo
  const haloR = ringR + 18 + pulse * 6;
  const haloGrad = ctx.createRadialGradient(0, 0, coreR * 0.35, 0, 0, haloR);
  if (isRescuing) {
    haloGrad.addColorStop(0, `rgba(46, 213, 115, ${(0.34 + pulse * 0.14).toFixed(3)})`);
    haloGrad.addColorStop(0.55, `rgba(255, 209, 102, ${(0.22 + pulse * 0.1).toFixed(3)})`);
    haloGrad.addColorStop(1, 'rgba(72, 245, 255, 0)');
  } else {
    haloGrad.addColorStop(0, `rgba(255, 209, 102, ${(0.34 + pulse * 0.16).toFixed(3)})`);
    haloGrad.addColorStop(0.55, `rgba(72, 245, 255, ${(0.2 + pulse * 0.1).toFixed(3)})`);
    haloGrad.addColorStop(1, 'rgba(72, 245, 255, 0)');
  }
  ctx.fillStyle = haloGrad;
  ctx.beginPath();
  ctx.arc(0, 0, haloR, 0, TWO_PI);
  ctx.fill();

  // Expanding SOS pulse ripple ring
  ctx.beginPath();
  ctx.arc(0, 0, coreR + 8 + wavePhase * 32, 0, TWO_PI);
  ctx.strokeStyle = isRescuing ? '#2ed573' : wavePhase < 0.5 ? '#ffd166' : '#48f5ff';
  ctx.globalAlpha = (1 - wavePhase) * 0.65;
  ctx.lineWidth = 2.4 * (1 - wavePhase * 0.5);
  ctx.stroke();
  ctx.globalAlpha = 1;

  // 2. Rotating broken hexagonal ring (6 detached golden/cyan shards)
  ctx.save();
  ctx.rotate(time * 1.45);
  ctx.lineCap = 'round';
  for (let i = 0; i < 6; i++) {
    const a0 = (i * TWO_PI) / 6;
    const a1 = ((i + 1) * TWO_PI) / 6;
    const x0 = Math.cos(a0) * hexR;
    const y0 = Math.sin(a0) * hexR;
    const x1 = Math.cos(a1) * hexR;
    const y1 = Math.sin(a1) * hexR;
    const sx = x0 + (x1 - x0) * 0.14;
    const sy = y0 + (y1 - y0) * 0.14;
    const ex = x0 + (x1 - x0) * 0.86;
    const ey = y0 + (y1 - y0) * 0.86;

    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(ex, ey);
    ctx.strokeStyle = '#140c24';
    ctx.lineWidth = 4.6;
    ctx.stroke();

    ctx.strokeStyle = isRescuing
      ? i % 2 === 0
        ? '#2ed573'
        : '#ffd166'
      : i % 2 === 0
        ? '#ffd166'
        : '#48f5ff';
    ctx.lineWidth = 2.4;
    ctx.stroke();
  }
  ctx.restore();

  // Counter-rotating inner dashed hex lattice
  ctx.save();
  drawRegularPolygon(ctx, 0, 0, hexR * 0.72, 6, -time * 1.9);
  ctx.strokeStyle = accent || '#48f5ff';
  ctx.globalAlpha = 0.55 + pulse * 0.25;
  ctx.lineWidth = 1.4;
  ctx.setLineDash([4, 4]);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  // 3. Dormant Star Core crystal orb
  ctx.beginPath();
  ctx.arc(0, 0, coreR * 0.82, 0, TWO_PI);
  ctx.fillStyle = '#120b22';
  ctx.fill();
  ctx.strokeStyle = isRescuing ? '#2ed573' : accent || '#ffd166';
  ctx.lineWidth = 2.4;
  ctx.stroke();

  // Pulsing inner 4-point dormant star core
  ctx.save();
  ctx.rotate(time * 2.2);
  ctx.fillStyle = isRescuing ? '#55efc4' : '#ffd166';
  drawFourPointStar(ctx, 0, 0, coreR * (0.58 + pulse * 0.14), coreR * 0.22);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  drawFourPointStar(ctx, 0, 0, coreR * 0.28, coreR * 0.11);
  ctx.fill();
  ctx.restore();

  // 4. Circular Rescue Progress Arc (0..1, bright #2ed573 -> #ffd166 thick arc)
  ctx.beginPath();
  ctx.arc(0, 0, ringR, 0, TWO_PI);
  ctx.strokeStyle = 'rgba(18, 12, 34, 0.72)';
  ctx.lineWidth = 5.4;
  ctx.stroke();

  if (isRescuing) {
    const startA = -Math.PI * 0.5;
    const endA = startA + progress * TWO_PI;
    const arcGrad = ctx.createLinearGradient(-ringR, -ringR, ringR, ringR);
    arcGrad.addColorStop(0, '#2ed573');
    arcGrad.addColorStop(0.55, '#7bed9f');
    arcGrad.addColorStop(1, '#ffd166');

    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, 0, ringR, startA, endA);
    ctx.strokeStyle = '#2ed573';
    ctx.globalAlpha = 0.35;
    ctx.lineWidth = 8.4;
    ctx.stroke();

    ctx.globalAlpha = 1;
    ctx.beginPath();
    ctx.arc(0, 0, ringR, startA, endA);
    ctx.strokeStyle = arcGrad;
    ctx.lineWidth = 4.4;
    ctx.stroke();

    // Glowing leading progress spark
    const tipX = Math.cos(endA) * ringR;
    const tipY = Math.sin(endA) * ringR;
    ctx.beginPath();
    ctx.arc(tipX, tipY, 3.6, 0, TWO_PI);
    ctx.fillStyle = '#fff9db';
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.arc(0, 0, ringR, 0, TWO_PI);
    ctx.strokeStyle = pulse > 0.5 ? 'rgba(255, 209, 102, 0.45)' : 'rgba(72, 245, 255, 0.38)';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([6, 6]);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // 5. Crisp upright floating tag above the beacon
  const tagText = isRescuing
    ? `✦ 救援中 ${Math.round(progress * 100)}%`
    : `🆘 ${label} 倒地 · 靠近救援`;
  const tagY = -(ringR + 18) - Math.sin(time * 5.2) * 2.2;

  ctx.font = '900 11px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif';
  const textW = ctx.measureText(tagText).width;
  const pillW = Math.max(82, textW + 16);
  const pillH = 20;

  traceRoundedRect(ctx, -pillW * 0.5, tagY - pillH * 0.5, pillW, pillH, pillH * 0.5);
  ctx.fillStyle = isRescuing ? 'rgba(10, 28, 22, 0.9)' : 'rgba(24, 10, 28, 0.9)';
  ctx.fill();
  ctx.strokeStyle = isRescuing
    ? '#2ed573'
    : pulse > 0.5
      ? '#ffd166'
      : '#ff5e7e';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  ctx.fillStyle = isRescuing ? '#d4ffea' : '#fff4c2';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(tagText, 0, tagY + 0.5);

  ctx.restore();
}

function renderRescueTether(
  ctx: CanvasRenderingContext2D,
  from: PlayerState,
  to: PlayerState,
  time: number
): void {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 4) return;

  const nx = -dy / dist;
  const ny = dx / dist;
  const pulse = 0.5 + 0.5 * Math.sin(time * 14);

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Soft golden-green outer glow beam
  const grad = ctx.createLinearGradient(from.x, from.y, to.x, to.y);
  grad.addColorStop(0, '#2ed573');
  grad.addColorStop(0.5, '#7bed9f');
  grad.addColorStop(1, '#ffd166');

  ctx.beginPath();
  ctx.moveTo(from.x, from.y);
  ctx.lineTo(to.x, to.y);
  ctx.strokeStyle = '#2ed573';
  ctx.globalAlpha = 0.28 + pulse * 0.14;
  ctx.lineWidth = 10 + pulse * 2.5;
  ctx.stroke();

  // Mid vivid golden-green tether core
  ctx.strokeStyle = grad;
  ctx.globalAlpha = 0.92;
  ctx.lineWidth = 3.8;
  ctx.stroke();

  // Crisp bright filament
  ctx.strokeStyle = '#fff9db';
  ctx.globalAlpha = 0.95;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Harmonic energy wave ribbon spiraling from rescuer -> downed ally
  const steps = clamp(Math.floor(dist / 10), 6, 18);
  ctx.beginPath();
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const env = Math.sin(u * Math.PI);
    const wave = Math.sin(u * Math.PI * 4 - time * 13) * 5.2 * env;
    const wx = from.x + dx * u + nx * wave;
    const wy = from.y + dy * u + ny * wave;
    if (i === 0) ctx.moveTo(wx, wy);
    else ctx.lineTo(wx, wy);
  }
  ctx.strokeStyle = '#ffd166';
  ctx.globalAlpha = 0.65;
  ctx.lineWidth = 1.8;
  ctx.stroke();

  // Animated flowing energy beads traveling from rescuer -> downed ally
  const beadCount = 5;
  for (let i = 0; i < beadCount; i++) {
    const u = (time * 1.45 + i / beadCount) % 1;
    const bx = from.x + dx * u;
    const by = from.y + dy * u;
    const beadSize = 2.6 + Math.sin(u * Math.PI) * 2.1;

    ctx.beginPath();
    ctx.arc(bx, by, beadSize + 2.4, 0, TWO_PI);
    ctx.fillStyle = i % 2 === 0 ? '#2ed573' : '#ffd166';
    ctx.globalAlpha = 0.42;
    ctx.fill();

    ctx.beginPath();
    ctx.arc(bx, by, beadSize, 0, TWO_PI);
    ctx.fillStyle = '#fff9db';
    ctx.globalAlpha = 1;
    ctx.fill();
  }

  ctx.restore();
}

function renderPartnerHeadBadge(
  ctx: CanvasRenderingContext2D,
  partner: CoopPartnerView
): void {
  const p = partner.player;
  const label = partner.label || (partner.slot === 1 ? 'P1 房主' : 'P2 队友');
  const accent = partner.slot === 1 ? '#ffd166' : '#48f5ff';
  const badgeY = p.y - (p.radius + 25);

  ctx.save();
  ctx.translate(p.x, badgeY);

  // Compact translucent pill
  ctx.font = '800 9.5px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif';
  const textW = ctx.measureText(label).width;
  const pillW = Math.max(44, textW + 12);
  const pillH = 14.5;

  traceRoundedRect(ctx, -pillW * 0.5, -pillH * 0.5, pillW, pillH, pillH * 0.5);
  ctx.fillStyle = 'rgba(12, 8, 26, 0.78)';
  ctx.fill();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 1.15;
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 0, 0.5);

  // Crisp micro HP + Shield bars directly beneath the pill
  const barW = Math.max(34, Math.min(46, pillW - 4));
  const barH = 3.2;
  const barX = -barW * 0.5;
  const hpY = pillH * 0.5 + 2.5;
  const hpRatio = clamp(partner.hp / Math.max(1, partner.maxHp), 0, 1);

  traceRoundedRect(ctx, barX, hpY, barW, barH, 1.6);
  ctx.fillStyle = 'rgba(10, 6, 20, 0.82)';
  ctx.fill();
  if (hpRatio > 0.005) {
    traceRoundedRect(ctx, barX, hpY, Math.max(2.5, barW * hpRatio), barH, 1.6);
    ctx.fillStyle = '#ff5e7e';
    ctx.fill();
  }

  if (partner.maxShield > 0) {
    const shY = hpY + barH + 1.4;
    const shRatio = clamp(partner.shield / Math.max(1, partner.maxShield), 0, 1);
    traceRoundedRect(ctx, barX, shY, barW, 2.5, 1.25);
    ctx.fillStyle = 'rgba(10, 6, 20, 0.82)';
    ctx.fill();
    if (shRatio > 0.005) {
      traceRoundedRect(ctx, barX, shY, Math.max(2.5, barW * shRatio), 2.5, 1.25);
      ctx.fillStyle = '#48f5ff';
      ctx.fill();
    }
  }

  ctx.restore();
}

export function renderCoopPartner(
  ctx: CanvasRenderingContext2D,
  level: LevelState,
  partner: CoopPartnerView,
  localPlayer: PlayerState,
  baseRun: RunState
): void {
  const partnerRunView: RunState = {
    ...baseRun,
    characterId: partner.characterId,
    chromaticSkin: partner.chromaticSkin,
    hp: partner.hp,
    maxHp: partner.maxHp,
    shield: partner.shield,
    maxShield: partner.maxShield,
    mp: partner.mp,
    maxMp: partner.maxMp,
    weapons: partner.weapons,
    activeWeaponIdx: partner.activeWeaponIdx,
  };

  const partnerDowned = Boolean(partner.downed || partner.player.downed);
  const localDowned = Boolean(localPlayer.downed);
  const dist = Math.hypot(
    localPlayer.x - partner.player.x,
    localPlayer.y - partner.player.y
  );
  const char = getCharacter(partner.characterId);
  const heroAccent = partner.chromaticSkin
    ? `hsl(${((level.timeElapsed * 130) % 360).toFixed(1)}, 95%, 68%)`
    : char.accentColor;

  if (partnerDowned) {
    if (!localDowned && !localPlayer.eaten && dist <= 105) {
      renderRescueTether(ctx, localPlayer, partner.player, level.timeElapsed);
    }
    const revProg = Math.max(
      partner.reviveProgress ?? 0,
      partner.player.reviveProgress ?? 0
    );
    const downedPlayer: PlayerState = {
      ...partner.player,
      downed: true,
      reviveProgress: revProg,
    };
    renderDownedBeacon(
      ctx,
      downedPlayer,
      partner.label || (partner.slot === 1 ? 'P1 房主' : 'P2 队友'),
      heroAccent,
      level.timeElapsed
    );
    return;
  }

  // Partner is alive: draw rescue tether if rescuing downed local player
  if (localDowned && !localPlayer.eaten && !partner.player.eaten && dist <= 105) {
    renderRescueTether(ctx, partner.player, localPlayer, level.timeElapsed);
  }

  renderPlayer(ctx, level, partner.player, partnerRunView, true);

  if (!partner.player.eaten) {
    renderPartnerHeadBadge(ctx, partner);
  }
}

export function renderPlayer(
  ctx: CanvasRenderingContext2D,
  level: LevelState,
  player: PlayerState,
  run: RunState,
  skipGlobalAccents = false
): void {
  const time = level.timeElapsed;

  // World-space S-Rank Supernova Shockwave Ring (expands around burst origin)
  renderStyleSupernovaBurst(ctx, player, time);

  if (player.eaten) return;

  const char = getCharacter(run.characterId);
  const styleRank = getStyleRank(player.styleEnergy);
  const isChromatic = Boolean(run.chromaticSkin);
  const chromaHue = (time * 130) % 360;
  const chromaColor = `hsl(${chromaHue.toFixed(1)}, 95%, 68%)`;
  const heroAccent = isChromatic ? chromaColor : char.accentColor;
  const heroEyeColor = isChromatic ? '#fff7d6' : char.eyeColor;

  // 2P Co-op: Downed player becomes a pulsing Star Core Dormant Beacon
  if (player.downed) {
    renderDownedBeacon(ctx, player, '已倒地', heroAccent, time);
    if (!skipGlobalAccents) {
      renderMathPatternProjectileAccents(ctx, level);
    }
    return;
  }

  // 0. Dash Afterimage Ghosts (rendered cleanly behind the player)
  renderDashGhosts(ctx, player, run.characterId, heroAccent);

  // 0.5 Star Orbit Style Rank (星轨连段) A/S Stardust Wake Trail
  if (styleRank !== 'NONE') {
    renderStyleStardustTrail(ctx, player, styleRank, time, isChromatic);
  }

  // 1. Scarf / Energy Ribbon Trail
  if (player.scarfTrail.length >= 2) {
    const isBlade = run.characterId === 'blade';
    const isZephyr = run.characterId === 'zephyr';
    const ribbonColor = isBlade ? '#ff5e7e' : char.accentColor;

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (let i = 0; i < player.scarfTrail.length - 1; i++) {
      const a = player.scarfTrail[i];
      const b = player.scarfTrail[i + 1];
      const frac = 1 - i / (player.scarfTrail.length - 1);
      const baseWidth = Math.max(1.5, frac * (isBlade ? 8.5 : isZephyr ? 6.6 : 5.6));

      if (isChromatic) {
        const segHue = (chromaHue + i * 26) % 360;
        // Crisp dark ink edge under iridescent scarf for clean figure-ground pop
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.strokeStyle = '#140c24';
        ctx.globalAlpha = frac * 0.55;
        ctx.lineWidth = baseWidth + 2.2;
        ctx.stroke();

        // Iridescent prismatic ribbon sweep
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.strokeStyle = `hsl(${segHue.toFixed(1)}, 95%, 68%)`;
        ctx.globalAlpha = frac * (isBlade ? 0.9 : 0.78);
        ctx.lineWidth = baseWidth;
        ctx.stroke();

        // Warm starlight-gold core filament along the leading portion of the scarf
        if (frac > 0.35) {
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.strokeStyle = '#fff3b0';
          ctx.globalAlpha = frac * 0.65;
          ctx.lineWidth = Math.max(1.0, baseWidth * 0.32);
          ctx.stroke();
        }
      } else {
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.strokeStyle = isZephyr && i % 2 === 1 ? '#ffd166' : ribbonColor;
        ctx.globalAlpha = frac * (isBlade ? 0.8 : isZephyr ? 0.66 : 0.48);
        ctx.lineWidth = baseWidth;
        ctx.stroke();
      }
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

  // 2.5 Gravitational Slingshot Wind-Cone / Motion Aura when player.slingshotTimer > 0!
  if (player.slingshotTimer > 0) {
    const frac = clamp(player.slingshotTimer / 1.4, 0, 1);
    const spd = Math.hypot(player.vx, player.vy);
    const moveAngle =
      spd > 20 ? Math.atan2(player.vy, player.vx) : Math.atan2(player.ny, player.nx);
    const pulse = 0.5 + 0.5 * Math.sin(time * 24);
    const coneStretch = clamp(spd / 320, 0.75, 1.35);

    ctx.save();
    ctx.translate(player.x, player.y);
    ctx.rotate(moveAngle);

    // Translucent cyan slipstream cone fill
    const coneGrad = ctx.createLinearGradient(22 * coneStretch, 0, -30 * coneStretch, 0);
    coneGrad.addColorStop(0, 'rgba(255, 255, 255, 0.42)');
    coneGrad.addColorStop(0.45, 'rgba(0, 245, 212, 0.24)');
    coneGrad.addColorStop(1, 'rgba(116, 242, 255, 0)');
    ctx.fillStyle = coneGrad;
    ctx.globalAlpha = 0.45 + frac * 0.55;
    ctx.beginPath();
    ctx.moveTo(22 * coneStretch, 0);
    ctx.quadraticCurveTo(6 * coneStretch, -21, -28 * coneStretch, -16);
    ctx.lineTo(-14 * coneStretch, 0);
    ctx.lineTo(-28 * coneStretch, 16);
    ctx.quadraticCurveTo(6 * coneStretch, 21, 22 * coneStretch, 0);
    ctx.closePath();
    ctx.fill();

    // Outer cyan Mach bow-shock arc
    ctx.strokeStyle = '#00f5d4';
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-20 * coneStretch, -19);
    ctx.quadraticCurveTo(10 * coneStretch, -17, 23 * coneStretch, 0);
    ctx.quadraticCurveTo(10 * coneStretch, 17, -20 * coneStretch, 19);
    ctx.stroke();

    // Crisp bright white inner shock edge
    ctx.strokeStyle = '#ffffff';
    ctx.globalAlpha = (0.65 + pulse * 0.35) * (0.4 + frac * 0.6);
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-8 * coneStretch, -13);
    ctx.quadraticCurveTo(12 * coneStretch, -10, 21 * coneStretch, 0);
    ctx.quadraticCurveTo(12 * coneStretch, 10, -8 * coneStretch, 13);
    ctx.stroke();

    // Trailing aerodynamic speed-streaks
    ctx.strokeStyle = '#a8f9ff';
    ctx.lineWidth = 1.4;
    for (let i = -1; i <= 1; i++) {
      const sy = i * 11;
      const offset = ((time * 90 + (i + 2) * 11) % 18);
      const x1 = -12 * coneStretch - offset;
      const x2 = x1 - (12 + (i === 0 ? 6 : 0)) * coneStretch;
      ctx.globalAlpha = (0.35 + frac * 0.45) * (1 - offset / 18);
      ctx.beginPath();
      ctx.moveTo(x1, sy);
      ctx.lineTo(x2, sy);
      ctx.stroke();
    }

    // Charged piercing shot glint at cone nose (slingshotAce talent!)
    if (player.slingshotShotReady) {
      ctx.globalAlpha = 0.95;
      ctx.fillStyle = '#fff3b0';
      drawFourPointStar(ctx, 23 * coneStretch, 0, 6.2 + pulse * 1.5, 2.0);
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

  // 4.5 Active Dash Invulnerability Aura & Directional Wind Streaks
  if (player.dashTimer > 0) {
    renderDashAura(ctx, player, heroAccent, time);
  }

  // 4.8 Chromatic Prismatic Skin (星耀炫彩) Shimmering Halo Aura behind hero
  if (isChromatic) {
    renderChromaticHaloAura(ctx, player, time);
  }

  // 4.9 Star Orbit Style Rank (星轨连段) A/S Orbital Ring & Golden Starburst Halo
  if (styleRank !== 'NONE') {
    renderStyleOrbitHalo(ctx, player, styleRank, time, isChromatic);
  }

  // 5. Player Silhouette Body
  const blinkAlpha =
    player.dashTimer > 0
      ? 1
      : player.invulnTimer > 0 && Math.floor(time * 24) % 2 === 0
        ? 0.45
        : 1;
  const bodyAngle = normalAngle(player.nx, player.ny);

  ctx.save();
  ctx.translate(player.x, player.y);
  ctx.rotate(bodyAngle);
  ctx.globalAlpha = blinkAlpha;

  ctx.translate(0, player.radius);
  ctx.scale(player.squashX, player.squashY);
  ctx.translate(0, -player.radius);

  drawCharacterSilhouette(ctx, run.characterId, heroAccent, heroEyeColor, player, time);

  // Subtle frost chill sheen if chilled
  if (player.chillTimer > 0) {
    ctx.beginPath();
    ctx.arc(0, -2, player.radius + 2, 0, TWO_PI);
    ctx.fillStyle = 'rgba(116, 242, 255, 0.25)';
    ctx.fill();
  }

  ctx.restore();

  // 5.5 Held Active Weapon rendered in the hero's hands
  renderHeldWeapon(ctx, level, player, run, blinkAlpha, bodyAngle, heroAccent);

  // 6. Energy Shield & Aegis Hex Barrier
  renderPlayerShields(ctx, player, run, time);

  // 6.2 Chromatic Prismatic Skin (星耀炫彩) Twinkling Rainbow-Gold Star Motes
  if (isChromatic) {
    renderChromaticStarMotes(ctx, player, time);
  }

  // 6.5 Zephyr Ranger Empowered Attack Ring & Remaining Shot Pips (1..3)
  renderZephyrEmpoweredAura(ctx, player, time, bodyAngle);

  // 7. Crisp parametric math-function enemy projectile silhouettes & trails
  if (!skipGlobalAccents) {
    renderMathPatternProjectileAccents(ctx, level);
  }
}

function renderMathPatternProjectileAccent(
  ctx: CanvasRenderingContext2D,
  p: Projectile,
  time: number
): void {
  const pat = p.pattern;
  if (!pat) return;
  const fade = clamp(p.life / 0.26, 0, 1);
  if (fade <= 0.01) return;

  const r = Math.max(5.5, p.radius);
  const pt = p.patternTime ?? time;
  const velAngle = Math.atan2(p.vy, p.vx);

  // Accent palette paired with hostile crimson-orange core for ultra-crisp figure-ground readability
  let accent = '#ffd166';
  let secondary = '#fff7cc';
  if (pat === 'sine') {
    accent = '#ff9ff3';
    secondary = '#ffe3fb';
  } else if (pat === 'spiral') {
    accent = '#c77dff';
    secondary = '#f1d6ff';
  } else if (pat === 'accel') {
    accent = '#ffd166';
    secondary = '#ffffff';
  } else if (pat === 'curve') {
    accent = '#74f2ff';
    secondary = '#e0fcff';
  } else if (pat === 'pulse') {
    accent = '#ffbe76';
    secondary = '#fff9db';
  } else if (pat === 'flower') {
    accent = '#ff6b9d';
    secondary = '#ffe5f0';
  }

  // Subtle crisp mathematical spline thread along projectile trail
  if (p.trail.length >= 2) {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(p.trail[0].x, p.trail[0].y);
    for (let i = 1; i < p.trail.length; i++) {
      ctx.lineTo(p.trail[i].x, p.trail[i].y);
    }
    ctx.lineTo(p.x, p.y);
    ctx.strokeStyle = accent;
    ctx.globalAlpha = 0.42 * fade;
    ctx.lineWidth = Math.max(1.8, r * 0.42);
    ctx.stroke();

    ctx.strokeStyle = secondary;
    ctx.globalAlpha = 0.55 * fade;
    ctx.lineWidth = 1.0;
    ctx.stroke();
    ctx.restore();
  }

  // Distinct geometric silhouette framing each parametric bullet pattern
  ctx.save();
  ctx.translate(p.x, p.y);
  if (fade < 1) {
    const sc = 0.35 + 0.65 * fade;
    ctx.globalAlpha = fade;
    ctx.scale(sc, sc);
  }

  if (pat === 'sine') {
    // Sleek twin-wing diamond wave fins oriented along travel vector
    ctx.rotate(velAngle);
    const wingSpan = r + 5.8 + Math.sin(pt * 14 + p.id) * 1.4;
    ctx.beginPath();
    ctx.moveTo(r + 5.2, 0);
    ctx.lineTo(-1.5, -wingSpan);
    ctx.lineTo(-r - 3.6, 0);
    ctx.lineTo(-1.5, wingSpan);
    ctx.closePath();
    ctx.fillStyle = accent;
    ctx.fill();
    ctx.strokeStyle = '#12081a';
    ctx.lineWidth = 2.0;
    ctx.stroke();

    // Inner luminous wave crest chevron
    ctx.strokeStyle = secondary;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-2, -wingSpan * 0.72);
    ctx.lineTo(r + 3.0, 0);
    ctx.lineTo(-2, wingSpan * 0.72);
    ctx.stroke();
  } else if (pat === 'spiral') {
    // Spinning 3-blade galactic pinwheel vanes
    ctx.rotate(pt * 8.5 + p.id);
    const outer = r + 6.4;
    for (let i = 0; i < 3; i++) {
      const a = (i * TWO_PI) / 3;
      ctx.save();
      ctx.rotate(a);
      ctx.beginPath();
      ctx.moveTo(r * 0.4, -2.2);
      ctx.quadraticCurveTo(outer * 0.85, -5.8, outer, 1.5);
      ctx.quadraticCurveTo(outer * 0.65, 2.5, r * 0.35, 2.4);
      ctx.closePath();
      ctx.fillStyle = accent;
      ctx.fill();
      ctx.strokeStyle = '#12081a';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.restore();
    }
    ctx.beginPath();
    ctx.arc(0, 0, r + 3.2, 0, TWO_PI);
    ctx.strokeStyle = secondary;
    ctx.globalAlpha = 0.62;
    ctx.lineWidth = 1.2;
    ctx.setLineDash([4, 4]);
    ctx.stroke();
    ctx.setLineDash([]);
  } else if (pat === 'accel') {
    // High-speed swept delta spear-diamond with blazing afterburner tail
    ctx.rotate(velAngle);
    const tip = r + 9.2;
    const tail = -(r + 6.8);
    ctx.beginPath();
    ctx.moveTo(tip, 0);
    ctx.lineTo(-r * 0.25, -(r + 4.4));
    ctx.lineTo(tail * 0.55, 0);
    ctx.lineTo(-r * 0.25, r + 4.4);
    ctx.closePath();
    ctx.fillStyle = accent;
    ctx.fill();
    ctx.strokeStyle = '#12081a';
    ctx.lineWidth = 2.0;
    ctx.stroke();

    // Bright piercing nose edge + speed chevron
    ctx.strokeStyle = secondary;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(tail, -r * 0.65);
    ctx.lineTo(tail + 4.5, 0);
    ctx.lineTo(tail, r * 0.65);
    ctx.stroke();
  } else if (pat === 'curve') {
    // Sweeping luminous lunar crescent scythe hugging velocity heading
    ctx.rotate(velAngle);
    const cr = r + 5.6;
    ctx.beginPath();
    ctx.arc(1.5, 0, cr, -Math.PI * 0.62, Math.PI * 0.62);
    ctx.quadraticCurveTo(cr * 0.35, 0, 1.5 + Math.cos(-Math.PI * 0.62) * cr, Math.sin(-Math.PI * 0.62) * cr);
    ctx.closePath();
    ctx.fillStyle = accent;
    ctx.fill();
    ctx.strokeStyle = '#12081a';
    ctx.lineWidth = 1.9;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(1.5, 0, cr - 1.5, -Math.PI * 0.48, Math.PI * 0.48);
    ctx.strokeStyle = secondary;
    ctx.lineWidth = 1.5;
    ctx.stroke();
  } else if (pat === 'pulse') {
    // Harmonic rhythmic shockwave halo + 4 cardinal pulse ticks
    const beat = 0.5 + 0.5 * Math.sin(pt * (p.patternFreq ?? 7.5) + (p.patternPhase ?? 0));
    const haloR = r + 3.2 + beat * 4.8;

    drawRegularPolygon(ctx, 0, 0, haloR, 8, pt * 2.2);
    ctx.fillStyle = `${accent}30`;
    ctx.fill();
    ctx.strokeStyle = '#12081a';
    ctx.lineWidth = 2.8;
    ctx.stroke();
    ctx.strokeStyle = beat > 0.6 ? secondary : accent;
    ctx.lineWidth = 1.5;
    ctx.stroke();
  } else if (pat === 'flower') {
    // Symmetrical 5-petal star-blossom crystal silhouette
    ctx.rotate(pt * 3.4 + p.id);
    const petals = 5;
    const petalR = r + 6.5;
    ctx.beginPath();
    for (let i = 0; i < petals; i++) {
      const a = (i * TWO_PI) / petals;
      const aNext = ((i + 0.5) * TWO_PI) / petals;
      const tipX = Math.cos(a) * petalR;
      const tipY = Math.sin(a) * petalR;
      const valleyX = Math.cos(aNext) * (r + 1.0);
      const valleyY = Math.sin(aNext) * (r + 1.0);
      const ctrl1X = Math.cos(a - 0.28) * (petalR * 0.85);
      const ctrl1Y = Math.sin(a - 0.28) * (petalR * 0.85);
      const ctrl2X = Math.cos(a + 0.28) * (petalR * 0.85);
      const ctrl2Y = Math.sin(a + 0.28) * (petalR * 0.85);
      if (i === 0) {
        const prevValleyA = ((petals - 0.5) * TWO_PI) / petals;
        ctx.moveTo(Math.cos(prevValleyA) * (r + 1.0), Math.sin(prevValleyA) * (r + 1.0));
      }
      ctx.quadraticCurveTo(ctrl1X, ctrl1Y, tipX, tipY);
      ctx.quadraticCurveTo(ctrl2X, ctrl2Y, valleyX, valleyY);
    }
    ctx.closePath();
    ctx.fillStyle = accent;
    ctx.fill();
    ctx.strokeStyle = '#12081a';
    ctx.lineWidth = 1.8;
    ctx.stroke();

    // Crisp bright star-petal glint tips
    ctx.fillStyle = secondary;
    for (let i = 0; i < petals; i++) {
      const a = (i * TWO_PI) / petals;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * (petalR - 2.2), Math.sin(a) * (petalR - 2.2), 1.35, 0, TWO_PI);
      ctx.fill();
    }
  }

  ctx.restore();
}

function renderMathPatternProjectileAccents(
  ctx: CanvasRenderingContext2D,
  level: LevelState
): void {
  const time = level.timeElapsed;
  for (const p of level.projectiles) {
    if (p.dead || p.life <= 0 || p.fromPlayer || !p.pattern) continue;
    renderMathPatternProjectileAccent(ctx, p, time);
  }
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
    case 'twin_seraphs':
      return '#ffd166';
    case 'prism_weaver':
      return '#00f5d4';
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

  if (m.bossId === 'twin_seraphs') {
    // TWIN SERAPHS (双子星灵): Central celestial astrolabe / eclipse core with golden-solar & azure-lunar split halo
    const spin = time * (m.bossPhase === 2 ? 1.55 : 0.78);
    const pulse = 0.5 + 0.5 * Math.sin(time * 5.4);

    ctx.save();
    ctx.translate(0, -12);

    // Split golden-solar (right) & azure-lunar (left) outer celestial halo ring
    ctx.save();
    ctx.rotate(spin * 0.45);
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, 0, 42, -Math.PI * 0.5, Math.PI * 0.5);
    ctx.strokeStyle = '#ffd166';
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, 42, Math.PI * 0.5, Math.PI * 1.5);
    ctx.strokeStyle = '#74f2ff';
    ctx.stroke();

    // Solar rays on golden half
    ctx.strokeStyle = '#ff9f43';
    ctx.lineWidth = 1.9;
    for (let i = -3; i <= 3; i++) {
      const a = (i * Math.PI) / 8;
      const r0 = 44;
      const r1 = i % 2 === 0 ? 52 + pulse * 2.5 : 48.5;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
      ctx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1);
      ctx.stroke();
    }

    // Lunar star motes on azure half
    ctx.fillStyle = '#c77dff';
    for (let i = -2; i <= 2; i++) {
      const a = Math.PI + (i * Math.PI) / 6;
      drawFourPointStar(ctx, Math.cos(a) * 47.5, Math.sin(a) * 47.5, 3.8, 1.4);
      ctx.fill();
    }
    ctx.restore();

    // Twin tilted astrolabe gimbal ellipses
    ctx.save();
    ctx.rotate(0.55 + spin * 0.65);
    ctx.beginPath();
    ctx.ellipse(0, 0, 45, 16, 0, 0, TWO_PI);
    ctx.strokeStyle = 'rgba(255, 209, 102, 0.58)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.rotate(-0.55 - spin * 0.65);
    ctx.beginPath();
    ctx.ellipse(0, 0, 45, 16, 0, 0, TWO_PI);
    ctx.strokeStyle = 'rgba(116, 242, 255, 0.58)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.restore();

    // Sweeping twin seraph wing-crests flanking the crown
    // Right solar wing
    ctx.beginPath();
    ctx.moveTo(18, -8);
    ctx.quadraticCurveTo(38, -28, 44, -10);
    ctx.quadraticCurveTo(34, -4, 24, 4);
    ctx.closePath();
    ctx.fillStyle = '#2b180d';
    ctx.fill();
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 2.0;
    ctx.stroke();

    // Left lunar wing
    ctx.beginPath();
    ctx.moveTo(-18, -8);
    ctx.quadraticCurveTo(-38, -28, -44, -10);
    ctx.quadraticCurveTo(-34, -4, -24, 4);
    ctx.closePath();
    ctx.fillStyle = '#121833';
    ctx.fill();
    ctx.strokeStyle = '#74f2ff';
    ctx.lineWidth = 2.0;
    ctx.stroke();

    // Floating central eclipse diadem above crown
    ctx.beginPath();
    ctx.arc(0, -32, 9.5, 0, TWO_PI);
    ctx.fillStyle = '#10081c';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, -32, 9.5, -Math.PI * 0.5, Math.PI * 0.5);
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 2.4;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, -32, 9.5, Math.PI * 0.5, Math.PI * 1.5);
    ctx.strokeStyle = '#74f2ff';
    ctx.lineWidth = 2.4;
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    drawFourPointStar(ctx, 0, -32, 4.8 + pulse * 1.1, 1.6);
    ctx.fill();

    ctx.restore();
  } else if (m.bossId === 'prism_weaver') {
    // PRISM WEAVER (棱镜织网者): Rotating refractive halo + floating crystal crown spires
    const subA = m.bossSubAngle ?? time * 1.5;
    const pulse = 0.5 + 0.5 * Math.sin(time * 6.4);

    ctx.save();
    ctx.translate(0, -8);

    // Outer chromatic hexagonal prism frame
    ctx.save();
    ctx.rotate(subA * 0.5);
    drawRegularPolygon(ctx, 0, 0, 42 + pulse * 2.5, 6, 0);
    ctx.strokeStyle = '#00f5d4';
    ctx.globalAlpha = 0.62;
    ctx.lineWidth = 2.0;
    ctx.stroke();

    // Counter-rotating magenta inner triangle lattice
    ctx.rotate(-subA * 1.1);
    drawRegularPolygon(ctx, 0, 0, 36, 3, -Math.PI / 2);
    ctx.strokeStyle = '#ff3ea5';
    ctx.globalAlpha = 0.58;
    ctx.lineWidth = 1.8;
    ctx.stroke();

    drawRegularPolygon(ctx, 0, 0, 36, 3, Math.PI / 2);
    ctx.strokeStyle = '#ffd166';
    ctx.globalAlpha = 0.52;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();

    // Crown crystal prism spire
    ctx.beginPath();
    ctx.moveTo(0, -49 - pulse * 2);
    ctx.lineTo(10, -33);
    ctx.lineTo(0, -27);
    ctx.lineTo(-10, -33);
    ctx.closePath();
    ctx.fillStyle = '#00f5d4';
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, -49 - pulse * 2);
    ctx.lineTo(10, -33);
    ctx.lineTo(0, -27);
    ctx.closePath();
    ctx.fillStyle = 'rgba(255, 62, 165, 0.55)';
    ctx.fill();

    ctx.restore();
  } else if (m.bossId === 'frost_whale') {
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

function renderMonsterBody(
  ctx: CanvasRenderingContext2D,
  m: Monster,
  player: PlayerState,
  palette: BiomePalette,
  time: number
): void {
  const isFreeFloat = Boolean(m.isBoss && m.bossFreeFloat);
  const vx = m.bossVx ?? 0;
  const rot = isFreeFloat
    ? clamp(vx * 0.0008, -0.25, 0.25)
    : normalAngle(m.nx, m.ny);
  const floatBobY =
    isFreeFloat && !m.fed
      ? Math.sin(time * 3.8 + (m.bossPhase === 2 ? 1.4 : 0)) * 6.5
      : 0;
  const renderY = m.y + floatBobY;
  const scale = m.isBoss ? 1.4 : 1.0;
  const accent = getBossThemeColor(m, palette);

  const chompWave = m.chompAnim > 0 ? Math.sin(m.chompAnim * Math.PI * 2.5) * m.chompAnim : 0;
  const breath = Math.sin(time * (m.isBoss && m.bossPhase === 2 ? 6.2 : 3.4)) * 0.035;
  const sx = (1 + chompWave * 0.24 + breath) * scale;
  const sy = (1 - chompWave * 0.2 - breath) * scale;

  const dx = player.x - m.x;
  const dy = player.y - renderY;
  const cos = Math.cos(-rot);
  const sin = Math.sin(-rot);
  const localPx = dx * cos - dy * sin;
  const localPy = dx * sin + dy * cos;

  ctx.save();
  ctx.translate(m.x, renderY);
  ctx.rotate(rot);

  ctx.translate(0, 14 * scale);
  ctx.scale(sx, sy);
  ctx.translate(0, -14 * scale);

  // Ethereal levitation thruster rings & cosmic under-glow for free-floating bosses
  if (isFreeFloat && !m.fed) {
    const hoverPulse = 0.5 + 0.5 * Math.sin(time * 7.2);
    const thrusterGrad = ctx.createRadialGradient(0, 22, 3, 0, 26, 36);
    thrusterGrad.addColorStop(0, `${accent}78`);
    thrusterGrad.addColorStop(0.5, `${accent}26`);
    thrusterGrad.addColorStop(1, `${accent}00`);
    ctx.fillStyle = thrusterGrad;
    ctx.beginPath();
    ctx.ellipse(0, 25, 34, 15, 0, 0, TWO_PI);
    ctx.fill();

    // 3 gently descending, fading antigravity pulse rings beneath the hovering boss
    for (let i = 0; i < 3; i++) {
      const phase = (time * 1.45 + i / 3) % 1;
      const ry = 21 + phase * 22;
      const rx = (23 - phase * 11) * (0.94 + hoverPulse * 0.08);
      const rry = Math.max(2.2, rx * 0.28);
      const alpha = (1 - phase) * 0.72;
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(0, ry, rx, rry, 0, 0, TWO_PI);
      ctx.strokeStyle = i === 0 ? '#ffffff' : accent;
      ctx.globalAlpha = alpha;
      ctx.lineWidth = 2.0 - phase * 0.9;
      ctx.stroke();
      ctx.restore();
    }

    // Swooping / flaring thruster plume below core
    if (m.bossMoveState === 'swoop' || m.bossMoveState === 'swoop_telegraph') {
      const flare = 0.7 + 0.3 * Math.sin(time * 24);
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(-14, 18);
      ctx.quadraticCurveTo(0, 42 + flare * 12, 14, 18);
      ctx.closePath();
      ctx.fillStyle = `${accent}55`;
      ctx.fill();
      ctx.restore();
    }
  }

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

  // Special custom geometric crystal body for PRISM WEAVER (棱镜织网者)
  if (m.isBoss && m.bossId === 'prism_weaver') {
    const subA = m.bossSubAngle ?? time * 1.6;
    const pulse = 0.5 + 0.5 * Math.sin(time * 7.5);
    const bodySpin = Math.sin(subA * 0.7) * 0.14;

    ctx.save();
    ctx.translate(0, -6);
    ctx.rotate(bodySpin);

    // Outer multi-faceted crystal octahedron silhouette
    const topY = -30;
    const botY = 26;
    const midX = 29;
    const upperX = 19;
    const upperY = -13;
    const lowerX = 19;
    const lowerY = 11;

    ctx.beginPath();
    ctx.moveTo(0, topY);
    ctx.lineTo(upperX, upperY);
    ctx.lineTo(midX, 0);
    ctx.lineTo(lowerX, lowerY);
    ctx.lineTo(0, botY);
    ctx.lineTo(-lowerX, lowerY);
    ctx.lineTo(-midX, 0);
    ctx.lineTo(-upperX, upperY);
    ctx.closePath();
    ctx.fillStyle = '#130b29';
    ctx.fill();

    // Refractive inner facets (cyan, magenta, gold) shifting subtly with subAngle
    const shimmer = 0.45 + 0.28 * Math.sin(subA * 1.4);

    // Top-left cyan facet
    ctx.beginPath();
    ctx.moveTo(0, topY);
    ctx.lineTo(0, 0);
    ctx.lineTo(-midX, 0);
    ctx.lineTo(-upperX, upperY);
    ctx.closePath();
    ctx.fillStyle = `rgba(0, 245, 212, ${0.28 + shimmer * 0.25})`;
    ctx.fill();

    // Top-right magenta facet
    ctx.beginPath();
    ctx.moveTo(0, topY);
    ctx.lineTo(upperX, upperY);
    ctx.lineTo(midX, 0);
    ctx.lineTo(0, 0);
    ctx.closePath();
    ctx.fillStyle = `rgba(255, 62, 165, ${0.26 + (1 - shimmer) * 0.26})`;
    ctx.fill();

    // Bottom-left gold-magenta facet
    ctx.beginPath();
    ctx.moveTo(0, botY);
    ctx.lineTo(-lowerX, lowerY);
    ctx.lineTo(-midX, 0);
    ctx.lineTo(0, 0);
    ctx.closePath();
    ctx.fillStyle = `rgba(255, 209, 102, ${0.22 + (1 - shimmer) * 0.22})`;
    ctx.fill();

    // Bottom-right cyan-violet facet
    ctx.beginPath();
    ctx.moveTo(0, botY);
    ctx.lineTo(0, 0);
    ctx.lineTo(midX, 0);
    ctx.lineTo(lowerX, lowerY);
    ctx.closePath();
    ctx.fillStyle = `rgba(116, 242, 255, ${0.24 + shimmer * 0.22})`;
    ctx.fill();

    // Internal octahedral wireframe crystal ridges
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(0, topY);
    ctx.lineTo(0, botY);
    ctx.moveTo(-midX, 0);
    ctx.lineTo(midX, 0);
    ctx.moveTo(-upperX, upperY);
    ctx.lineTo(lowerX, lowerY);
    ctx.moveTo(upperX, upperY);
    ctx.lineTo(-lowerX, lowerY);
    ctx.stroke();

    // Bold prism outer rim
    ctx.beginPath();
    ctx.moveTo(0, topY);
    ctx.lineTo(upperX, upperY);
    ctx.lineTo(midX, 0);
    ctx.lineTo(lowerX, lowerY);
    ctx.lineTo(0, botY);
    ctx.lineTo(-lowerX, lowerY);
    ctx.lineTo(-midX, 0);
    ctx.lineTo(-upperX, upperY);
    ctx.closePath();
    ctx.strokeStyle = m.vulnerable ? '#ffd166' : m.bossPhase === 2 ? '#ff3ea5' : '#00f5d4';
    ctx.lineWidth = 2.6;
    ctx.stroke();

    // Glowing geometric eye at center
    if (m.fed) {
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = 2.8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, 2, 10, Math.PI + 0.3, -0.3);
      ctx.stroke();
    } else {
      // Diamond eye socket
      ctx.beginPath();
      ctx.moveTo(0, -11);
      ctx.lineTo(14.5, 0);
      ctx.lineTo(0, 11);
      ctx.lineTo(-14.5, 0);
      ctx.closePath();
      ctx.fillStyle = '#090414';
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.0;
      ctx.stroke();

      // Tracking chromatic geometric iris
      const ed = Math.hypot(localPx, localPy + 6) || 1;
      const ix = (localPx / ed) * 3.8;
      const iy = ((localPy + 6) / ed) * 2.6;

      drawRegularPolygon(ctx, ix, iy, 6.2 + pulse * 0.9, 6, subA * 1.4);
      ctx.fillStyle = m.bossPhase === 2 || bossTelegraph > 0.4 ? '#ff3ea5' : '#00f5d4';
      ctx.fill();
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = 1.4;
      ctx.stroke();

      // Slit diamond pupil
      ctx.beginPath();
      ctx.moveTo(ix, iy - 4.2);
      ctx.lineTo(ix + 2.2, iy);
      ctx.lineTo(ix, iy + 4.2);
      ctx.lineTo(ix - 2.2, iy);
      ctx.closePath();
      ctx.fillStyle = '#ffffff';
      ctx.fill();

      // Vulnerable golden prism execution aperture below center eye
      if (m.vulnerable) {
        const apOpen = clamp(m.mouthOpen, 0.35, 1);
        ctx.beginPath();
        ctx.moveTo(-11, 14);
        ctx.lineTo(0, 14 + apOpen * 11);
        ctx.lineTo(11, 14);
        ctx.lineTo(0, 14 - apOpen * 4);
        ctx.closePath();
        ctx.fillStyle = '#ffd166';
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }
    }

    ctx.restore();
    ctx.restore();
    return;
  }

  // Iconic bold dark silhouetted Monster body
  ctx.beginPath();
  ctx.moveTo(-28, 18);
  ctx.bezierCurveTo(-31, -8, -24, -30, 0, -31);
  ctx.bezierCurveTo(24, -30, 31, -8, 28, 18);
  ctx.quadraticCurveTo(0, 22, -28, 18);
  ctx.closePath();
  ctx.fillStyle = palette.monsterBody;
  ctx.fill();

  // Subtle celestial dual-tone eclipse core emblem for Twin Seraphs
  if (m.isBoss && m.bossId === 'twin_seraphs') {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(0, -30);
    ctx.bezierCurveTo(23, -29, 30, -8, 27, 17);
    ctx.lineTo(0, 19);
    ctx.closePath();
    ctx.fillStyle = 'rgba(255, 209, 102, 0.12)';
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(0, -30);
    ctx.bezierCurveTo(-23, -29, -30, -8, -27, 17);
    ctx.lineTo(0, 19);
    ctx.closePath();
    ctx.fillStyle = 'rgba(116, 242, 255, 0.12)';
    ctx.fill();
    ctx.restore();
  }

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

  // GLUTTON PRIME gravitational inhale / repel vortex rings around mouth!
  if (m.isBoss && m.bossId === 'glutton_prime' && !m.fed && m.bossTideSign !== 0) {
    const isPull = m.bossTideSign > 0;
    const vortexColor = isPull ? '#ff6b81' : '#ff9f43';
    const ringCount = 3;

    ctx.save();
    ctx.translate(0, mouthY);
    for (let i = 0; i < ringCount; i++) {
      const phase = (time * (isPull ? 1.45 : 1.7) + i / ringCount) % 1;
      const frac = isPull ? 1 - phase : phase;
      const vr = 18 + frac * 54;
      const alpha = Math.sin(phase * Math.PI) * 0.52;

      ctx.save();
      ctx.rotate(time * (isPull ? 2.8 : -2.4) + i * 1.1);
      ctx.beginPath();
      ctx.arc(0, 0, vr, 0, TWO_PI);
      ctx.strokeStyle = i === 0 ? '#ffd166' : vortexColor;
      ctx.globalAlpha = alpha;
      ctx.lineWidth = isPull ? 1.9 : 2.3;
      ctx.setLineDash(isPull ? [10, 9] : [14, 7]);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    // Subtle swirling gravitational streamlines curving into/out of mouth
    ctx.globalAlpha = 0.34;
    ctx.strokeStyle = isPull ? '#ffd166' : '#ff4757';
    ctx.lineWidth = 1.5;
    for (let arm = 0; arm < 4; arm++) {
      const baseA = time * (isPull ? 3.2 : -2.6) + (arm * Math.PI) / 2;
      ctx.beginPath();
      for (let step = 0; step <= 8; step++) {
        const t = step / 8;
        const sr = 14 + t * 44;
        const sa = baseA + (isPull ? -t * 1.15 : t * 0.95);
        const vx = Math.cos(sa) * sr;
        const vy = Math.sin(sa) * sr;
        if (step === 0) ctx.moveTo(vx, vy);
        else ctx.lineTo(vx, vy);
      }
      ctx.stroke();
    }
    ctx.restore();
  }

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
    { x: -10.5, y: -15.5, r: 7.4, seraphColor: '#74f2ff' },
    { x: 10.5, y: -15.5, r: 7.4, seraphColor: '#ffd166' },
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
    ctx.fillStyle =
      m.isBoss && m.bossId === 'twin_seraphs'
        ? eye.seraphColor
        : m.isBoss && m.bossPhase === 2
          ? '#ffe5ec'
          : '#ffffff';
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

  ctx.restore();
}

function renderTwinSeraphSatellites(
  ctx: CanvasRenderingContext2D,
  m: Monster,
  time: number
): void {
  const orbitDist = 125;
  const subA = m.bossSubAngle ?? time * 1.45;
  const flutter = Math.sin(time * 7.5) * 0.16;
  const pulse = 0.5 + 0.5 * Math.sin(time * 6.0);

  const solarX = m.x + Math.cos(subA) * orbitDist;
  const solarY = m.y + Math.sin(subA) * orbitDist;
  const lunarX = m.x + Math.cos(subA + Math.PI) * orbitDist;
  const lunarY = m.y + Math.sin(subA + Math.PI) * orbitDist;

  ctx.save();

  // 1. Delicate shimmering celestial resonance orbital ring + resonance arc between Solar & Lunar Seraphs
  ctx.beginPath();
  ctx.arc(m.x, m.y, orbitDist, subA, subA + Math.PI);
  ctx.strokeStyle = 'rgba(255, 209, 102, 0.28)';
  ctx.lineWidth = 1.6;
  ctx.setLineDash([7, 8]);
  ctx.lineDashOffset = -time * 28;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(m.x, m.y, orbitDist, subA + Math.PI, subA + TWO_PI);
  ctx.strokeStyle = 'rgba(116, 242, 255, 0.28)';
  ctx.lineWidth = 1.6;
  ctx.setLineDash([7, 8]);
  ctx.lineDashOffset = time * 28;
  ctx.stroke();
  ctx.setLineDash([]);

  // Shimmering harmonic resonance arc linking the twin satellites
  const perpX = -Math.sin(subA);
  const perpY = Math.cos(subA);
  const arcGrad = ctx.createLinearGradient(solarX, solarY, lunarX, lunarY);
  arcGrad.addColorStop(0, 'rgba(255, 209, 102, 0.72)');
  arcGrad.addColorStop(0.5, 'rgba(255, 255, 255, 0.42)');
  arcGrad.addColorStop(1, 'rgba(116, 242, 255, 0.72)');

  const waveBow = Math.sin(time * 3.8) * 28;
  ctx.beginPath();
  ctx.moveTo(solarX, solarY);
  ctx.quadraticCurveTo(m.x + perpX * waveBow, m.y + perpY * waveBow, lunarX, lunarY);
  ctx.strokeStyle = arcGrad;
  ctx.lineWidth = 2.0;
  ctx.globalAlpha = 0.52 + pulse * 0.22;
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(solarX, solarY);
  ctx.quadraticCurveTo(m.x - perpX * waveBow, m.y - perpY * waveBow, lunarX, lunarY);
  ctx.strokeStyle = arcGrad;
  ctx.lineWidth = 1.3;
  ctx.globalAlpha = 0.32 + pulse * 0.18;
  ctx.stroke();
  ctx.globalAlpha = 1;

  // Traveling starlight beads along resonance arc
  for (let i = 0; i < 2; i++) {
    const t = (time * 0.65 + i * 0.5) % 1;
    const inv = 1 - t;
    const cx = m.x + perpX * waveBow * (i === 0 ? 1 : -1);
    const cy = m.y + perpY * waveBow * (i === 0 ? 1 : -1);
    const bx = inv * inv * solarX + 2 * inv * t * cx + t * t * lunarX;
    const by = inv * inv * solarY + 2 * inv * t * cy + t * t * lunarY;
    ctx.beginPath();
    ctx.arc(bx, by, 2.8, 0, TWO_PI);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
  }

  // 2. SOLAR SERAPH (blazing amber-gold winged diamond core)
  ctx.save();
  ctx.translate(solarX, solarY);
  ctx.rotate(subA + Math.PI * 0.5);

  const solarAura = ctx.createRadialGradient(0, 0, 4, 0, 0, 32 + pulse * 5);
  solarAura.addColorStop(0, 'rgba(255, 209, 102, 0.52)');
  solarAura.addColorStop(0.6, 'rgba(255, 159, 67, 0.18)');
  solarAura.addColorStop(1, 'rgba(255, 159, 67, 0)');
  ctx.fillStyle = solarAura;
  ctx.beginPath();
  ctx.arc(0, 0, 32 + pulse * 5, 0, TWO_PI);
  ctx.fill();

  // Sweeping amber-gold seraph wings
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.scale(side, 1);
    ctx.rotate(flutter);
    ctx.beginPath();
    ctx.moveTo(6, -2);
    ctx.quadraticCurveTo(22, -16, 28, -4);
    ctx.quadraticCurveTo(20, 4, 14, 2);
    ctx.quadraticCurveTo(20, 10, 10, 12);
    ctx.lineTo(5, 4);
    ctx.closePath();
    ctx.fillStyle = '#ff9f43';
    ctx.fill();
    ctx.strokeStyle = '#fff9db';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.restore();
  }

  // Solar diamond core
  ctx.beginPath();
  ctx.moveTo(0, -14);
  ctx.lineTo(10, 0);
  ctx.lineTo(0, 14);
  ctx.lineTo(-10, 0);
  ctx.closePath();
  ctx.fillStyle = '#ffd166';
  ctx.fill();
  ctx.strokeStyle = '#1b0d14';
  ctx.lineWidth = 2.0;
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  drawFourPointStar(ctx, 0, 0, 6.2 + pulse * 1.1, 2.0);
  ctx.fill();
  ctx.restore();

  // 3. LUNAR SERAPH (radiant cyan-violet crescent wing core)
  ctx.save();
  ctx.translate(lunarX, lunarY);
  ctx.rotate(subA - Math.PI * 0.5);

  const lunarAura = ctx.createRadialGradient(0, 0, 4, 0, 0, 32 + pulse * 5);
  lunarAura.addColorStop(0, 'rgba(116, 242, 255, 0.52)');
  lunarAura.addColorStop(0.6, 'rgba(199, 125, 255, 0.2)');
  lunarAura.addColorStop(1, 'rgba(199, 125, 255, 0)');
  ctx.fillStyle = lunarAura;
  ctx.beginPath();
  ctx.arc(0, 0, 32 + pulse * 5, 0, TWO_PI);
  ctx.fill();

  // Sweeping cyan-violet crescent wings
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.scale(side, 1);
    ctx.rotate(-flutter);
    ctx.beginPath();
    ctx.moveTo(6, -3);
    ctx.quadraticCurveTo(23, -15, 27, -2);
    ctx.quadraticCurveTo(19, 5, 13, 3);
    ctx.quadraticCurveTo(18, 11, 9, 13);
    ctx.lineTo(5, 4);
    ctx.closePath();
    ctx.fillStyle = '#c77dff';
    ctx.fill();
    ctx.strokeStyle = '#d8fbff';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.restore();
  }

  // Lunar crescent core
  ctx.beginPath();
  ctx.arc(0, 0, 12, -Math.PI * 0.72, Math.PI * 0.72);
  ctx.quadraticCurveTo(2, 0, Math.cos(-Math.PI * 0.72) * 12, Math.sin(-Math.PI * 0.72) * 12);
  ctx.closePath();
  ctx.fillStyle = '#74f2ff';
  ctx.fill();
  ctx.strokeStyle = '#120822';
  ctx.lineWidth = 1.9;
  ctx.stroke();

  // Inner luminous lunar star pearl
  ctx.fillStyle = '#ffffff';
  drawFourPointStar(ctx, -3, 0, 5.2 + pulse * 0.9, 1.7);
  ctx.fill();
  ctx.restore();

  ctx.restore();
}

function renderPrismMirrorShards(
  ctx: CanvasRenderingContext2D,
  m: Monster,
  time: number
): void {
  const subA = m.bossSubAngle ?? time * 1.6;
  const shardCount = m.bossPhase === 2 ? 8 : 6;
  const orbitR = 92;
  const pulse = 0.5 + 0.5 * Math.sin(time * 7);
  const shardColors = ['#00f5d4', '#ff3ea5', '#ffd166'];

  const positions: { x: number; y: number; angle: number; color: string }[] = [];
  for (let i = 0; i < shardCount; i++) {
    const a = subA + (i * TWO_PI) / shardCount;
    const r = orbitR + Math.sin(time * 4 + i * 1.4) * 5;
    positions.push({
      x: m.x + Math.cos(a) * r,
      y: m.y + Math.sin(a) * r,
      angle: a,
      color: shardColors[i % shardColors.length],
    });
  }

  ctx.save();

  // Delicate refractive prism gossamer web connecting neighboring mirror shards
  ctx.lineWidth = 1.3;
  for (let i = 0; i < positions.length; i++) {
    const a = positions[i];
    const b = positions[(i + 1) % positions.length];
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.strokeStyle = a.color;
    ctx.globalAlpha = 0.24 + pulse * 0.14;
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  // Orbiting triangular mirror shards
  for (let i = 0; i < positions.length; i++) {
    const sp = positions[i];
    ctx.save();
    ctx.translate(sp.x, sp.y);
    ctx.rotate(sp.angle + Math.PI * 0.5 + Math.sin(time * 3.5 + i) * 0.35);

    // Subtle chromatic shard glow
    ctx.beginPath();
    ctx.arc(0, 0, 14, 0, TWO_PI);
    ctx.fillStyle = `${sp.color}28`;
    ctx.fill();

    // Crisp faceted mirror triangle
    ctx.beginPath();
    ctx.moveTo(0, -13);
    ctx.lineTo(10, 8.5);
    ctx.lineTo(-10, 8.5);
    ctx.closePath();
    ctx.fillStyle = '#150c2b';
    ctx.fill();
    ctx.strokeStyle = sp.color;
    ctx.lineWidth = 2.0;
    ctx.stroke();

    // Reflective half-facet specular highlight
    ctx.beginPath();
    ctx.moveTo(0, -11.5);
    ctx.lineTo(8.2, 7.2);
    ctx.lineTo(0, 3.5);
    ctx.closePath();
    ctx.fillStyle = `${sp.color}aa`;
    ctx.fill();

    // Bright center prism glint
    ctx.beginPath();
    ctx.arc(0, 1.5, 2.2, 0, TWO_PI);
    ctx.fillStyle = '#ffffff';
    ctx.fill();

    ctx.restore();
  }

  ctx.restore();
}

function renderBossFreeFloatWakeAndTelegraphs(
  ctx: CanvasRenderingContext2D,
  m: Monster,
  accent: string,
  time: number
): void {
  if (!m.isBoss || !m.bossFreeFloat || m.fed) return;

  const vx = m.bossVx ?? 0;
  const vy = m.bossVy ?? 0;
  const speed = Math.hypot(vx, vy);
  const pulse = 0.5 + 0.5 * Math.sin(time * 8.5);
  const hasTarget =
    typeof m.bossTargetX === 'number' &&
    typeof m.bossTargetY === 'number' &&
    Number.isFinite(m.bossTargetX) &&
    Number.isFinite(m.bossTargetY);

  ctx.save();

  // 1. Ethereal Cosmic Wake / Flight Trail behind roaming boss
  const ambientGlow = ctx.createRadialGradient(m.x, m.y, m.radius * 0.3, m.x, m.y, m.radius + 42);
  ambientGlow.addColorStop(0, `${accent}2c`);
  ambientGlow.addColorStop(0.6, `${accent}10`);
  ambientGlow.addColorStop(1, `${accent}00`);
  ctx.fillStyle = ambientGlow;
  ctx.beginPath();
  ctx.arc(m.x, m.y, m.radius + 42, 0, TWO_PI);
  ctx.fill();

  if (speed > 14) {
    const dirX = vx / speed;
    const dirY = vy / speed;
    const perpX = -dirY;
    const perpY = dirX;
    const isSwoop = m.bossMoveState === 'swoop';
    const wakeLen = clamp(speed * (isSwoop ? 0.38 : 0.24), 48, isSwoop ? 210 : 128);
    const tailX = m.x - dirX * wakeLen;
    const tailY = m.y - dirY * wakeLen;
    const baseHalfW = m.radius * (isSwoop ? 0.88 : 0.66);

    const wakeGrad = ctx.createLinearGradient(m.x, m.y, tailX, tailY);
    wakeGrad.addColorStop(0, `${accent}${isSwoop ? '88' : '4c'}`);
    wakeGrad.addColorStop(0.55, `${accent}${isSwoop ? '38' : '1c'}`);
    wakeGrad.addColorStop(1, `${accent}00`);

    ctx.beginPath();
    ctx.moveTo(m.x + perpX * baseHalfW, m.y + perpY * baseHalfW);
    ctx.quadraticCurveTo(
      m.x - dirX * wakeLen * 0.52 + perpX * baseHalfW * 0.45,
      m.y - dirY * wakeLen * 0.52 + perpY * baseHalfW * 0.45,
      tailX,
      tailY
    );
    ctx.quadraticCurveTo(
      m.x - dirX * wakeLen * 0.52 - perpX * baseHalfW * 0.45,
      m.y - dirY * wakeLen * 0.52 - perpY * baseHalfW * 0.45,
      m.x - perpX * baseHalfW,
      m.y - perpY * baseHalfW
    );
    ctx.closePath();
    ctx.fillStyle = wakeGrad;
    ctx.fill();

    // Luminous drifting stardust wake motes streaming behind
    const moteCount = isSwoop ? 7 : 4;
    for (let i = 0; i < moteCount; i++) {
      const frac = ((time * (isSwoop ? 3.2 : 1.7) + i / moteCount) % 1);
      const dist = 20 + frac * wakeLen;
      const sway = Math.sin(time * 9 + i * 2.1) * baseHalfW * 0.55 * (1 - frac * 0.5);
      const mx = m.x - dirX * dist + perpX * sway;
      const my = m.y - dirY * dist + perpY * sway;
      const mr = (1 - frac) * (isSwoop ? 4.4 : 3.2) + 1.0;
      ctx.globalAlpha = (1 - frac) * 0.8;
      ctx.fillStyle = i % 2 === 0 ? '#ffffff' : accent;
      drawFourPointStar(ctx, mx, my, mr * 1.4, mr * 0.45);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // 2. Swoop Charge Telegraph: glowing dive corridor + dashed dive path + target crosshair + boss flare
  if (m.bossMoveState === 'swoop_telegraph') {
    const warnColor = m.bossId === 'frost_whale' ? '#74f2ff' : '#ff4757';
    const hotColor = '#ff4757';
    const flarePulse = 0.5 + 0.5 * Math.sin(time * 22);

    // Flaring charge aura around boss
    const flareR = m.radius + 32 + flarePulse * 14;
    const flareGrad = ctx.createRadialGradient(m.x, m.y, m.radius * 0.35, m.x, m.y, flareR);
    flareGrad.addColorStop(0, `${hotColor}66`);
    flareGrad.addColorStop(0.55, `${warnColor}32`);
    flareGrad.addColorStop(1, `${warnColor}00`);
    ctx.fillStyle = flareGrad;
    ctx.beginPath();
    ctx.arc(m.x, m.y, flareR, 0, TWO_PI);
    ctx.fill();

    // Contracting warning lock-in ring around boss
    const lockPhase = (time * 2.4) % 1;
    const contractR = m.radius + 54 * (1 - lockPhase) + 6;
    ctx.beginPath();
    ctx.arc(m.x, m.y, contractR, 0, TWO_PI);
    ctx.strokeStyle = hotColor;
    ctx.globalAlpha = 0.3 + lockPhase * 0.65;
    ctx.lineWidth = 2.6;
    ctx.stroke();
    ctx.globalAlpha = 1;

    if (hasTarget) {
      const tx = m.bossTargetX as number;
      const ty = m.bossTargetY as number;
      const dx = tx - m.x;
      const dy = ty - m.y;
      const dist = Math.hypot(dx, dy);
      const ux = dist > 1 ? dx / dist : 1;
      const uy = dist > 1 ? dy / dist : 0;
      const extDist = Math.max(dist + 96, 220);
      const ex = m.x + ux * extDist;
      const ey = m.y + uy * extDist;
      const pathAngle = Math.atan2(uy, ux);

      // Soft translucent dive danger lane
      const laneGrad = ctx.createLinearGradient(m.x, m.y, ex, ey);
      laneGrad.addColorStop(0, `${hotColor}2c`);
      laneGrad.addColorStop(0.7, `${warnColor}1e`);
      laneGrad.addColorStop(1, `${warnColor}00`);
      ctx.beginPath();
      ctx.moveTo(m.x, m.y);
      ctx.lineTo(ex, ey);
      ctx.strokeStyle = laneGrad;
      ctx.lineWidth = m.radius * 1.1;
      ctx.lineCap = 'round';
      ctx.stroke();

      // Outer glowing dashed dive path line
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(m.x, m.y);
      ctx.lineTo(ex, ey);
      ctx.strokeStyle = warnColor;
      ctx.globalAlpha = 0.55 + flarePulse * 0.35;
      ctx.lineWidth = 7;
      ctx.setLineDash([18, 14]);
      ctx.lineDashOffset = -time * 190;
      ctx.stroke();

      // Crisp bright inner dashed centerline
      ctx.beginPath();
      ctx.moveTo(m.x, m.y);
      ctx.lineTo(ex, ey);
      ctx.strokeStyle = '#ffffff';
      ctx.globalAlpha = 0.82 + flarePulse * 0.18;
      ctx.lineWidth = 2.4;
      ctx.setLineDash([18, 14]);
      ctx.lineDashOffset = -time * 190;
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      // Animated directional chevron arrows marching along dive path
      const chevCount = clamp(Math.floor(extDist / 78), 2, 6);
      for (let i = 0; i < chevCount; i++) {
        const t = ((time * 1.65 + i / chevCount) % 1);
        const cx = m.x + ux * (42 + t * (extDist - 54));
        const cy = m.y + uy * (42 + t * (extDist - 54));
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(pathAngle);
        ctx.beginPath();
        ctx.moveTo(-7, -9);
        ctx.lineTo(5, 0);
        ctx.lineTo(-7, 9);
        ctx.strokeStyle = i % 2 === 0 ? '#ffffff' : hotColor;
        ctx.globalAlpha = Math.sin(t * Math.PI) * 0.9;
        ctx.lineWidth = 2.6;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.stroke();
        ctx.restore();
      }

      // Pulsing target crosshair ring at (bossTargetX, bossTargetY)
      const retR = 26 + flarePulse * 7;
      ctx.save();
      ctx.translate(tx, ty);

      ctx.beginPath();
      ctx.arc(0, 0, retR * 1.35, 0, TWO_PI);
      ctx.fillStyle = `${hotColor}20`;
      ctx.fill();

      ctx.save();
      ctx.rotate(time * 3.4);
      ctx.beginPath();
      ctx.arc(0, 0, retR, 0, TWO_PI);
      ctx.strokeStyle = warnColor;
      ctx.lineWidth = 2.8;
      ctx.setLineDash([10, 7]);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      ctx.beginPath();
      ctx.arc(0, 0, retR * 0.62, 0, TWO_PI);
      ctx.strokeStyle = hotColor;
      ctx.lineWidth = 2.0;
      ctx.stroke();

      // 4 crisp crosshair ticks
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.2;
      ctx.lineCap = 'round';
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * (retR * 0.42), Math.sin(a) * (retR * 0.42));
        ctx.lineTo(Math.cos(a) * (retR + 9), Math.sin(a) * (retR + 9));
        ctx.stroke();
      }

      ctx.fillStyle = '#ffffff';
      drawFourPointStar(ctx, 0, 0, 6.5 + flarePulse * 2, 2.2);
      ctx.fill();
      ctx.restore();
    }
  }

  // 3. Blink / Warp Telegraph: faint energy arc + spinning cosmic warp portal reticle at destination
  if (m.bossMoveState === 'blink_telegraph' && hasTarget) {
    const tx = m.bossTargetX as number;
    const ty = m.bossTargetY as number;
    const warpColor = m.bossId === 'void_god' ? '#ff3ea5' : accent;
    const dx = tx - m.x;
    const dy = ty - m.y;
    const dist = Math.hypot(dx, dy) || 1;
    const perpX = -dy / dist;
    const perpY = dx / dist;
    const bow = Math.sin(time * 4.5) * Math.min(54, dist * 0.18);
    const midX = (m.x + tx) * 0.5 + perpX * bow;
    const midY = (m.y + ty) * 0.5 + perpY * bow;

    // Faint shimmering curved energy arc connecting current position to warp destination
    const arcGrad = ctx.createLinearGradient(m.x, m.y, tx, ty);
    arcGrad.addColorStop(0, `${warpColor}35`);
    arcGrad.addColorStop(0.5, '#ffffff70');
    arcGrad.addColorStop(1, `${warpColor}90`);
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(m.x, m.y);
    ctx.quadraticCurveTo(midX, midY, tx, ty);
    ctx.strokeStyle = arcGrad;
    ctx.lineWidth = 2.4;
    ctx.setLineDash([8, 8]);
    ctx.lineDashOffset = -time * 120;
    ctx.stroke();
    ctx.setLineDash([]);

    // Traveling warp energy beads along the arc
    for (let i = 0; i < 3; i++) {
      const t = (time * 1.6 + i / 3) % 1;
      const inv = 1 - t;
      const bx = inv * inv * m.x + 2 * inv * t * midX + t * t * tx;
      const by = inv * inv * m.y + 2 * inv * t * midY + t * t * ty;
      ctx.beginPath();
      ctx.arc(bx, by, 3.2, 0, TWO_PI);
      ctx.fillStyle = '#ffffff';
      ctx.globalAlpha = Math.sin(t * Math.PI);
      ctx.fill();
    }
    ctx.restore();

    // Spinning cosmic warp portal reticle at destination (tx, ty)
    const portalR = Math.max(30, m.radius * 0.78) + pulse * 5;
    ctx.save();
    ctx.translate(tx, ty);

    const pGrad = ctx.createRadialGradient(0, 0, 4, 0, 0, portalR * 1.45);
    pGrad.addColorStop(0, `${warpColor}55`);
    pGrad.addColorStop(0.55, '#c77dff28');
    pGrad.addColorStop(1, `${warpColor}00`);
    ctx.fillStyle = pGrad;
    ctx.beginPath();
    ctx.arc(0, 0, portalR * 1.45, 0, TWO_PI);
    ctx.fill();

    // Outer clockwise spinning dashed portal ring
    ctx.save();
    ctx.rotate(time * 4.2);
    ctx.beginPath();
    ctx.arc(0, 0, portalR, 0, TWO_PI);
    ctx.strokeStyle = warpColor;
    ctx.lineWidth = 3.0;
    ctx.setLineDash([12, 8]);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    // Inner counter-clockwise hexagonal warp lattice
    ctx.save();
    ctx.rotate(-time * 3.1);
    drawRegularPolygon(ctx, 0, 0, portalR * 0.68, 6, 0);
    ctx.strokeStyle = '#ffffff';
    ctx.globalAlpha = 0.75;
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.restore();

    // 4 inward-pointing phase brackets
    ctx.save();
    ctx.rotate(time * 1.8);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    for (let i = 0; i < 4; i++) {
      ctx.save();
      ctx.rotate((i * Math.PI) / 2);
      ctx.beginPath();
      ctx.moveTo(portalR + 10, -5);
      ctx.lineTo(portalR + 3, 0);
      ctx.lineTo(portalR + 10, 5);
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();

    // Center warp star
    ctx.fillStyle = '#ffffff';
    drawFourPointStar(ctx, 0, 0, 8 + pulse * 2.5, 2.4);
    ctx.fill();
    ctx.restore();
  }

  ctx.restore();
}

function renderBossFreeFloatOverlay(
  ctx: CanvasRenderingContext2D,
  m: Monster,
  accent: string,
  time: number
): void {
  if (!m.isBoss || !m.bossFreeFloat || m.fed) return;

  const vx = m.bossVx ?? 0;
  const vy = m.bossVy ?? 0;
  const speed = Math.hypot(vx, vy);

  // 1. Active Swoop: aerodynamic Mach slipstream arcs + crisp speed streaks around diving boss
  if (m.bossMoveState === 'swoop') {
    const hasTarget =
      typeof m.bossTargetX === 'number' &&
      typeof m.bossTargetY === 'number' &&
      Number.isFinite(m.bossTargetX) &&
      Number.isFinite(m.bossTargetY);
    const angle =
      speed > 10
        ? Math.atan2(vy, vx)
        : hasTarget
          ? Math.atan2((m.bossTargetY as number) - m.y, (m.bossTargetX as number) - m.x)
          : 0;
    const shockPulse = 0.5 + 0.5 * Math.sin(time * 28);
    const noseR = m.radius + 16;

    ctx.save();
    ctx.translate(m.x, m.y);
    ctx.rotate(angle);

    // Outer glowing Mach bow-wave arc
    ctx.beginPath();
    ctx.arc(-6, 0, noseR + 6, -Math.PI * 0.42, Math.PI * 0.42);
    ctx.strokeStyle = accent;
    ctx.globalAlpha = 0.72 + shockPulse * 0.25;
    ctx.lineWidth = 4.6;
    ctx.lineCap = 'round';
    ctx.stroke();

    // Crisp white inner Mach slipstream shock cone
    ctx.beginPath();
    ctx.arc(-2, 0, noseR, -Math.PI * 0.36, Math.PI * 0.36);
    ctx.strokeStyle = '#ffffff';
    ctx.globalAlpha = 0.9;
    ctx.lineWidth = 2.4;
    ctx.stroke();

    // Swept Mach wingtip cone lines
    ctx.strokeStyle = `${accent}cc`;
    ctx.lineWidth = 2.0;
    ctx.globalAlpha = 0.72;
    ctx.beginPath();
    ctx.moveTo(noseR - 4, -noseR * 0.55);
    ctx.lineTo(-noseR * 1.45, -noseR * 1.05);
    ctx.moveTo(noseR - 4, noseR * 0.55);
    ctx.lineTo(-noseR * 1.45, noseR * 1.05);
    ctx.stroke();

    // Parallel aerodynamic speed streaks streaming past flanks
    for (let i = 0; i < 6; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const lane = Math.floor(i / 2);
      const offsetY = side * (m.radius * 0.52 + lane * 13);
      const slide = ((time * 4.5 + i * 0.29) % 1);
      const xHead = noseR * 0.3 - slide * 72;
      const streakLen = 34 + lane * 12;
      ctx.beginPath();
      ctx.moveTo(xHead, offsetY);
      ctx.lineTo(xHead - streakLen, offsetY);
      ctx.strokeStyle = i % 3 === 0 ? '#ffffff' : accent;
      ctx.globalAlpha = (1 - slide) * 0.82;
      ctx.lineWidth = i % 3 === 0 ? 2.2 : 1.5;
      ctx.stroke();
    }

    ctx.restore();
  }

  // 2. Blink / Warp Telegraph: shimmering phase-rings on the boss itself
  if (m.bossMoveState === 'blink_telegraph') {
    const warpColor = m.bossId === 'void_god' ? '#ff3ea5' : accent;
    ctx.save();
    ctx.translate(m.x, m.y);

    for (let i = 0; i < 3; i++) {
      const ph = (time * 2.6 + i / 3) % 1;
      const rx = m.radius * (0.7 + ph * 0.85);
      const ry = rx * 0.45;
      ctx.beginPath();
      ctx.ellipse(0, (i - 1) * 14, rx, ry, 0, 0, TWO_PI);
      ctx.strokeStyle = i === 1 ? '#ffffff' : warpColor;
      ctx.globalAlpha = (1 - ph) * 0.8;
      ctx.lineWidth = 2.2;
      ctx.stroke();
    }

    // Horizontal shimmer scanlines conveying imminent phase-out
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 4; i++) {
      const sy = -m.radius * 0.65 + ((time * 90 + i * 26) % (m.radius * 1.3));
      const sw = m.radius * (0.65 + 0.3 * Math.sin(time * 18 + i));
      ctx.globalAlpha = 0.55;
      ctx.beginPath();
      ctx.moveTo(-sw, sy);
      ctx.lineTo(sw, sy);
      ctx.stroke();
    }

    ctx.restore();
  }
}

export function renderMonsterAndBoss(
  ctx: CanvasRenderingContext2D,
  level: LevelState,
  player: PlayerState,
  planetMap: Map<number, Planet>,
  palette: BiomePalette,
  isTouchUi = false
): void {
  const m = level.monster;
  const host = m.planetId >= 0 ? planetMap.get(m.planetId) : undefined;
  const time = level.timeElapsed;
  const accent = getBossThemeColor(m, palette);

  // Boss barrier & orbiting core tether beams (supports both anchored and free-float planetId === -1 bosses!)
  if (m.isBoss && !m.fed && !m.vulnerable) {
    const anchorX = host && !m.bossFreeFloat ? host.x : m.x;
    const anchorY = host && !m.bossFreeFloat ? host.y : m.y;
    const shieldR = host && !m.bossFreeFloat ? host.radius + 32 : m.radius + 26;
    const pulse = 0.5 + 0.5 * Math.sin(time * 5);

    ctx.save();
    ctx.translate(anchorX, anchorY);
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
      renderCoreTether(ctx, anchorX, anchorY, c.x, c.y, accent, time);
    }
  }

  // Free-float roaming boss cosmic wake + swoop/blink telegraphs behind boss body
  renderBossFreeFloatWakeAndTelegraphs(ctx, m, accent, time);

  // Monster body
  renderMonsterBody(ctx, m, player, palette, time);

  // Active swoop Mach slipstream arcs & blink phase-rings over boss body
  renderBossFreeFloatOverlay(ctx, m, accent, time);

  // Custom Boss orbiting constructs (Twin Seraphs satellites / Prism Weaver mirror shards)
  if (m.isBoss && !m.fed) {
    if (m.bossId === 'twin_seraphs') {
      renderTwinSeraphSatellites(ctx, m, time);
    } else if (m.bossId === 'prism_weaver') {
      renderPrismMirrorShards(ctx, m, time);
    }
  }

  // Orbiting Boss Cores
  if (m.isBoss && !m.fed) {
    for (const c of m.cores) {
      if (c.dead) continue;
      renderBossCore(ctx, c, accent, time);
    }
  }

  // Safe upright normal for prompt callouts (handles free-float / planetId === -1 cleanly)
  const nLen = Math.hypot(m.nx, m.ny);
  const callNx = m.bossFreeFloat ? 0 : nLen > 0.001 ? m.nx / nLen : 0;
  const callNy = m.bossFreeFloat ? -1 : nLen > 0.001 ? m.ny / nLen : -1;

  // Confirm-to-feed glowing upright prompt pill when player is nearby the monster!
  if (level.nearbyMonsterFeed && !m.fed) {
    const bob = Math.sin(time * 6.5) * 4;
    const callX = m.x + callNx * (m.radius + 36 + bob);
    const callY = m.y + callNy * (m.radius + 36 + bob);
    const pulse = 0.5 + 0.5 * Math.sin(time * 9);
    const scale = 1 + 0.045 * pulse;

    ctx.save();
    ctx.translate(callX, callY);
    ctx.scale(scale, scale);

    const text = m.isBoss
      ? isTouchUi
        ? '吞噬终结'
        : '[E] 吞噬终结'
      : isTouchUi
        ? '喂食过关'
        : '[E] 喂食过关';
    ctx.font = '900 13.5px "PingFang SC", "Inter", system-ui, sans-serif';
    const tw = ctx.measureText(text).width;
    const bw = tw + 24;
    const bh = 28;

    // Soft warm golden outer glow
    ctx.save();
    ctx.shadowColor = 'rgba(255, 209, 102, 0.58)';
    ctx.shadowBlur = 12 + pulse * 6;
    traceRoundedRect(ctx, -bw * 0.5, -bh * 0.5, bw, bh, bh * 0.5);
    ctx.fillStyle = 'rgba(20, 12, 30, 0.92)';
    ctx.fill();
    ctx.restore();

    // Pulsing warm gold border
    traceRoundedRect(ctx, -bw * 0.5, -bh * 0.5, bw, bh, bh * 0.5);
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 2.2 + pulse * 0.7;
    ctx.stroke();

    // Crisp warm gold prompt text
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffd166';
    ctx.fillText(text, 0, 0.5);

    // Golden chevron pointing toward monster mouth
    const toMonsterAngle = Math.atan2(m.y - callY, m.x - callX);
    ctx.rotate(toMonsterAngle);
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.moveTo(bh * 0.5 + 10, 0);
    ctx.lineTo(bh * 0.5 + 3, -4.8);
    ctx.lineTo(bh * 0.5 + 3, 4.8);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  } else if (m.isBoss && m.vulnerable && !m.fed) {
    // Distant pulsing golden execution callout once Boss is vulnerable
    const bob = Math.sin(time * 6.5) * 5;
    const callX = m.x + callNx * (m.radius + 52 + bob);
    const callY = m.y + callNy * (m.radius + 52 + bob);
    const pulse = 1 + 0.06 * Math.sin(time * 8);

    ctx.save();
    ctx.translate(callX, callY);
    ctx.scale(pulse, pulse);

    const text = '已虚弱 · 靠近吞噬';
    ctx.font = '900 13.5px "PingFang SC", "Inter", system-ui, sans-serif';
    const tw = ctx.measureText(text).width;
    const bw = tw + 24;
    const bh = 28;

    traceRoundedRect(ctx, -bw * 0.5, -bh * 0.5, bw, bh, 14);
    ctx.fillStyle = 'rgba(20, 12, 30, 0.92)';
    ctx.fill();
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 2.4;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffd166';
    ctx.fillText(text, 0, 0.5);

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
