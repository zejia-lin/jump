import type { WeaponId, WeaponRarity } from '../types';

const INK = '#140c24';
const TWO_PI = Math.PI * 2;

interface RarityVisualSpec {
  primary: string;
  secondary: string;
  specular: string;
  ringAlpha: number;
}

const RARITY_SPECS: Record<WeaponRarity, RarityVisualSpec> = {
  common: {
    primary: '#dfe6e9',
    secondary: '#95a5a6',
    specular: '#ffffff',
    ringAlpha: 0.25,
  },
  uncommon: {
    primary: '#2ed573',
    secondary: '#7bed9f',
    specular: '#d8ffe8',
    ringAlpha: 0.52,
  },
  rare: {
    primary: '#48dbfb',
    secondary: '#74b9ff',
    specular: '#e4fbff',
    ringAlpha: 0.72,
  },
  epic: {
    primary: '#c77dff',
    secondary: '#ff70e0',
    specular: '#f7e6ff',
    ringAlpha: 0.88,
  },
  legendary: {
    primary: '#ff9f43',
    secondary: '#ffd166',
    specular: '#fff9db',
    ringAlpha: 1,
  },
};

// ============================================================================
// Shared Low-Level Drawing Primitives (Normalized to [-20, +20] local space)
// ============================================================================

function traceStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerR: number,
  innerR: number,
  points: number,
  rot = -Math.PI / 2
): void {
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const a = rot + (i * Math.PI) / points;
    const px = cx + Math.cos(a) * r;
    const py = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function drawFourPointSparkle(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  fill: string,
  coreColor = '#ffffff',
  rot = 0
): void {
  ctx.save();
  ctx.translate(cx, cy);
  if (rot !== 0) ctx.rotate(rot);
  ctx.beginPath();
  ctx.moveTo(0, -r);
  ctx.quadraticCurveTo(r * 0.16, -r * 0.16, r, 0);
  ctx.quadraticCurveTo(r * 0.16, r * 0.16, 0, r);
  ctx.quadraticCurveTo(-r * 0.16, r * 0.16, -r, 0);
  ctx.quadraticCurveTo(-r * 0.16, -r * 0.16, 0, -r);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();

  ctx.beginPath();
  ctx.arc(0, 0, Math.max(0.5, r * 0.24), 0, TWO_PI);
  ctx.fillStyle = coreColor;
  ctx.fill();
  ctx.restore();
}

function strokedLine(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  inkW: number,
  fillW: number,
  color: string,
  highlightColor?: string
): void {
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.strokeStyle = INK;
  ctx.lineWidth = inkW;
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.strokeStyle = color;
  ctx.lineWidth = fillW;
  ctx.stroke();

  if (highlightColor) {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.strokeStyle = highlightColor;
    ctx.lineWidth = Math.max(0.7, fillW * 0.36);
    ctx.stroke();
  }
}

function drawRoundedBox(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const cr = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + cr, y);
  ctx.lineTo(x + w - cr, y);
  ctx.arcTo(x + w, y, x + w, y + cr, cr);
  ctx.lineTo(x + w, y + h - cr);
  ctx.arcTo(x + w, y + h, x + w - cr, y + h, cr);
  ctx.lineTo(x + cr, y + h);
  ctx.arcTo(x, y + h, x, y + h - cr, cr);
  ctx.lineTo(x, y + cr);
  ctx.arcTo(x, y, x + cr, y, cr);
  ctx.closePath();
}

// ============================================================================
// Dramatic 5-Tier Rarity Visual Hierarchy (Underlay + Foreground Flourishes)
// ============================================================================

function drawRarityUnderlay(
  ctx: CanvasRenderingContext2D,
  rarity: WeaponRarity,
  time: number
): void {
  const pulse = 0.5 + 0.5 * Math.sin(time * 3.8);

  if (rarity === 'common') {
    // Clean minimal quiet backdrop so higher tiers feel genuinely elevated
    const bg = ctx.createRadialGradient(0, 0, 2, 0, 0, 18.5);
    bg.addColorStop(0, 'rgba(223, 230, 233, 0.14)');
    bg.addColorStop(1, 'rgba(20, 12, 36, 0)');
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.arc(0, 0, 18.5, 0, TWO_PI);
    ctx.fill();
    return;
  }

  if (rarity === 'uncommon') {
    // Soft emerald radial backdrop glow + crisp inner accent arcs
    const bg = ctx.createRadialGradient(0, 0, 1.5, 0, 0, 20.5);
    bg.addColorStop(0, 'rgba(46, 213, 115, 0.36)');
    bg.addColorStop(0.62, 'rgba(46, 213, 115, 0.14)');
    bg.addColorStop(1, 'rgba(46, 213, 115, 0)');
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.arc(0, 0, 20.5, 0, TWO_PI);
    ctx.fill();

    ctx.save();
    ctx.strokeStyle = 'rgba(123, 237, 159, 0.58)';
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.arc(0, 0, 17.2, -0.85, 0.35);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, 17.2, Math.PI - 0.85, Math.PI + 0.35);
    ctx.stroke();
    ctx.restore();
    return;
  }

  if (rarity === 'rare') {
    // Luminous sky-blue energy halo + subtle crystalline rim + double-lit ring
    const bg = ctx.createRadialGradient(0, 0, 1.5, 0, 0, 21.5);
    bg.addColorStop(0, 'rgba(72, 219, 251, 0.44)');
    bg.addColorStop(0.55, 'rgba(116, 185, 255, 0.2)');
    bg.addColorStop(1, 'rgba(72, 219, 251, 0)');
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.arc(0, 0, 21.5, 0, TWO_PI);
    ctx.fill();

    ctx.save();
    // Outer sky-blue energy halo
    ctx.beginPath();
    ctx.arc(0, 0, 17.8 + pulse * 0.5, 0, TWO_PI);
    ctx.strokeStyle = 'rgba(72, 219, 251, 0.72)';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Inner bright double-lit rim
    ctx.beginPath();
    ctx.arc(0, 0, 15.2, 0, TWO_PI);
    ctx.strokeStyle = 'rgba(224, 251, 255, 0.4)';
    ctx.lineWidth = 0.9;
    ctx.stroke();

    // 4 subtle angled crystal diamond facets on cardinal diagonals
    ctx.rotate(time * 0.25);
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2 + Math.PI / 4;
      const fx = Math.cos(a) * 17.8;
      const fy = Math.sin(a) * 17.8;
      ctx.save();
      ctx.translate(fx, fy);
      ctx.rotate(a);
      ctx.beginPath();
      ctx.moveTo(2.4, 0);
      ctx.lineTo(0, 1.5);
      ctx.lineTo(-2.4, 0);
      ctx.lineTo(0, -1.5);
      ctx.closePath();
      ctx.fillStyle = '#d8fbff';
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
    return;
  }

  if (rarity === 'epic') {
    // Vibrant royal-violet arcane ring + dashed inner rune circle + radiant violet core
    const bg = ctx.createRadialGradient(0, 0, 1, 0, 0, 23);
    bg.addColorStop(0, 'rgba(255, 168, 255, 0.52)');
    bg.addColorStop(0.45, 'rgba(199, 125, 255, 0.34)');
    bg.addColorStop(0.82, 'rgba(138, 43, 226, 0.14)');
    bg.addColorStop(1, 'rgba(199, 125, 255, 0)');
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.arc(0, 0, 23, 0, TWO_PI);
    ctx.fill();

    // Outer royal-violet arcane ring
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, 18.6, 0, TWO_PI);
    ctx.strokeStyle = 'rgba(199, 125, 255, 0.85)';
    ctx.lineWidth = 1.85;
    ctx.stroke();

    // Rotating dashed inner rune circle
    ctx.save();
    ctx.rotate(time * 0.65);
    ctx.setLineDash([3.6, 3.2]);
    ctx.beginPath();
    ctx.arc(0, 0, 15.2, 0, TWO_PI);
    ctx.strokeStyle = 'rgba(247, 214, 255, 0.78)';
    ctx.lineWidth = 1.25;
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    // Counter-rotating faint arcane square/diamond lattice
    ctx.save();
    ctx.rotate(-time * 0.35);
    ctx.strokeStyle = 'rgba(224, 86, 253, 0.32)';
    ctx.lineWidth = 1.0;
    ctx.strokeRect(-11.2, -11.2, 22.4, 22.4);
    ctx.rotate(Math.PI / 4);
    ctx.strokeRect(-11.2, -11.2, 22.4, 22.4);
    ctx.restore();

    ctx.restore();
    return;
  }

  // ===== LEGENDARY: Blazing solar-gold starburst aura + double counter-rotating astral crests =====
  const sunPulse = 0.5 + 0.5 * Math.sin(time * 5.2);

  // Outer blazing solar bloom
  const bloom = ctx.createRadialGradient(0, 0, 1.5, 0, 0, 25);
  bloom.addColorStop(0, 'rgba(255, 251, 224, 0.78)');
  bloom.addColorStop(0.32, 'rgba(255, 209, 102, 0.52)');
  bloom.addColorStop(0.68, 'rgba(255, 159, 67, 0.24)');
  bloom.addColorStop(1, 'rgba(255, 159, 67, 0)');
  ctx.fillStyle = bloom;
  ctx.beginPath();
  ctx.arc(0, 0, 25, 0, TWO_PI);
  ctx.fill();

  // Animated 8-point solar starburst rays behind weapon
  ctx.save();
  ctx.rotate(time * 0.42);
  traceStar(ctx, 0, 0, 22 + sunPulse * 1.8, 10.5, 8, 0);
  const rayGrad = ctx.createRadialGradient(0, 0, 3, 0, 0, 23);
  rayGrad.addColorStop(0, 'rgba(255, 252, 220, 0.55)');
  rayGrad.addColorStop(0.55, 'rgba(255, 209, 102, 0.28)');
  rayGrad.addColorStop(1, 'rgba(255, 159, 67, 0)');
  ctx.fillStyle = rayGrad;
  ctx.fill();
  ctx.restore();

  // Outer rotating ornate astral crest ring (clockwise)
  ctx.save();
  ctx.rotate(time * 0.72);
  ctx.beginPath();
  ctx.arc(0, 0, 19.2, 0, TWO_PI);
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 1.9;
  ctx.setLineDash([7.5, 2.6]);
  ctx.stroke();
  ctx.setLineDash([]);

  // 4 cardinal golden crest diamonds on outer ring
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    const cx = Math.cos(a) * 19.2;
    const cy = Math.sin(a) * 19.2;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(a);
    ctx.beginPath();
    ctx.moveTo(3.2, 0);
    ctx.lineTo(0, 2.0);
    ctx.lineTo(-2.2, 0);
    ctx.lineTo(0, -2.0);
    ctx.closePath();
    ctx.fillStyle = '#fff9db';
    ctx.strokeStyle = '#ff9f43';
    ctx.lineWidth = 0.8;
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();

  // Inner counter-rotating astral crest ring (counter-clockwise)
  ctx.save();
  ctx.rotate(-time * 0.95);
  ctx.beginPath();
  ctx.arc(0, 0, 15.6, 0, TWO_PI);
  ctx.strokeStyle = 'rgba(255, 249, 219, 0.82)';
  ctx.lineWidth = 1.3;
  ctx.setLineDash([3.2, 3.2]);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
}

function drawRarityOverlay(
  ctx: CanvasRenderingContext2D,
  rarity: WeaponRarity,
  time: number
): void {
  const pulse = 0.5 + 0.5 * Math.sin(time * 4.6);

  if (rarity === 'common') {
    return;
  }

  if (rarity === 'uncommon') {
    // Crisp specular emerald glint top-right
    drawFourPointSparkle(ctx, 13.5, -13.5, 3.2 + pulse * 0.5, '#7bed9f', '#ffffff');
    return;
  }

  if (rarity === 'rare') {
    // Twin angled crystal glints
    drawFourPointSparkle(ctx, 14, -13.5, 4.0 + pulse * 0.7, '#48dbfb', '#ffffff', 0.2);
    drawFourPointSparkle(ctx, -14, 13, 3.1 + (1 - pulse) * 0.6, '#a8f9ff', '#ffffff', -0.2);
    return;
  }

  if (rarity === 'epic') {
    // 4 orbiting starlight sparkles around the arcane ring
    for (let i = 0; i < 4; i++) {
      const a = time * 1.15 + (i * Math.PI) / 2 + 0.4;
      const orbitR = 17.6;
      const sx = Math.cos(a) * orbitR;
      const sy = Math.sin(a) * orbitR;
      const sPulse = 0.75 + 0.4 * Math.sin(time * 5.5 + i * 1.6);
      const col = i % 2 === 0 ? '#f3b8ff' : '#c77dff';
      drawFourPointSparkle(ctx, sx, sy, 3.8 * sPulse, col, '#ffffff', a * 0.5);
    }
    return;
  }

  // ===== LEGENDARY: Shimmering 4-point solar flares + pure white-gold brilliance =====
  const f1 = 0.82 + 0.34 * Math.sin(time * 6.2);
  const f2 = 0.82 + 0.34 * Math.sin(time * 6.2 + 2.1);
  const f3 = 0.82 + 0.34 * Math.sin(time * 6.2 + 4.2);

  drawFourPointSparkle(ctx, 14.5, -14.5, 6.2 * f1, '#ffd166', '#ffffff', time * 0.5);
  drawFourPointSparkle(ctx, -15, 13.5, 5.0 * f2, '#ff9f43', '#fff9db', -time * 0.6);
  drawFourPointSparkle(ctx, -14, -14, 3.9 * f3, '#fff9db', '#ffffff', time * 0.8);

  // Orbiting golden solar motes
  for (let i = 0; i < 3; i++) {
    const a = -time * 1.45 + (i * TWO_PI) / 3;
    const mx = Math.cos(a) * 18.6;
    const my = Math.sin(a) * 18.6;
    ctx.beginPath();
    ctx.arc(mx, my, 1.35, 0, TWO_PI);
    ctx.fillStyle = '#fff9db';
    ctx.fill();
  }
}

// ============================================================================
// All 24 Unique Hand-Crafted Vector Weapon Illustrations
// (Local space: centered at (0, 0), nominal bounds [-16, +16])
// ============================================================================

type WeaponDrawFn = (
  ctx: CanvasRenderingContext2D,
  spec: RarityVisualSpec,
  time: number
) => void;

const WEAPON_DRAWERS: Record<WeaponId, WeaponDrawFn> = {
  // ===== A. Melee / Parry (5) =====

  // 1. Phase Blade: sleek angled energy dagger with gold crossguard & phase echo
  phase_blade(ctx, spec) {
    // Faint phase afterimage echo blade behind main blade
    ctx.save();
    ctx.globalAlpha = 0.42;
    ctx.beginPath();
    ctx.moveTo(-4, 7.5);
    ctx.lineTo(13.5, -11.5);
    ctx.lineTo(9.5, -13);
    ctx.lineTo(-6, 5.5);
    ctx.closePath();
    ctx.fillStyle = '#74f2ff';
    ctx.fill();
    ctx.restore();

    // Main angled energy dagger blade
    ctx.beginPath();
    ctx.moveTo(-6, 6);
    ctx.lineTo(11.5, -13.5);
    ctx.lineTo(14.5, -10.5);
    ctx.lineTo(-2, 10);
    ctx.closePath();
    const grad = ctx.createLinearGradient(-5, 8, 13, -12);
    grad.addColorStop(0, '#00b4d8');
    grad.addColorStop(0.55, '#5cf2ff');
    grad.addColorStop(1, '#ffffff');
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4;
    ctx.lineJoin = 'round';
    ctx.stroke();

    // Specular blade ridge
    ctx.beginPath();
    ctx.moveTo(-2.5, 4.5);
    ctx.lineTo(11.5, -10.5);
    ctx.strokeStyle = spec.specular;
    ctx.lineWidth = 1.6;
    ctx.lineCap = 'round';
    ctx.stroke();

    // Hilt & pommel
    strokedLine(ctx, -12.5, 12.5, -5.5, 5.5, 5.6, 2.7, '#a29bfe', '#e6e0ff');

    // Gold crossguard
    strokedLine(ctx, -10, 2.5, -1.5, 11, 5.4, 2.6, '#ffd166', '#fff8d6');

    // Pommel gem
    ctx.beginPath();
    ctx.arc(-13, 13, 2.3, 0, TWO_PI);
    ctx.fillStyle = '#5cf2ff';
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.6;
    ctx.stroke();
  },

  // 2. Quake Hammer: heavy twin-head cosmic warhammer
  quake_hammer(ctx, spec) {
    // Reinforced long haft
    strokedLine(ctx, -12.5, 12.5, 6.5, -6.5, 6.2, 3.0, '#ff9f43', '#ffeaa7');

    // Pommel cap
    ctx.beginPath();
    ctx.arc(-13, 13, 2.6, 0, TWO_PI);
    ctx.fillStyle = '#74b9ff';
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.8;
    ctx.stroke();

    // Heavy twin-head warhammer block (tilted 45 deg)
    ctx.save();
    ctx.translate(4.5, -4.5);
    ctx.rotate(-Math.PI / 4);

    // Outer steel-blue hammerhead
    ctx.beginPath();
    ctx.moveTo(-8.5, -11.5);
    ctx.lineTo(8.5, -11.5);
    ctx.lineTo(10.5, -8.5);
    ctx.lineTo(10.5, 8.5);
    ctx.lineTo(8.5, 11.5);
    ctx.lineTo(-8.5, 11.5);
    ctx.lineTo(-10.5, 8.5);
    ctx.lineTo(-10.5, -8.5);
    ctx.closePath();
    const hGrad = ctx.createLinearGradient(-10, 0, 10, 0);
    hGrad.addColorStop(0, '#3b6cb7');
    hGrad.addColorStop(0.5, '#74b9ff');
    hGrad.addColorStop(1, '#cde7ff');
    ctx.fillStyle = hGrad;
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4;
    ctx.lineJoin = 'round';
    ctx.stroke();

    // Glowing seismic core band across middle
    ctx.fillStyle = '#ffd166';
    ctx.fillRect(-9.2, -2.2, 18.4, 4.4);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.4;
    ctx.strokeRect(-9.2, -2.2, 18.4, 4.4);

    // Specular edge bevels on both striking faces
    ctx.beginPath();
    ctx.moveTo(-6, -8.8);
    ctx.lineTo(6, -8.8);
    ctx.moveTo(-6, 8.8);
    ctx.lineTo(6, 8.8);
    ctx.strokeStyle = spec.specular;
    ctx.lineWidth = 1.6;
    ctx.lineCap = 'round';
    ctx.stroke();
    ctx.restore();
  },

  // 3. Cyclone Ring: bladed spinning chakram ring with 4 directional fins
  cyclone_ring(ctx, spec, time) {
    ctx.save();
    ctx.rotate(time * 0.85);

    // 4 curved directional razor fins
    for (let i = 0; i < 4; i++) {
      ctx.save();
      ctx.rotate((i * Math.PI) / 2);
      ctx.beginPath();
      ctx.moveTo(-2, -10.5);
      ctx.quadraticCurveTo(3.5, -17.5, 8.5, -13);
      ctx.quadraticCurveTo(4.2, -11.5, 2.5, -9.2);
      ctx.closePath();
      ctx.fillStyle = '#e8fffb';
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.0;
      ctx.lineJoin = 'round';
      ctx.stroke();
      ctx.restore();
    }

    // Thick outer chakram body
    ctx.beginPath();
    ctx.arc(0, 0, 10.2, 0, TWO_PI);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 7.4;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, 10.2, 0, TWO_PI);
    ctx.strokeStyle = '#00f5d4';
    ctx.lineWidth = 4.0;
    ctx.stroke();

    // Specular highlight arcs on the ring
    ctx.beginPath();
    ctx.arc(0, 0, 10.2, -2.4, -0.7);
    ctx.strokeStyle = spec.specular;
    ctx.lineWidth = 1.5;
    ctx.lineCap = 'round';
    ctx.stroke();

    // Inner wind swirl accents
    ctx.beginPath();
    ctx.arc(0, 0, 5.2, 0.3, 2.2);
    ctx.strokeStyle = 'rgba(168, 255, 240, 0.72)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, 5.2, Math.PI + 0.3, Math.PI + 2.2);
    ctx.stroke();
    ctx.restore();
  },

  // 4. Recoil Shield Blade: kite energy shield paired with short blade
  recoil_shield_blade(ctx, spec) {
    // Short energy blade projecting upper-right from behind shield
    ctx.beginPath();
    ctx.moveTo(0, -1);
    ctx.lineTo(14.5, -13);
    ctx.lineTo(12.2, -4.5);
    ctx.lineTo(3, 4);
    ctx.closePath();
    ctx.fillStyle = '#5cf2ff';
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.3;
    ctx.lineJoin = 'round';
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(3.5, -2.5);
    ctx.lineTo(12.2, -10.2);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.lineCap = 'round';
    ctx.stroke();

    // Kite energy shield in foreground-left
    ctx.beginPath();
    ctx.moveTo(-2.5, -12.5);
    ctx.lineTo(7, -8);
    ctx.lineTo(6.2, 2.5);
    ctx.quadraticCurveTo(4, 10, -2.5, 14);
    ctx.quadraticCurveTo(-9, 10, -11.2, 2.5);
    ctx.lineTo(-12, -8);
    ctx.closePath();
    const sGrad = ctx.createLinearGradient(-12, -12, 7, 13);
    sGrad.addColorStop(0, '#9be8ff');
    sGrad.addColorStop(0.5, '#4b9cff');
    sGrad.addColorStop(1, '#2653b8');
    ctx.fillStyle = sGrad;
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.5;
    ctx.lineJoin = 'round';
    ctx.stroke();

    // Inner bright shield chevron + center ridge
    ctx.beginPath();
    ctx.moveTo(-2.5, -8.5);
    ctx.lineTo(-2.5, 9.5);
    ctx.strokeStyle = spec.specular;
    ctx.lineWidth = 2.0;
    ctx.lineCap = 'round';
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(-7.5, -4);
    ctx.lineTo(-2.5, -7.2);
    ctx.lineTo(2.5, -4);
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 2.0;
    ctx.lineJoin = 'round';
    ctx.stroke();
  },

  // 5. Star Katana: curved long crescent katana with tsuba & star glint
  star_katana(ctx, spec, time) {
    // Sweeping crescent katana blade
    ctx.beginPath();
    ctx.moveTo(-7.5, 7.5);
    ctx.quadraticCurveTo(4.5, -0.5, 14.5, -14.5);
    ctx.quadraticCurveTo(8.5, 3.5, -4.5, 11);
    ctx.closePath();
    const kGrad = ctx.createLinearGradient(-7, 10, 14, -14);
    kGrad.addColorStop(0, '#1bb6e8');
    kGrad.addColorStop(0.55, '#48f5ff');
    kGrad.addColorStop(1, '#ffffff');
    ctx.fillStyle = kGrad;
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.3;
    ctx.lineJoin = 'round';
    ctx.stroke();

    // Crisp luminous hamon edge highlight
    ctx.beginPath();
    ctx.moveTo(-4, 6.2);
    ctx.quadraticCurveTo(5.5, 0.2, 12.2, -10.8);
    ctx.strokeStyle = spec.specular;
    ctx.lineWidth = 1.5;
    ctx.lineCap = 'round';
    ctx.stroke();

    // Crimson-wrapped tsuka hilt
    strokedLine(ctx, -13.5, 13.5, -6.5, 7.8, 5.4, 2.5, '#ff5e7e', '#ffc2d1');

    // Ornate golden circular tsuba guard
    ctx.beginPath();
    ctx.ellipse(-6.2, 8.2, 4.0, 2.4, Math.PI / 4, 0, TWO_PI);
    ctx.fillStyle = '#ffd166';
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.9;
    ctx.stroke();

    // Gleaming star glint near blade tip
    const glintR = 4.2 + 0.7 * Math.sin(time * 5.2);
    drawFourPointSparkle(ctx, 12.2, -12.2, glintR, '#ffd166', '#ffffff');
  },

  // ===== B. Rapid / Bow (5) =====

  // 6. Pulse Blaster: compact ray-pistol with glowing barrel tip
  pulse_blaster(ctx, spec) {
    // Ergonomic handle + receiver body
    ctx.beginPath();
    ctx.moveTo(-12, -2);
    ctx.lineTo(5.5, -8.5);
    ctx.lineTo(9.5, -1);
    ctx.lineTo(-1, 3);
    ctx.lineTo(-4.5, 12);
    ctx.lineTo(-10.5, 10.5);
    ctx.lineTo(-8, 3);
    ctx.closePath();
    const g = ctx.createLinearGradient(-10, -8, 9, 10);
    g.addColorStop(0, '#9bf6ff');
    g.addColorStop(0.55, '#5cf2ff');
    g.addColorStop(1, '#2b6cb0');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4;
    ctx.lineJoin = 'round';
    ctx.stroke();

    // Cooling ribs on receiver
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-4, -4.5);
    ctx.lineTo(-1.5, 0.2);
    ctx.moveTo(0.2, -6);
    ctx.lineTo(2.7, -1.3);
    ctx.stroke();

    // Extended ray-barrel
    strokedLine(ctx, 6.5, -5.2, 12.5, -7.6, 5.4, 2.5, '#ffd166', '#fff8d6');

    // Glowing muzzle energy orb
    ctx.beginPath();
    ctx.arc(14, -8.2, 3.0, 0, TWO_PI);
    ctx.fillStyle = spec.specular;
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.7;
    ctx.stroke();
  },

  // 7. Twin Pulse Rifle: dual-barrel twin pulse carbine
  twin_pulse_rifle(ctx, spec) {
    // Upper & lower parallel glowing barrels
    strokedLine(ctx, -1, -2.5, 13.5, -12, 4.8, 2.2, '#00f5d4', spec.specular);
    strokedLine(ctx, 2, 2, 15.5, -7.2, 4.8, 2.2, '#5cf2ff', spec.specular);

    // Compact carbine receiver + stock
    ctx.beginPath();
    ctx.moveTo(-14.5, 6.5);
    ctx.lineTo(3, -5.5);
    ctx.lineTo(7, -0.5);
    ctx.lineTo(-5.5, 8.2);
    ctx.lineTo(-7.5, 13.2);
    ctx.lineTo(-12.5, 11.8);
    ctx.closePath();
    ctx.fillStyle = '#00d2b4';
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.3;
    ctx.lineJoin = 'round';
    ctx.stroke();

    // Energy cell magazine
    ctx.save();
    ctx.translate(-1, 5.5);
    ctx.rotate(-0.55);
    drawRoundedBox(ctx, -2.5, -1.5, 5, 6.5, 1.5);
    ctx.fillStyle = '#ffd166';
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.8;
    ctx.stroke();
    ctx.restore();

    // Barrel clamp band
    strokedLine(ctx, 6.5, -7.8, 9.2, -3.5, 3.8, 1.6, '#ffd166');
  },

  // 8. Recoil Crossbow: bow-armed tactical crossbow with taut energy bolt
  recoil_crossbow(ctx, spec) {
    // Bow arms curving across front
    ctx.beginPath();
    ctx.moveTo(-7.5, -11.5);
    ctx.quadraticCurveTo(6.5, -10.5, 11.5, 6.5);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 6.2;
    ctx.lineCap = 'round';
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(-7.5, -11.5);
    ctx.quadraticCurveTo(6.5, -10.5, 11.5, 6.5);
    ctx.strokeStyle = '#a8f9ff';
    ctx.lineWidth = 3.0;
    ctx.stroke();

    // Taut golden energy bowstring
    ctx.beginPath();
    ctx.moveTo(-7, -10.5);
    ctx.lineTo(-3.5, 3.5);
    ctx.lineTo(10.5, 6);
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 1.7;
    ctx.lineJoin = 'round';
    ctx.stroke();

    // Crossbow stock rail
    strokedLine(ctx, -12.5, 12.5, 7, -7, 5.8, 2.7, '#4a69bd', '#82ccdd');

    // Glowing bolt shaft + sharp broadhead
    strokedLine(ctx, -3, 3, 10.5, -10.5, 3.8, 1.8, '#5cf2ff', spec.specular);

    ctx.beginPath();
    ctx.moveTo(7.5, -12.5);
    ctx.lineTo(14.5, -14.5);
    ctx.lineTo(12.5, -7.5);
    ctx.closePath();
    ctx.fillStyle = '#fff6d6';
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.0;
    ctx.lineJoin = 'round';
    ctx.stroke();
  },

  // 9. Stardust Gatling: multi-barrel rotary minigun with drum magazine
  stardust_gatling(ctx, spec) {
    // 4 stacked rotary barrels
    strokedLine(ctx, -2, -7.5, 13.5, -12.8, 4.0, 1.8, '#81ecec', spec.specular);
    strokedLine(ctx, -1, -3.8, 14.8, -9.1, 4.0, 1.8, '#5cf2ff');
    strokedLine(ctx, 0.2, 0.0, 15.8, -5.3, 4.0, 1.8, '#81ecec', spec.specular);
    strokedLine(ctx, 1.2, 3.6, 14.5, -1.2, 4.0, 1.8, '#5cf2ff');

    // Barrel rotary clamp bands
    strokedLine(ctx, 6.2, -10.5, 9.2, -1.2, 4.2, 1.9, '#ffd166');
    strokedLine(ctx, 11.2, -12.2, 14.2, -2.8, 4.2, 1.9, '#ffd166');

    // Heavy armored receiver housing
    ctx.save();
    ctx.translate(-5.5, 1.5);
    ctx.rotate(-0.34);
    drawRoundedBox(ctx, -8.5, -5.2, 15, 10.4, 2.8);
    ctx.fillStyle = '#4a5899';
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4;
    ctx.stroke();

    // Handle grip
    ctx.fillStyle = '#2d3561';
    ctx.fillRect(-7.5, 5.2, 4.2, 4.5);
    ctx.strokeRect(-7.5, 5.2, 4.2, 4.5);
    ctx.restore();

    // Oversized golden underslung drum magazine
    ctx.beginPath();
    ctx.arc(-2.5, 9.2, 5.6, 0, TWO_PI);
    ctx.fillStyle = '#ffd166';
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.3;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(-2.5, 9.2, 2.1, 0, TWO_PI);
    ctx.fillStyle = '#ff9f43';
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.3;
    ctx.stroke();
  },

  // 10. Gravity Starbow: sweeping crescent energy longbow with luminous star arrow
  gravity_starbow(ctx, spec, time) {
    // Sweeping crescent energy longbow limbs
    ctx.beginPath();
    ctx.moveTo(-6, -14);
    ctx.bezierCurveTo(9, -11.5, 12.5, 2.5, 3, 14);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 6.4;
    ctx.lineCap = 'round';
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(-6, -14);
    ctx.bezierCurveTo(9, -11.5, 12.5, 2.5, 3, 14);
    ctx.strokeStyle = '#74b9ff';
    ctx.lineWidth = 3.2;
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(-4, -12.8);
    ctx.bezierCurveTo(7.5, -10, 10.5, 2, 2.2, 12);
    ctx.strokeStyle = spec.specular;
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Drawn luminous bowstring
    ctx.beginPath();
    ctx.moveTo(-5.5, -13);
    ctx.lineTo(-10.5, 5.5);
    ctx.lineTo(2.5, 13);
    ctx.strokeStyle = '#dfe6ff';
    ctx.lineWidth = 1.7;
    ctx.lineJoin = 'round';
    ctx.stroke();

    // Star arrow shaft
    strokedLine(ctx, -11, 5.5, 11.5, -6.5, 4.6, 2.1, '#fff6d6', '#ffffff');

    // Radiant 4-point star arrowhead
    const sr = 5.4 + 0.6 * Math.sin(time * 5);
    ctx.save();
    ctx.translate(12.2, -7);
    traceStar(ctx, 0, 0, sr, sr * 0.42, 4, Math.PI / 4);
    ctx.fillStyle = '#ffd166';
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.7;
    ctx.lineJoin = 'round';
    ctx.stroke();
    ctx.restore();
  },

  // ===== C. Scatter / Blast (4) =====

  // 11. Starburst Scatter: stout wide-bore scattergun with muzzle flare
  starburst_scatter(ctx, spec) {
    // Stock + warm orange-gold pump grip
    ctx.beginPath();
    ctx.moveTo(-14, 7.5);
    ctx.lineTo(2, -2);
    ctx.lineTo(6.5, 4.2);
    ctx.lineTo(-7.5, 11.8);
    ctx.lineTo(-12.5, 13);
    ctx.closePath();
    ctx.fillStyle = '#ff9f43';
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4;
    ctx.lineJoin = 'round';
    ctx.stroke();

    // Stout flared wide-bore scatter barrel
    ctx.beginPath();
    ctx.moveTo(-2, -1);
    ctx.lineTo(8.5, -8.5);
    ctx.lineTo(13, -1.8);
    ctx.lineTo(2, 5);
    ctx.closePath();
    ctx.fillStyle = '#a8f9ff';
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4;
    ctx.lineJoin = 'round';
    ctx.stroke();

    // Specular barrel glint
    ctx.beginPath();
    ctx.moveTo(0.5, -0.8);
    ctx.lineTo(7.5, -5.8);
    ctx.strokeStyle = spec.specular;
    ctx.lineWidth = 1.6;
    ctx.lineCap = 'round';
    ctx.stroke();

    // 3-pellet fan starburst muzzle flare
    const pellets = [
      { x: 13.5, y: -11.5, c: '#ffd166' },
      { x: 16.2, y: -6.2, c: '#ffffff' },
      { x: 14.2, y: -0.5, c: '#5cf2ff' },
    ];
    for (const p of pellets) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, 2.5, 0, TWO_PI);
      ctx.fillStyle = p.c;
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  },

  // 12. Core Flamethrower: twin-tank flamethrower nozzle with plasma flame plume
  core_flamethrower(ctx, _spec, time) {
    // Pressurized twin fuel canisters
    ctx.save();
    ctx.translate(-7.5, 5.5);
    ctx.rotate(-0.34);
    drawRoundedBox(ctx, -7, -6.5, 13.5, 5.2, 2.4);
    ctx.fillStyle = '#ff6b4a';
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.1;
    ctx.stroke();

    drawRoundedBox(ctx, -6, -0.5, 13.5, 5.2, 2.4);
    ctx.fillStyle = '#ff9f43';
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.1;
    ctx.stroke();
    ctx.restore();

    // Nozzle tube + pilot igniter
    strokedLine(ctx, -2, 0.5, 6.5, -3.5, 5.8, 2.6, '#74b9ff', '#e8f6ff');

    // Billowing multi-layered plasma flame plume
    const flicker = Math.sin(time * 12) * 1.1;
    ctx.beginPath();
    ctx.moveTo(5.2, -3.2);
    ctx.bezierCurveTo(7.5, -11.5, 14.5 + flicker, -13.5, 16.2, -8.5);
    ctx.bezierCurveTo(17.5, -3.2, 12.5, 3.2, 7.5, 2.0);
    ctx.quadraticCurveTo(4.8, 1.2, 5.2, -3.2);
    ctx.closePath();
    ctx.fillStyle = '#ff5733';
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.2;
    ctx.lineJoin = 'round';
    ctx.stroke();

    // Inner white-gold flame core
    ctx.beginPath();
    ctx.moveTo(7.2, -3.0);
    ctx.bezierCurveTo(9, -7.2, 13, -8.2, 13.5, -5.5);
    ctx.bezierCurveTo(13.8, -2.5, 10.5, -0.2, 7.2, -3.0);
    ctx.closePath();
    ctx.fillStyle = '#ffeaa7';
    ctx.fill();

    // Cyan plasma core spark
    ctx.beginPath();
    ctx.arc(8.5, -3.6, 1.7, 0, TWO_PI);
    ctx.fillStyle = '#00f5d4';
    ctx.fill();
  },

  // 13. Firework Cannon: festive fluted mortar cannon with bursting star sparks
  firework_cannon(ctx, _spec, time) {
    // Festive fluted mortar barrel
    ctx.beginPath();
    ctx.moveTo(-13.5, 7.5);
    ctx.lineTo(2, -6.5);
    ctx.lineTo(9, 0.5);
    ctx.lineTo(-6.5, 14);
    ctx.closePath();
    ctx.fillStyle = '#ff5e7e';
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4;
    ctx.lineJoin = 'round';
    ctx.stroke();

    // Decorative gold festival stripes
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-7.2, 2.2);
    ctx.lineTo(-0.8, 8.6);
    ctx.moveTo(-2.5, -2.2);
    ctx.lineTo(3.9, 4.2);
    ctx.stroke();

    // Bursting 5-point festive firework star at muzzle
    const starScale = 1 + 0.08 * Math.sin(time * 6.5);
    ctx.save();
    ctx.translate(9.8, -8.5);
    ctx.scale(starScale, starScale);
    traceStar(ctx, 0, 0, 7.4, 3.2, 5);
    ctx.fillStyle = '#ffd166';
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.9;
    ctx.lineJoin = 'round';
    ctx.stroke();
    ctx.restore();

    // Extra festive mini sparks
    ctx.beginPath();
    ctx.arc(15.2, -1.5, 2.0, 0, TWO_PI);
    ctx.fillStyle = '#48f5ff';
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.3;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(2.5, -13.5, 1.9, 0, TWO_PI);
    ctx.fillStyle = '#ff9ff3';
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.3;
    ctx.stroke();
  },

  // 14. Pulse Rocket: shoulder-mounted rocket launcher tube with finned warhead
  pulse_rocket(ctx, spec) {
    // Exhaust flare at rear
    ctx.beginPath();
    ctx.moveTo(-11, 10.5);
    ctx.lineTo(-16.2, 15.2);
    ctx.lineTo(-9.5, 14.8);
    ctx.closePath();
    ctx.fillStyle = '#ffd166';
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.8;
    ctx.lineJoin = 'round';
    ctx.stroke();

    // Launcher shoulder tube
    ctx.beginPath();
    ctx.moveTo(-12.5, 6.5);
    ctx.lineTo(3.5, -6.5);
    ctx.lineTo(9, 0.2);
    ctx.lineTo(-7, 13);
    ctx.closePath();
    ctx.fillStyle = '#5f6caf';
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4;
    ctx.lineJoin = 'round';
    ctx.stroke();

    // Tube band & optic sight
    ctx.strokeStyle = '#74b9ff';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-4.8, 0.5);
    ctx.lineTo(0.4, 7.0);
    ctx.stroke();

    // Protruding crimson finned warhead
    ctx.beginPath();
    ctx.moveTo(3, -7);
    ctx.lineTo(15, -13.2);
    ctx.lineTo(9.5, 0);
    ctx.closePath();
    ctx.fillStyle = '#ff5e6c';
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4;
    ctx.lineJoin = 'round';
    ctx.stroke();

    // Warhead tip specular glint
    ctx.beginPath();
    ctx.moveTo(6.8, -6.8);
    ctx.lineTo(12.2, -10.2);
    ctx.strokeStyle = spec.specular;
    ctx.lineWidth = 1.6;
    ctx.lineCap = 'round';
    ctx.stroke();
  },

  // 15. Micro Blackhole: dark singularity orb + glowing accretion vortex & lensing ring
  micro_blackhole(ctx, _spec, time) {
    // Back half of tilted accretion disk
    ctx.save();
    ctx.rotate(-0.42);

    ctx.beginPath();
    ctx.ellipse(0, 0, 15.8, 6.2, 0, Math.PI, TWO_PI);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 5.6;
    ctx.stroke();

    ctx.beginPath();
    ctx.ellipse(0, 0, 15.8, 6.2, 0, Math.PI, TWO_PI);
    ctx.strokeStyle = '#c77dff';
    ctx.lineWidth = 2.8;
    ctx.stroke();
    ctx.restore();

    // Gravitational lensing halo behind event horizon
    ctx.beginPath();
    ctx.arc(0, 0, 9.4, 0, TWO_PI);
    ctx.strokeStyle = 'rgba(129, 236, 236, 0.65)';
    ctx.lineWidth = 2.0;
    ctx.stroke();

    // Pitch-dark singularity event horizon orb
    ctx.beginPath();
    ctx.arc(0, 0, 7.6, 0, TWO_PI);
    ctx.fillStyle = '#0c051a';
    ctx.fill();
    ctx.strokeStyle = '#5cf2ff';
    ctx.lineWidth = 2.2;
    ctx.stroke();

    // Front half of glowing accretion vortex passing in front of orb
    ctx.save();
    ctx.rotate(-0.42);
    ctx.beginPath();
    ctx.ellipse(0, 0, 15.8, 6.2, 0, 0, Math.PI);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 5.6;
    ctx.stroke();

    const accGrad = ctx.createLinearGradient(-15, 0, 15, 0);
    accGrad.addColorStop(0, '#5cf2ff');
    accGrad.addColorStop(0.5, '#ff9ff3');
    accGrad.addColorStop(1, '#ffd166');
    ctx.beginPath();
    ctx.ellipse(0, 0, 15.8, 6.2, 0, 0, Math.PI);
    ctx.strokeStyle = accGrad;
    ctx.lineWidth = 2.8;
    ctx.stroke();
    ctx.restore();

    // Orbiting infalling starlight motes
    const a1 = time * 1.9;
    const a2 = a1 + Math.PI;
    ctx.beginPath();
    ctx.arc(Math.cos(a1) * 12.5, Math.sin(a1) * 5.2 - 3.5, 2.0, 0, TWO_PI);
    ctx.fillStyle = '#ffd166';
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(Math.cos(a2) * 11.5, Math.sin(a2) * 4.8 + 4.5, 1.7, 0, TWO_PI);
    ctx.fillStyle = '#81ecec';
    ctx.fill();
  },

  // ===== D. Laser / Arc / Rail (4) =====

  // 16. Arc Zapper: Tesla fork-coil gun crackling with lightning arcs
  arc_zapper(ctx, _spec, time) {
    // Armored pistol stock/coil housing
    ctx.beginPath();
    ctx.moveTo(-13.5, 6.5);
    ctx.lineTo(-2.5, -1.5);
    ctx.lineTo(2, 4.5);
    ctx.lineTo(-9, 12.5);
    ctx.closePath();
    ctx.fillStyle = '#4a5899';
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4;
    ctx.lineJoin = 'round';
    ctx.stroke();

    // Dual Tesla fork prongs
    strokedLine(ctx, -1, -0.5, 6.5, -9.5, 4.6, 2.0, '#74b9ff');
    strokedLine(ctx, 1.5, 3, 10.5, -2.5, 4.6, 2.0, '#74b9ff');

    // Prong copper tips
    ctx.fillStyle = '#ffd166';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(6.8, -9.8, 2.2, 0, TWO_PI);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(10.8, -2.6, 2.2, 0, TWO_PI);
    ctx.fill();
    ctx.stroke();

    // Crackling jagged lightning bolt leaping from fork
    const jitter = Math.sin(time * 16) * 0.7;
    ctx.beginPath();
    ctx.moveTo(2, -1);
    ctx.lineTo(8.5, -7.5 + jitter);
    ctx.lineTo(9.2, -3.5);
    ctx.lineTo(15.5, -12.5 - jitter);
    ctx.lineTo(10.5, -0.5);
    ctx.lineTo(8.5, -4.5);
    ctx.lineTo(3.5, 1.5);
    ctx.closePath();
    ctx.fillStyle = '#ffd166';
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.9;
    ctx.lineJoin = 'round';
    ctx.stroke();
  },

  // 17. Prism Cannon: crystalline triangular prism emitter splitting rainbow/cyan beams
  prism_cannon(ctx, spec) {
    // Emitter handle stem
    strokedLine(ctx, -13, 10.5, -4, 3.5, 5.4, 2.5, '#5cf2ff', spec.specular);

    // 3 refracted rainbow/cyan output laser rays
    strokedLine(ctx, 4.5, -3.5, 15.2, -10.5, 4.2, 1.9, '#ff70c8', '#ffffff');
    strokedLine(ctx, 5.5, -0.5, 16.0, -1.2, 4.2, 1.9, '#ffd166', '#ffffff');
    strokedLine(ctx, 4.5, 2.5, 14.5, 7.5, 4.2, 1.9, '#5cf2ff', '#ffffff');

    // Faceted crystalline triangular prism
    ctx.beginPath();
    ctx.moveTo(-0.5, -11.5);
    ctx.lineTo(8.5, 5.5);
    ctx.lineTo(-9.5, 5.5);
    ctx.closePath();
    const pGrad = ctx.createLinearGradient(-9, -11, 8, 6);
    pGrad.addColorStop(0, '#ffffff');
    pGrad.addColorStop(0.5, '#a8f9ff');
    pGrad.addColorStop(1, '#74b9ff');
    ctx.fillStyle = pGrad;
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4;
    ctx.lineJoin = 'round';
    ctx.stroke();

    // Inner crystal facet reflection
    ctx.beginPath();
    ctx.moveTo(-0.5, -7.2);
    ctx.lineTo(3.8, 2.5);
    ctx.lineTo(-4.8, 2.5);
    ctx.closePath();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.58)';
    ctx.fill();
  },

  // 18. Plasma Beam: heavy radiator-finned plasma lance cannon with glowing core coil
  plasma_beam(ctx, spec, time) {
    // Concentrated blazing lance beam shooting out upper-right
    const beamW = 4.0 + 0.5 * Math.sin(time * 9);
    strokedLine(ctx, -1, 1, 15, -13, beamW + 3.4, beamW, '#81ecec', '#ffffff');

    // Radiator heatsink fins along barrel
    strokedLine(ctx, -0.5, -6, 5.5, 0.5, 4.4, 2.0, '#4a69bd');
    strokedLine(ctx, 3.8, -9.8, 9.8, -3.3, 4.4, 2.0, '#4a69bd');

    // Heavy glowing plasma containment core chamber
    ctx.beginPath();
    ctx.arc(-6.2, 6.2, 7.4, 0, TWO_PI);
    const cGrad = ctx.createRadialGradient(-7.5, 4.8, 1.5, -6.2, 6.2, 7.5);
    cGrad.addColorStop(0, '#ffffff');
    cGrad.addColorStop(0.45, '#5cf2ff');
    cGrad.addColorStop(1, '#3b5bdb');
    ctx.fillStyle = cGrad;
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4;
    ctx.stroke();

    // Inner energy core ring
    ctx.beginPath();
    ctx.arc(-6.2, 6.2, 3.1, 0, TWO_PI);
    ctx.fillStyle = '#fff6d6';
    ctx.fill();
    ctx.strokeStyle = spec.primary;
    ctx.lineWidth = 1.0;
    ctx.stroke();
  },

  // 19. Orbital Railgun: ultra-long split electromagnetic rails with crackling charge rail
  orbital_railgun(ctx, spec, time) {
    // Heavy breech block at rear-left
    ctx.save();
    ctx.translate(-9.5, 8.2);
    ctx.rotate(-0.72);
    drawRoundedBox(ctx, -5, -4.5, 8.5, 9, 2);
    ctx.fillStyle = '#3b4a8c';
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.2;
    ctx.stroke();
    ctx.restore();

    // Crackling cyan-white charge bolt down the center channel
    const glowA = 0.72 + 0.28 * Math.sin(time * 10);
    ctx.save();
    ctx.globalAlpha = glowA;
    strokedLine(ctx, -7, 6.5, 14.5, -13.5, 3.2, 1.8, '#ffffff');
    ctx.restore();

    // Ultra-long split parallel electromagnetic rails
    strokedLine(ctx, -10.5, 5.2, 12.2, -14.2, 5.0, 2.3, '#5cf2ff', spec.specular);
    strokedLine(ctx, -6.2, 10.2, 15.8, -9.2, 5.0, 2.3, '#5cf2ff', spec.specular);

    // 3 golden induction accelerator coils bridging the rails
    const coils: Array<[number, number, number, number]> = [
      [-4.8, 2.2, -1.6, 5.8],
      [1.2, -3.2, 4.4, 0.4],
      [7.2, -8.6, 10.4, -5.0],
    ];
    for (const [x1, y1, x2, y2] of coils) {
      strokedLine(ctx, x1, y1, x2, y2, 4.2, 2.1, '#ffd166', '#fff9db');
    }
  },

  // 20. Magnet Chain: dual-pole horseshoe/U-coil magnetic tether cannon with glowing chain arc
  magnet_chain(ctx, _spec, time) {
    // Horseshoe / U-coil magnetic cannon body
    ctx.save();
    ctx.rotate(-0.35);

    ctx.beginPath();
    ctx.moveTo(-7.5, -9.5);
    ctx.lineTo(-7.5, 1.8);
    ctx.arc(0, 1.8, 7.5, Math.PI, 0, true);
    ctx.lineTo(7.5, -9.5);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 8.4;
    ctx.lineCap = 'round';
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(-7.5, -9.5);
    ctx.lineTo(-7.5, 1.8);
    ctx.arc(0, 1.8, 7.5, Math.PI, 0, true);
    ctx.lineTo(7.5, -9.5);
    ctx.strokeStyle = '#ff5e7e';
    ctx.lineWidth = 4.4;
    ctx.stroke();

    // Teal-cyan polarized pole tips
    ctx.beginPath();
    ctx.moveTo(-7.5, -9.5);
    ctx.lineTo(-7.5, -4.2);
    ctx.moveTo(7.5, -9.5);
    ctx.lineTo(7.5, -4.2);
    ctx.strokeStyle = '#00f5d4';
    ctx.lineWidth = 4.4;
    ctx.stroke();

    // Glowing chain/electric tether arc jumping between poles
    const wave = Math.sin(time * 11) * 1.4;
    ctx.beginPath();
    ctx.moveTo(-6, -10.5);
    ctx.lineTo(-2, -13.5 + wave);
    ctx.lineTo(2, -8.5 - wave);
    ctx.lineTo(6, -10.5);
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 2.2;
    ctx.lineJoin = 'round';
    ctx.stroke();

    // Energy tether link ring above poles
    ctx.beginPath();
    ctx.ellipse(0, -11, 3.2, 1.8, 0, 0, TWO_PI);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.3;
    ctx.stroke();
    ctx.restore();
  },

  // ===== E. Gravity / Orbit Special (4 remaining — micro_blackhole & magnet_chain above) =====

  // 21. Orbit Rivet: compact industrial orbital rivet pistol with brass bolt head
  orbit_rivet(ctx, spec) {
    // Bulky pneumatic housing & grip
    ctx.beginPath();
    ctx.moveTo(-12.5, 4);
    ctx.lineTo(-2, -4.5);
    ctx.lineTo(4.5, 2.5);
    ctx.lineTo(-4.5, 10);
    ctx.lineTo(-7.5, 13.5);
    ctx.lineTo(-12.5, 11.5);
    ctx.closePath();
    ctx.fillStyle = '#5f86d6';
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4;
    ctx.lineJoin = 'round';
    ctx.stroke();

    // Pneumatic collar flange
    strokedLine(ctx, -4.5, -4.5, 3.5, 3.5, 5.8, 2.7, '#dfe6e9');

    // Heavy rivet barrel
    strokedLine(ctx, 0.5, -1, 7.5, -7.5, 6.2, 3.2, '#74b9ff', spec.specular);

    // Oversized brass/gold orbital rivet bolt head protruding at front
    ctx.beginPath();
    ctx.moveTo(4.8, -11.5);
    ctx.lineTo(14.5, -14.2);
    ctx.lineTo(11.8, -4.5);
    ctx.closePath();
    ctx.fillStyle = '#ffd166';
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.3;
    ctx.lineJoin = 'round';
    ctx.stroke();

    // Brass bolt specular dot
    ctx.beginPath();
    ctx.arc(10.5, -10.5, 1.5, 0, TWO_PI);
    ctx.fillStyle = '#fff9db';
    ctx.fill();
  },

  // 22. Stardust Staff: ornate mage wand/staff topped with crescent & floating star orb
  stardust_staff(ctx, _spec, time) {
    // Ornate violet mage staff shaft
    strokedLine(ctx, -12.5, 13, 3.5, -3, 5.8, 2.7, '#a29bfe', '#e8e4ff');

    // Golden crescent moon finial cradle
    ctx.beginPath();
    ctx.arc(6.5, -6.5, 7.2, 0.55, 2.65, false);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 5.4;
    ctx.lineCap = 'round';
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(6.5, -6.5, 7.2, 0.55, 2.65, false);
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 2.4;
    ctx.stroke();

    // Tilted cyan starlight orbit ring
    ctx.save();
    ctx.translate(7.2, -7.2);
    ctx.rotate(-0.48);
    ctx.beginPath();
    ctx.ellipse(0, 0, 10.5, 3.8, 0, 0, TWO_PI);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3.8;
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(0, 0, 10.5, 3.8, 0, 0, TWO_PI);
    ctx.strokeStyle = '#5cf2ff';
    ctx.lineWidth = 1.8;
    ctx.stroke();
    ctx.restore();

    // Floating luminous golden star orb
    const bob = Math.sin(time * 4.5) * 0.8;
    ctx.beginPath();
    ctx.arc(7.2, -7.2 + bob, 4.8, 0, TWO_PI);
    const oGrad = ctx.createRadialGradient(6, -8.5 + bob, 1, 7.2, -7.2 + bob, 5);
    oGrad.addColorStop(0, '#ffffff');
    oGrad.addColorStop(0.55, '#ffd166');
    oGrad.addColorStop(1, '#ff9f43');
    ctx.fillStyle = oGrad;
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.0;
    ctx.stroke();
  },

  // 23. Orbit Glaive: triple-curved razor boomerang/glaive spinning star
  orbit_glaive(ctx, spec, time) {
    ctx.save();
    ctx.rotate(time * 1.15);

    // 3 sweeping curved razor blades radiating from center
    for (let i = 0; i < 3; i++) {
      ctx.save();
      ctx.rotate((i * TWO_PI) / 3);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(6.5, -4.5, 1.2, -15.5);
      ctx.quadraticCurveTo(-5.8, -9.5, -2.2, -2);
      ctx.closePath();
      const bGrad = ctx.createLinearGradient(-3, -2, 2, -15);
      bGrad.addColorStop(0, '#1aa6d9');
      bGrad.addColorStop(0.6, '#48f5ff');
      bGrad.addColorStop(1, '#ffffff');
      ctx.fillStyle = bGrad;
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.2;
      ctx.lineJoin = 'round';
      ctx.stroke();

      // Razor edge specular highlight
      ctx.beginPath();
      ctx.moveTo(2.4, -4.2);
      ctx.quadraticCurveTo(4.2, -8.2, 1.4, -13.2);
      ctx.strokeStyle = spec.specular;
      ctx.lineWidth = 1.2;
      ctx.lineCap = 'round';
      ctx.stroke();
      ctx.restore();
    }

    // Glowing golden hub core
    ctx.beginPath();
    ctx.arc(0, 0, 4.1, 0, TWO_PI);
    ctx.fillStyle = '#ffd166';
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.0;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, 1.6, 0, TWO_PI);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.restore();
  },

  // 24. Satellite Gun: sleek emitter pod orbited by 2 miniature floating drone satellites
  satellite_gun(ctx, _spec, time) {
    // Dashed elliptical orbital track
    ctx.save();
    ctx.rotate(-0.35);
    ctx.setLineDash([2.8, 2.6]);
    ctx.beginPath();
    ctx.ellipse(0, 0, 14.5, 6.2, 0, 0, TWO_PI);
    ctx.strokeStyle = 'rgba(92, 242, 255, 0.72)';
    ctx.lineWidth = 1.35;
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    // Central emitter pod with antenna & glowing dish
    strokedLine(ctx, 0, -5.5, 0, -11.5, 3.6, 1.5, '#dfe6e9');
    ctx.beginPath();
    ctx.arc(0, -12.5, 2.2, 0, TWO_PI);
    ctx.fillStyle = '#ff6b81';
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.6;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, 6.2, 0, TWO_PI);
    const podGrad = ctx.createRadialGradient(-1.5, -1.8, 1, 0, 0, 6.4);
    podGrad.addColorStop(0, '#fff9db');
    podGrad.addColorStop(0.55, '#ffd166');
    podGrad.addColorStop(1, '#e17055');
    ctx.fillStyle = podGrad;
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.3;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, 2.3, 0, TWO_PI);
    ctx.fillStyle = '#5cf2ff';
    ctx.fill();

    // 2 orbiting miniature solar-winged drone satellites
    const orbitBase = time * 1.1;
    const drawMiniDrone = (angle: number): void => {
      const rx = Math.cos(angle) * 14.2;
      const ry = Math.sin(angle) * 6.0;
      // Rotate by -0.35 rad to match ellipse
      const cosR = Math.cos(-0.35);
      const sinR = Math.sin(-0.35);
      const dx = rx * cosR - ry * sinR;
      const dy = rx * sinR + ry * cosR;

      ctx.save();
      ctx.translate(dx, dy);
      // Solar wings
      drawRoundedBox(ctx, -5.5, -2.1, 11, 4.2, 1.2);
      ctx.fillStyle = '#5cf2ff';
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.7;
      ctx.stroke();

      // Drone core
      ctx.beginPath();
      ctx.arc(0, 0, 2.3, 0, TWO_PI);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.restore();
    };

    drawMiniDrone(orbitBase);
    drawMiniDrone(orbitBase + Math.PI);
  },

  // ===== F. HIDDEN LEGENDARY FUSION WEAPONS (5) =====

  // 25. Star Ring Blade: twin interlocking cosmic crescent blades around a radiant solar katana core
  star_ring_blade(ctx, _spec, time) {
    ctx.save();
    ctx.rotate(time * 0.65);
    for (const side of [0, Math.PI]) {
      ctx.save();
      ctx.rotate(side);
      ctx.beginPath();
      ctx.arc(0, 0, 14.5, -0.95, 1.15);
      ctx.arc(2.4, 0.8, 10.6, 1.15, -0.95, true);
      ctx.closePath();
      const g = ctx.createLinearGradient(-12, -12, 14, 14);
      g.addColorStop(0, '#fff9db');
      g.addColorStop(0.45, '#ffd166');
      g.addColorStop(1, '#48f5ff');
      ctx.fillStyle = g;
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.0;
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();

    // Diagonal star-katana bisecting the ring
    ctx.beginPath();
    ctx.moveTo(-13, 12);
    ctx.lineTo(13.5, -13.5);
    ctx.lineTo(9.5, -5.5);
    ctx.lineTo(-9, 14.5);
    ctx.closePath();
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.0;
    ctx.stroke();

    traceStar(ctx, 0, 0, 5.2, 2.3, 4, time * 1.2);
    ctx.fillStyle = '#ffd166';
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.4;
    ctx.stroke();
  },

  // 26. Corona Inferno: solar dragon-maw rocket-flamethrower belching braided corona plasma
  corona_inferno(ctx, _spec, time) {
    // Heavy twin-core solar cannon chassis
    ctx.beginPath();
    ctx.moveTo(-14, 5.5);
    ctx.lineTo(4, -10.5);
    ctx.lineTo(11, -3.5);
    ctx.lineTo(-7, 12.5);
    ctx.closePath();
    const bodyG = ctx.createLinearGradient(-12, 8, 10, -8);
    bodyG.addColorStop(0, '#ff4757');
    bodyG.addColorStop(0.55, '#ff9f43');
    bodyG.addColorStop(1, '#ffd166');
    ctx.fillStyle = bodyG;
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.3;
    ctx.stroke();

    // Solar fuel rings
    ctx.strokeStyle = '#fff5cc';
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    ctx.moveTo(-6, 0.5);
    ctx.lineTo(0.5, 7);
    ctx.moveTo(-1.5, -4);
    ctx.lineTo(5, 2.5);
    ctx.stroke();

    // Roaring corona flame + mini solar warhead at muzzle
    const pulse = 1 + 0.1 * Math.sin(time * 9);
    ctx.save();
    ctx.translate(10.5, -9.5);
    ctx.scale(pulse, pulse);
    traceStar(ctx, 0, 0, 7.6, 3.6, 6, time * 1.4);
    ctx.fillStyle = '#ff6b35';
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.8;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, 3.2, 0, TWO_PI);
    ctx.fillStyle = '#fff9db';
    ctx.fill();
    ctx.restore();
  },

  // 27. Thunder Kaleidoscope: crystalline diamond prism splitting lightning bolts in 3 directions
  thunder_kaleidoscope(ctx, _spec, time) {
    // Refracted lightning arcs radiating from prism
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(-15, 7);
    ctx.lineTo(-8, 1);
    ctx.lineTo(-10, -3);
    ctx.lineTo(-4, -5);
    ctx.moveTo(4, -5);
    ctx.lineTo(10, -12);
    ctx.lineTo(15, -10);
    ctx.moveTo(5, 2);
    ctx.lineTo(11, 5);
    ctx.lineTo(15, 11);
    ctx.stroke();

    // Central faceted kaleidoscope crystal
    ctx.beginPath();
    ctx.moveTo(0, -13.5);
    ctx.lineTo(10.5, 0);
    ctx.lineTo(0, 13.5);
    ctx.lineTo(-10.5, 0);
    ctx.closePath();
    const g = ctx.createLinearGradient(-10, -12, 10, 12);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.45, '#5cf2ff');
    g.addColorStop(1, '#c77dff');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.3;
    ctx.stroke();

    // Inner kaleidoscope star
    traceStar(ctx, 0, 0, 5.2, 2.2, 4, time * 1.5);
    ctx.fillStyle = '#fff9db';
    ctx.fill();
  },

  // 28. Astral Orrery: arcane astrolabe staff crowned by double spinning celestial rings & orbs
  astral_orrery(ctx, _spec, time) {
    // Diagonal arcane rod
    ctx.strokeStyle = INK;
    ctx.lineWidth = 5.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-14, 14);
    ctx.lineTo(2, -2);
    ctx.stroke();
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 2.8;
    ctx.stroke();

    // Spinning twin celestial armillary rings
    ctx.save();
    ctx.translate(4.5, -4.5);
    ctx.strokeStyle = '#5cf2ff';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.ellipse(0, 0, 11.5, 5.2, -0.5 + time * 0.5, 0, TWO_PI);
    ctx.stroke();
    ctx.strokeStyle = '#c77dff';
    ctx.beginPath();
    ctx.ellipse(0, 0, 11.5, 5.2, 0.9 - time * 0.5, 0, TWO_PI);
    ctx.stroke();

    // Radiant star core + 2 tiny orbiting planets
    ctx.beginPath();
    ctx.arc(0, 0, 4.4, 0, TWO_PI);
    ctx.fillStyle = '#fff9db';
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.8;
    ctx.stroke();

    for (let i = 0; i < 2; i++) {
      const a = time * 1.8 + i * Math.PI;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * 10.5, Math.sin(a) * 5.8, 2.4, 0, TWO_PI);
      ctx.fillStyle = i === 0 ? '#ffd166' : '#5cf2ff';
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.3;
      ctx.stroke();
    }
    ctx.restore();
  },

  // 29. Starbane Railbow: twin magnetic rail-arcs strung like a cosmic longbow with a blazing rail-arrow
  starbane_railbow(ctx, _spec, time) {
    // Magnetic bow limbs (outer neon + inner rail coils)
    ctx.beginPath();
    ctx.arc(-3.5, 3.5, 14.5, -Math.PI * 0.62, Math.PI * 0.14);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 6.2;
    ctx.lineCap = 'round';
    ctx.stroke();
    ctx.strokeStyle = '#ff70e0';
    ctx.lineWidth = 3.4;
    ctx.stroke();

    // Energy bowstring
    ctx.strokeStyle = '#5cf2ff';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-8.5, -10);
    ctx.lineTo(-9.5, 9.5);
    ctx.lineTo(9.8, 9.5);
    ctx.stroke();

    // Blazing railgun star-arrow nocked diagonally
    ctx.strokeStyle = INK;
    ctx.lineWidth = 5.2;
    ctx.beginPath();
    ctx.moveTo(-11, 11);
    ctx.lineTo(13, -13);
    ctx.stroke();
    ctx.strokeStyle = '#fff9db';
    ctx.lineWidth = 2.6;
    ctx.stroke();

    // Arrowhead prism
    ctx.beginPath();
    ctx.moveTo(15.5, -15.5);
    ctx.lineTo(6.5, -12.5);
    ctx.lineTo(12.5, -6.5);
    ctx.closePath();
    ctx.fillStyle = '#ffd166';
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.8;
    ctx.stroke();

    drawFourPointSparkle(ctx, 11.5, -11.5, 4.4, '#5cf2ff', '#ffffff', time * 2);
  },
};

// ============================================================================
// Public Export Contract
// ============================================================================

export function drawWeaponIcon(
  ctx: CanvasRenderingContext2D,
  weaponId: WeaponId,
  rarity: WeaponRarity,
  cx: number,
  cy: number,
  size: number,
  time = 0
): void {
  if (size <= 0) return;

  const spec = RARITY_SPECS[rarity] ?? RARITY_SPECS.common;
  const drawer = WEAPON_DRAWERS[weaponId] ?? WEAPON_DRAWERS.pulse_blaster;
  const scale = size / 40;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  // 1. Dramatic rarity backdrop aura / halo / arcane runes / solar starburst
  drawRarityUnderlay(ctx, rarity, time);

  // 2. Crisp hand-crafted weapon silhouette with bold ink outline
  ctx.save();
  drawer(ctx, spec, time);
  ctx.restore();

  // 3. Foreground rarity sparkles / crystal glints / solar flares
  drawRarityOverlay(ctx, rarity, time);

  ctx.restore();
}
