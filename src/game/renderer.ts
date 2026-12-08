import { getCharacter } from './data/characters';
import { getPalette } from './data/palettes';
import { clamp, pointOnPlanetAtAngle } from './math';
import type {
  BeamHazard,
  CharacterId,
  Enemy,
  FloatingText,
  LevelState,
  LightningBolt,
  LockTarget,
  Monster,
  MonsterCore,
  Particle,
  Pickup,
  Planet,
  PlayerState,
  Projectile,
  RunState,
  SlashEffect,
  SpikeHazard,
  WorldPalette,
} from './types';

export interface CameraState {
  x: number;
  y: number;
  zoom: number;
}

const TWO_PI = Math.PI * 2;

function normalAngle(nx: number, ny: number): number {
  return Math.atan2(ny, nx) + Math.PI / 2;
}

function hash2D(ix: number, iy: number): number {
  let n = Math.imul(ix, 374761393) + Math.imul(iy, 668265263);
  n = (n ^ (n >>> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function traceRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const cr = Math.max(0, Math.min(r, w * 0.5, h * 0.5));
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

/**
 * Traces a planet's exact silhouette in local coordinates (origin at planet center, already rotated).
 */
function tracePlanetPath(ctx: CanvasRenderingContext2D, p: Planet, expand = 0): void {
  if (p.shape === 'circle') {
    const r = Math.max(4, p.radius + expand);
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, TWO_PI);
    ctx.closePath();
    return;
  }

  const baseCr = Math.min(p.cornerR, p.halfW - 2, p.halfH - 2);
  const hw = Math.max(6, p.halfW + expand);
  const hh = Math.max(6, p.halfH + expand);
  const cr = clamp(baseCr + expand * 0.85, 2, Math.min(hw - 1, hh - 1));
  traceRoundedRect(ctx, -hw, -hh, hw * 2, hh * 2, cr);
}

function planetMinRadius(p: Planet): number {
  return p.shape === 'circle' ? p.radius : Math.min(p.halfW, p.halfH);
}

function drawFourPointStar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  outerR: number,
  innerR: number
): void {
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    const r = i % 2 === 0 ? outerR : innerR;
    const px = x + Math.cos(a) * r;
    const py = y + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function drawHpBar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  ratio: number,
  width = 30,
  height = 4.5,
  fillColor = '#ff5e7e'
): void {
  const clamped = clamp(ratio, 0, 1);
  const halfW = width * 0.5;
  ctx.save();
  traceRoundedRect(ctx, x - halfW - 1, y - height * 0.5 - 1, width + 2, height + 2, 3);
  ctx.fillStyle = 'rgba(14, 10, 24, 0.82)';
  ctx.fill();

  if (clamped > 0) {
    traceRoundedRect(ctx, x - halfW, y - height * 0.5, width * clamped, height, 2);
    ctx.fillStyle = fillColor;
    ctx.fill();
  }
  ctx.restore();
}

// ============================================================================
// 1. BACKDROP (Vivid Gradient + Subtle Parallax Geometric Shapes)
// ============================================================================

function renderBackdrop(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  palette: WorldPalette,
  camera: CameraState,
  time: number
): void {
  const grad = ctx.createLinearGradient(0, 0, 0, height);
  grad.addColorStop(0, palette.skyTop);
  grad.addColorStop(1, palette.skyBottom);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // Subtle warm atmospheric sun/moon glow in upper backdrop
  const sunX = width * 0.72 - ((camera.x * 0.03) % (width * 0.4));
  const sunY = height * 0.24 - ((camera.y * 0.02) % (height * 0.3));
  const glow = ctx.createRadialGradient(sunX, sunY, 12, sunX, sunY, Math.max(width, height) * 0.45);
  glow.addColorStop(0, 'rgba(255, 255, 255, 0.14)');
  glow.addColorStop(0.5, 'rgba(255, 255, 255, 0.04)');
  glow.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);

  // Two parallax layers of crisp geometric shapes (rings, diamonds, stars)
  const layers = [
    { cell: 240, parallax: 0.14, scale: 1.0, drift: 7, alpha: 0.9 },
    { cell: 165, parallax: 0.28, scale: 0.65, drift: -11, alpha: 0.7 },
  ];

  ctx.save();
  for (let li = 0; li < layers.length; li++) {
    const layer = layers[li];
    const ox = camera.x * layer.parallax + time * layer.drift;
    const oy = camera.y * layer.parallax + time * (layer.drift * 0.35);

    const startCol = Math.floor(ox / layer.cell) - 1;
    const endCol = Math.ceil((ox + width) / layer.cell) + 1;
    const startRow = Math.floor(oy / layer.cell) - 1;
    const endRow = Math.ceil((oy + height) / layer.cell) + 1;

    ctx.fillStyle = palette.bgShape;
    ctx.strokeStyle = palette.bgShape;
    ctx.globalAlpha = layer.alpha;

    for (let gx = startCol; gx <= endCol; gx++) {
      for (let gy = startRow; gy <= endRow; gy++) {
        const h1 = hash2D(gx + li * 97, gy - li * 53);
        if (h1 < 0.28) continue;

        const h2 = hash2D(gx * 3 + 11, gy * 5 + 17 + li * 19);
        const h3 = hash2D(gx * 7 - 23, gy * 2 + 41 + li * 31);

        const sx = gx * layer.cell - ox + h2 * layer.cell * 0.8 + layer.cell * 0.1;
        const sy = gy * layer.cell - oy + h3 * layer.cell * 0.8 + layer.cell * 0.1;
        if (sx < -80 || sx > width + 80 || sy < -80 || sy > height + 80) continue;

        const size = (14 + h2 * 26) * layer.scale;
        const shapePick = Math.floor(h1 * 10) % 4;
        const rot = time * (0.12 + h3 * 0.22) * (h2 > 0.5 ? 1 : -1) + h1 * TWO_PI;

        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(rot);

        if (shapePick === 0) {
          // Floating hollow geometric ring
          ctx.lineWidth = 2.5 * layer.scale;
          ctx.beginPath();
          ctx.arc(0, 0, size, 0, TWO_PI);
          ctx.stroke();
        } else if (shapePick === 1) {
          // Crisp floating diamond
          ctx.beginPath();
          ctx.moveTo(0, -size * 0.9);
          ctx.lineTo(size * 0.65, 0);
          ctx.lineTo(0, size * 0.9);
          ctx.lineTo(-size * 0.65, 0);
          ctx.closePath();
          if (h3 > 0.5) {
            ctx.fill();
          } else {
            ctx.lineWidth = 2.2 * layer.scale;
            ctx.stroke();
          }
        } else if (shapePick === 2) {
          // 4-point twinkling star
          const pulse = 0.85 + 0.2 * Math.sin(time * 2.1 + h2 * 10);
          drawFourPointStar(ctx, 0, 0, size * 0.72 * pulse, size * 0.22 * pulse);
          ctx.fill();
        } else {
          // Concentric dotted ring + center dot
          ctx.lineWidth = 2 * layer.scale;
          ctx.setLineDash([5, 6]);
          ctx.beginPath();
          ctx.arc(0, 0, size * 0.85, 0, TWO_PI);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.beginPath();
          ctx.arc(0, 0, Math.max(2, size * 0.14), 0, TWO_PI);
          ctx.fill();
        }

        ctx.restore();
      }
    }
  }
  ctx.restore();
}

// ============================================================================
// 2. GRAVITY FIELDS & MOVING PLANET TRACKS
// ============================================================================

function renderGravityFieldsAndTracks(
  ctx: CanvasRenderingContext2D,
  level: LevelState,
  player: PlayerState,
  palette: WorldPalette
): void {
  const time = level.timeElapsed;

  // Moving planet orbit tracks
  for (const p of level.planets) {
    if (p.kind !== 'moving') continue;
    const ax = Math.abs(p.moveAmpX);
    const ay = Math.abs(p.moveAmpY);
    if (ax < 1 && ay < 1) continue;

    ctx.save();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.24)';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 8]);
    ctx.beginPath();

    if (ax > 2 && ay > 2) {
      ctx.ellipse(p.baseX, p.baseY, ax, ay, 0, 0, TWO_PI);
    } else if (ax >= ay) {
      ctx.moveTo(p.baseX - ax, p.baseY);
      ctx.lineTo(p.baseX + ax, p.baseY);
    } else {
      ctx.moveTo(p.baseX, p.baseY - ay);
      ctx.lineTo(p.baseX, p.baseY + ay);
    }
    ctx.stroke();
    ctx.setLineDash([]);

    // Small orbit anchor center mark
    ctx.fillStyle = 'rgba(255, 255, 255, 0.34)';
    ctx.beginPath();
    ctx.arc(p.baseX, p.baseY, 3.5, 0, TWO_PI);
    ctx.fill();
    ctx.restore();
  }

  // Gravity rings around all solid/shaking planets
  for (const p of level.planets) {
    if (p.crumbleState === 'collapsed') continue;

    const isActiveGrav = player.gravityPlanetId === p.id;
    const expand = p.kind === 'monster' ? 46 : 36;

    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rotation);

    if (isActiveGrav) {
      // Soft atmospheric gravity glow on active gravity planet
      tracePlanetPath(ctx, p, expand + 10);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
      ctx.fill();

      // Brighter animated dashed ring
      tracePlanetPath(ctx, p, expand);
      ctx.strokeStyle = palette.accent;
      ctx.globalAlpha = 0.56 + 0.14 * Math.sin(time * 4.5);
      ctx.lineWidth = 2.4;
      ctx.setLineDash([10, 8]);
      ctx.lineDashOffset = -time * 26;
      ctx.stroke();

      // Inner secondary dotted ring
      tracePlanetPath(ctx, p, expand * 0.52);
      ctx.globalAlpha = 0.22;
      ctx.lineWidth = 1.4;
      ctx.setLineDash([3, 8]);
      ctx.lineDashOffset = time * 14;
      ctx.stroke();
    } else {
      tracePlanetPath(ctx, p, expand);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([4, 9]);
      ctx.stroke();
    }

    ctx.setLineDash([]);
    ctx.restore();
  }
}

// ============================================================================
// 3. PLANETS (Circle & Rounded Box, Normal / Bounce / Ice / Crumble / Start)
// ============================================================================

function getPlanetColors(p: Planet, palette: WorldPalette): { fill: string; rim: string } {
  switch (p.kind) {
    case 'bounce':
      return { fill: palette.planetFill, rim: palette.bounceRim };
    case 'ice':
      return { fill: palette.iceFill, rim: palette.iceRim };
    case 'crumble':
      return { fill: palette.crumbleFill, rim: palette.crumbleRim };
    case 'monster':
      return { fill: palette.planetFill, rim: palette.monsterBelly };
    default:
      return { fill: palette.planetFill, rim: palette.planetRim };
  }
}

function renderCollapsedPlanet(
  ctx: CanvasRenderingContext2D,
  p: Planet,
  palette: WorldPalette
): void {
  const progress = clamp(p.crumbleTimer / Math.max(0.01, p.respawnDuration), 0, 1);
  const remaining = Math.max(0, p.respawnDuration - p.crumbleTimer);

  // Dashed ghost silhouette of exact shape
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.rotation);

  tracePlanetPath(ctx, p, 0);
  ctx.fillStyle = 'rgba(255, 190, 118, 0.08)';
  ctx.fill();

  ctx.strokeStyle = palette.crumbleRim;
  ctx.globalAlpha = 0.55 + progress * 0.35;
  ctx.lineWidth = 2.6;
  ctx.setLineDash([8, 7]);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  // Upright radial recovery progress arc + crisp countdown text
  const ringR = clamp(planetMinRadius(p) * 0.54, 18, 30);
  ctx.save();
  ctx.translate(p.x, p.y);

  // Dark translucent badge behind timer for crisp contrast
  ctx.beginPath();
  ctx.arc(0, 0, ringR + 3, 0, TWO_PI);
  ctx.fillStyle = 'rgba(18, 12, 26, 0.56)';
  ctx.fill();

  // Track ring
  ctx.beginPath();
  ctx.arc(0, 0, ringR, 0, TWO_PI);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.lineWidth = 3.5;
  ctx.stroke();

  // Recovery progress arc
  ctx.beginPath();
  ctx.arc(0, 0, ringR, -Math.PI / 2, -Math.PI / 2 + progress * TWO_PI);
  ctx.strokeStyle = palette.crumbleRim;
  ctx.lineWidth = 3.8;
  ctx.lineCap = 'round';
  ctx.stroke();

  // Countdown label (e.g. "2.4s")
  ctx.font = '800 12px "Inter", "PingFang SC", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fff6e5';
  ctx.fillText(`${remaining.toFixed(1)}s`, 0, 0.5);
  ctx.restore();
}

function renderCrumbleOverlay(
  ctx: CanvasRenderingContext2D,
  p: Planet,
  palette: WorldPalette
): void {
  const minR = planetMinRadius(p);
  const progress =
    p.crumbleState === 'shaking'
      ? clamp(p.crumbleTimer / Math.max(0.01, p.crumbleDuration), 0, 1)
      : 0;

  // Fracture lines in planet-local space
  const crackScale = p.crumbleState === 'shaking' ? 0.55 + progress * 0.42 : 0.45;
  const crackLen = minR * crackScale;

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Glowing widen crack aura when shaking
  if (p.crumbleState === 'shaking') {
    ctx.strokeStyle = `rgba(255, 190, 118, ${0.45 + progress * 0.55})`;
    ctx.lineWidth = 3.5 + progress * 4;
    drawFractureLines(ctx, crackLen, p.seed);
    ctx.stroke();
  }

  // Crisp core fracture lines
  ctx.strokeStyle = p.crumbleState === 'shaking' ? '#fff3d6' : palette.crumbleRim;
  ctx.globalAlpha = p.crumbleState === 'shaking' ? 0.95 : 0.72;
  ctx.lineWidth = p.crumbleState === 'shaking' ? 2 + progress * 1.6 : 2;
  drawFractureLines(ctx, crackLen, p.seed);
  ctx.stroke();

  // Cracked rim notches for solid crumble planets
  const notchCount = 6;
  ctx.strokeStyle = palette.crumbleRim;
  ctx.globalAlpha = 0.55;
  ctx.lineWidth = 2;
  for (let i = 0; i < notchCount; i++) {
    const a = (i / notchCount) * TWO_PI + (p.seed % 10) * 0.2;
    const rOut = minR * 0.92;
    const rIn = minR * (0.76 - progress * 0.1);
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * rOut, Math.sin(a) * rOut);
    ctx.lineTo(Math.cos(a + 0.08) * ((rOut + rIn) * 0.5), Math.sin(a + 0.08) * ((rOut + rIn) * 0.5));
    ctx.lineTo(Math.cos(a - 0.04) * rIn, Math.sin(a - 0.04) * rIn);
    ctx.stroke();
  }
  ctx.restore();

  // Radial countdown arc during shaking
  if (p.crumbleState === 'shaking') {
    const arcR = clamp(minR * 0.52, 16, 28);
    ctx.save();
    ctx.rotate(-p.rotation); // upright radial countdown
    ctx.beginPath();
    ctx.arc(0, 0, arcR, 0, TWO_PI);
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.lineWidth = 4;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, arcR, -Math.PI / 2, -Math.PI / 2 + (1 - progress) * TWO_PI);
    ctx.strokeStyle = progress > 0.65 ? '#ff5e7e' : palette.crumbleRim;
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.stroke();
    ctx.restore();
  }
}

function drawFractureLines(ctx: CanvasRenderingContext2D, r: number, seed: number): void {
  const baseA = (seed % 31) * 0.2;
  ctx.beginPath();
  // Branch 1
  ctx.moveTo(0, 0);
  ctx.lineTo(Math.cos(baseA) * r * 0.45, Math.sin(baseA) * r * 0.45);
  ctx.lineTo(Math.cos(baseA + 0.35) * r * 0.78, Math.sin(baseA + 0.35) * r * 0.78);
  ctx.lineTo(Math.cos(baseA + 0.12) * r, Math.sin(baseA + 0.12) * r);
  // Branch 2
  ctx.moveTo(0, 0);
  ctx.lineTo(Math.cos(baseA + 2.1) * r * 0.5, Math.sin(baseA + 2.1) * r * 0.5);
  ctx.lineTo(Math.cos(baseA + 1.8) * r * 0.92, Math.sin(baseA + 1.8) * r * 0.92);
  // Branch 3
  ctx.moveTo(0, 0);
  ctx.lineTo(Math.cos(baseA - 1.9) * r * 0.42, Math.sin(baseA - 1.9) * r * 0.42);
  ctx.lineTo(Math.cos(baseA - 2.25) * r * 0.85, Math.sin(baseA - 2.25) * r * 0.85);
}

function renderStartPlanetMarker(ctx: CanvasRenderingContext2D, p: Planet, palette: WorldPalette, time: number): void {
  // Subtle concentric home emblem inside planet
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.strokeStyle = palette.planetRim;
  ctx.globalAlpha = 0.28;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, Math.min(20, planetMinRadius(p) * 0.4), 0, TWO_PI);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, Math.min(10, planetMinRadius(p) * 0.2), 0, TWO_PI);
  ctx.stroke();
  ctx.restore();

  // Crisp tiny spawn flag perched near top of start planet
  const pt = pointOnPlanetAtAngle(p, -Math.PI / 2 - 0.32, 0);
  const wave = Math.sin(time * 5.2) * 2.2;
  ctx.save();
  ctx.translate(pt.x, pt.y);
  ctx.rotate(normalAngle(pt.nx, pt.ny));

  // Flagpole
  ctx.strokeStyle = palette.accent;
  ctx.lineWidth = 2.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 1);
  ctx.lineTo(0, -18);
  ctx.stroke();

  // Pennant flag
  ctx.fillStyle = palette.planetRim;
  ctx.beginPath();
  ctx.moveTo(0, -18);
  ctx.lineTo(13, -14 + wave * 0.4);
  ctx.lineTo(0, -9);
  ctx.closePath();
  ctx.fill();

  // Base pad dot
  ctx.fillStyle = palette.accent;
  ctx.beginPath();
  ctx.arc(0, 0, 2.5, 0, TWO_PI);
  ctx.fill();
  ctx.restore();
}

function renderPlanets(ctx: CanvasRenderingContext2D, level: LevelState, palette: WorldPalette): void {
  const time = level.timeElapsed;

  for (const p of level.planets) {
    if (p.crumbleState === 'collapsed') {
      renderCollapsedPlanet(ctx, p, palette);
      continue;
    }

    const { fill, rim } = getPlanetColors(p, palette);
    const minR = planetMinRadius(p);

    // Visual jitter when crumble planet is shaking
    let jitterX = 0;
    let jitterY = 0;
    if (p.kind === 'crumble' && p.crumbleState === 'shaking') {
      const prog = clamp(p.crumbleTimer / Math.max(0.01, p.crumbleDuration), 0, 1);
      const amp = 1.6 + prog * 4.4;
      jitterX = Math.sin(time * 62 + p.seed) * amp;
      jitterY = Math.cos(time * 74 + p.seed * 1.7) * amp;
    }

    ctx.save();
    ctx.translate(p.x + jitterX, p.y + jitterY);
    ctx.rotate(p.rotation);

    // Bounce planet pulsing outer arc/ring
    if (p.kind === 'bounce') {
      const pulse = 0.5 + 0.5 * Math.sin(time * 5.2 + p.seed);
      tracePlanetPath(ctx, p, 6 + pulse * 5);
      ctx.strokeStyle = palette.bounceRim;
      ctx.globalAlpha = 0.32 + pulse * 0.28;
      ctx.lineWidth = 2.6;
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    // Soft drop shadow beneath planet for crisp layered depth
    ctx.save();
    ctx.translate(3, 5);
    tracePlanetPath(ctx, p, 0);
    ctx.fillStyle = 'rgba(10, 6, 20, 0.26)';
    ctx.fill();
    ctx.restore();

    // Main iconic dark silhouette fill
    tracePlanetPath(ctx, p, 0);
    ctx.fillStyle = fill;
    ctx.fill();

    // Clipped interior styling (subtle flat vector motifs)
    ctx.save();
    tracePlanetPath(ctx, p, -3);
    ctx.clip();

    if (p.kind === 'ice') {
      // Diagonal glossy frost highlight bands
      const span = Math.max(p.radius, p.halfW, p.halfH) * 2.2;
      ctx.fillStyle = 'rgba(168, 249, 255, 0.16)';
      ctx.rotate(-0.52);
      ctx.fillRect(-span, -minR * 0.65, span * 2, minR * 0.28);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
      ctx.fillRect(-span, -minR * 0.12, span * 2, minR * 0.14);
      ctx.fillStyle = 'rgba(116, 242, 255, 0.1)';
      ctx.fillRect(-span, minR * 0.28, span * 2, minR * 0.22);
    } else if (p.kind === 'bounce') {
      // Springy concentric inner ring + bouncy chevrons
      ctx.strokeStyle = palette.bounceRim;
      ctx.globalAlpha = 0.2;
      ctx.lineWidth = 3;
      tracePlanetPath(ctx, p, -10);
      ctx.stroke();
      ctx.globalAlpha = 0.28;
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(8, minR * 0.3), 0, TWO_PI);
      ctx.stroke();
    } else {
      // Subtle classic TNTBF inner geometric trim / flat craters
      ctx.fillStyle = 'rgba(255, 255, 255, 0.04)';
      const dot1x = Math.cos(p.seed * 1.1) * minR * 0.34;
      const dot1y = Math.sin(p.seed * 1.1) * minR * 0.34;
      ctx.beginPath();
      ctx.arc(dot1x, dot1y, minR * 0.18, 0, TWO_PI);
      ctx.fill();

      const dot2x = Math.cos(p.seed * 2.3 + 2.1) * minR * 0.42;
      const dot2y = Math.sin(p.seed * 2.3 + 2.1) * minR * 0.42;
      ctx.beginPath();
      ctx.arc(dot2x, dot2y, minR * 0.11, 0, TWO_PI);
      ctx.fill();
    }
    ctx.restore();

    // Bold crisp colored rim
    tracePlanetPath(ctx, p, -1.5);
    ctx.strokeStyle = rim;
    ctx.lineWidth = p.kind === 'bounce' ? 5.5 : 4.5;
    ctx.stroke();

    // Extra glossy rim highlight for ice
    if (p.kind === 'ice') {
      tracePlanetPath(ctx, p, -5);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }

    // Bounce spring dashed inner rim
    if (p.kind === 'bounce') {
      tracePlanetPath(ctx, p, -7);
      ctx.strokeStyle = '#d8ffe7';
      ctx.globalAlpha = 0.5;
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 8]);
      ctx.lineDashOffset = -time * 22;
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;
    }

    // Crumble cracks & countdown arc
    if (p.kind === 'crumble') {
      renderCrumbleOverlay(ctx, p, palette);
    }

    // Bright expanding recovery ring after crumble respawn
    if (p.respawnFlash > 0) {
      const f = clamp(p.respawnFlash, 0, 1);
      // Brief surface sheen
      tracePlanetPath(ctx, p, 0);
      ctx.fillStyle = `rgba(255, 245, 210, ${f * 0.45})`;
      ctx.fill();

      // Expanding recovery ring
      tracePlanetPath(ctx, p, (1 - f) * 34);
      ctx.strokeStyle = palette.crumbleRim;
      ctx.globalAlpha = f;
      ctx.lineWidth = 4 * f + 1;
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    ctx.restore();

    if (p.kind === 'start') {
      renderStartPlanetMarker(ctx, p, palette, time);
    }
  }
}

// ============================================================================
// 4. SPIKES
// ============================================================================

function renderSpikes(
  ctx: CanvasRenderingContext2D,
  level: LevelState,
  planetMap: Map<number, Planet>,
  palette: WorldPalette
): void {
  for (const s of level.spikes) {
    if (s.dead) continue;
    const host = planetMap.get(s.planetId);
    if (!host || host.crumbleState === 'collapsed') continue;

    renderSpikeCluster(ctx, host, s, palette);
  }
}

function renderSpikeCluster(
  ctx: CanvasRenderingContext2D,
  host: Planet,
  s: SpikeHazard,
  palette: WorldPalette
): void {
  const denom = Math.max(1, s.count - 1);
  for (let i = 0; i < s.count; i++) {
    const offset = (i - (s.count - 1) / 2) * (s.widthAngle / denom);
    const pt = pointOnPlanetAtAngle(host, s.angle + offset, 0);

    ctx.save();
    ctx.translate(pt.x, pt.y);
    ctx.rotate(normalAngle(pt.nx, pt.ny));

    // Crisp sharp TNTBF triangle spike (~15% sleeker & more compact)
    ctx.beginPath();
    ctx.moveTo(-5.0, 1.2);
    ctx.lineTo(0, -13.2);
    ctx.lineTo(5.0, 1.2);
    ctx.closePath();

    ctx.fillStyle = palette.spikeFill;
    ctx.fill();

    // Dark crisp outline for bold contrast against bright skies
    ctx.strokeStyle = palette.planetFill;
    ctx.lineWidth = 1.5;
    ctx.lineJoin = 'round';
    ctx.stroke();

    // Subtle shaded right facet
    ctx.beginPath();
    ctx.moveTo(0, -12.3);
    ctx.lineTo(4.0, 0.9);
    ctx.lineTo(0, 0.9);
    ctx.closePath();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.1)';
    ctx.fill();

    ctx.restore();
  }
}

// ============================================================================
// 5. PICKUPS (Diamond, Flavor Orb, Heart)
// ============================================================================

function renderPickups(ctx: CanvasRenderingContext2D, level: LevelState, palette: WorldPalette): void {
  const time = level.timeElapsed;
  for (const pk of level.pickups) {
    if (pk.collected) continue;
    renderPickup(ctx, pk, palette, time);
  }
}

function renderPickup(
  ctx: CanvasRenderingContext2D,
  pk: Pickup,
  palette: WorldPalette,
  time: number
): void {
  ctx.save();
  ctx.translate(pk.x, pk.y);

  if (pk.kind === 'diamond') {
    const spin = Math.sin(time * 3.8 + pk.bobPhase);
    const scaleX = 0.65 + 0.35 * Math.abs(spin);

    // Soft cyan glow
    ctx.beginPath();
    ctx.arc(0, 0, 13, 0, TWO_PI);
    ctx.fillStyle = palette.diamondColor;
    ctx.globalAlpha = 0.2;
    ctx.fill();
    ctx.globalAlpha = 1;

    ctx.save();
    ctx.scale(scaleX, 1);

    // Outer multifaceted diamond
    ctx.beginPath();
    ctx.moveTo(0, -10.5);
    ctx.lineTo(8.5, -1.5);
    ctx.lineTo(0, 10.5);
    ctx.lineTo(-8.5, -1.5);
    ctx.closePath();
    ctx.fillStyle = palette.diamondColor;
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Bright upper-left facet
    ctx.beginPath();
    ctx.moveTo(0, -10);
    ctx.lineTo(-7.5, -1.5);
    ctx.lineTo(0, -1.5);
    ctx.closePath();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.fill();

    // Lower darker facet
    ctx.beginPath();
    ctx.moveTo(0, 10);
    ctx.lineTo(7.5, -1.5);
    ctx.lineTo(0, -1.5);
    ctx.closePath();
    ctx.fillStyle = 'rgba(15, 25, 45, 0.22)';
    ctx.fill();
    ctx.restore();

    // Animated sparkle glint
    const glint = Math.max(0, Math.sin(time * 5.2 + pk.bobPhase));
    if (glint > 0.3) {
      ctx.fillStyle = '#ffffff';
      drawFourPointStar(ctx, 5, -7, 4.5 * glint, 1.1 * glint);
      ctx.fill();
    }
  } else if (pk.kind === 'flavor') {
    const pulse = 1 + 0.14 * Math.sin(time * 6.2 + pk.bobPhase);

    // Warm outer pulsing glow ring
    ctx.beginPath();
    ctx.arc(0, 0, 14 * pulse, 0, TWO_PI);
    ctx.strokeStyle = palette.flavorColor;
    ctx.globalAlpha = 0.5;
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, 11.5 * pulse, 0, TWO_PI);
    ctx.fillStyle = 'rgba(255, 165, 50, 0.28)';
    ctx.globalAlpha = 1;
    ctx.fill();

    // Golden-orange seasoning star orb
    ctx.save();
    ctx.rotate(time * 1.8 + pk.bobPhase);
    ctx.fillStyle = '#ff9f43';
    ctx.strokeStyle = '#fff5d6';
    ctx.lineWidth = 1.6;
    drawFourPointStar(ctx, 0, 0, 10.5 * pulse, 5.2 * pulse);
    ctx.fill();
    ctx.stroke();

    // Inner bright core
    ctx.beginPath();
    ctx.arc(0, 0, 4.2, 0, TWO_PI);
    ctx.fillStyle = palette.flavorColor;
    ctx.fill();
    ctx.restore();

    // Tiny orbiting spice spark
    const oa = time * 4 + pk.bobPhase;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(Math.cos(oa) * 12, Math.sin(oa) * 12, 2, 0, TWO_PI);
    ctx.fill();
  } else {
    // Crisp pulsing red heart
    const pulse = 1 + 0.13 * Math.sin(time * 6.5 + pk.bobPhase);

    ctx.beginPath();
    ctx.arc(0, 0, 13 * pulse, 0, TWO_PI);
    ctx.fillStyle = 'rgba(255, 77, 109, 0.24)';
    ctx.fill();

    ctx.save();
    ctx.scale(pulse, pulse);
    ctx.beginPath();
    ctx.moveTo(0, 8.5);
    ctx.bezierCurveTo(-11, 1.5, -11.5, -7.5, -5.2, -8.2);
    ctx.bezierCurveTo(-2, -8.5, 0, -5.6, 0, -4.2);
    ctx.bezierCurveTo(0, -5.6, 2, -8.5, 5.2, -8.2);
    ctx.bezierCurveTo(11.5, -7.5, 11, 1.5, 0, 8.5);
    ctx.closePath();
    ctx.fillStyle = '#ff4d6d';
    ctx.fill();
    ctx.strokeStyle = '#fff0f3';
    ctx.lineWidth = 1.7;
    ctx.stroke();

    // White specular highlight
    ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.beginPath();
    ctx.ellipse(-3.6, -4.2, 2.2, 1.3, -0.5, 0, TWO_PI);
    ctx.fill();
    ctx.restore();
  }

  ctx.restore();
}

// ============================================================================
// 6. ENEMIES (Crawler, Turret, Spitter, Laser Tower, Bomber, Crystal)
// ============================================================================

function renderEnemies(
  ctx: CanvasRenderingContext2D,
  level: LevelState,
  planetMap: Map<number, Planet>,
  palette: WorldPalette
): void {
  const time = level.timeElapsed;

  for (const e of level.enemies) {
    if (e.dead) continue;
    const host = planetMap.get(e.planetId);
    if (host && host.crumbleState === 'collapsed') continue;
    renderEnemy(ctx, e, palette, time);
  }
}

function renderEnemy(
  ctx: CanvasRenderingContext2D,
  e: Enemy,
  palette: WorldPalette,
  time: number
): void {
  const flash = e.hitFlash > 0;
  const chargeProg = clamp(e.chargeProgress, 0, 1);
  const rot = normalAngle(e.nx, e.ny);

  ctx.save();
  ctx.translate(e.x, e.y);
  ctx.rotate(rot);

  if (e.kind === 'crawler') {
    const scuttle = Math.sin(time * 14 + e.id) * 2.4;

    // Tiny animated scuttling legs
    ctx.strokeStyle = flash ? '#ffffff' : '#140c1f';
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    for (let i = -1; i <= 1; i++) {
      const lx = i * 6.5;
      const swing = i % 2 === 0 ? scuttle : -scuttle;
      ctx.beginPath();
      ctx.moveTo(lx, 6);
      ctx.lineTo(lx + swing * 0.7, 13.5);
      ctx.stroke();
    }

    // Spiky dark silhouette shell
    ctx.beginPath();
    ctx.arc(0, 6, e.radius + 1, Math.PI, 0, false);
    ctx.closePath();
    ctx.fillStyle = flash ? '#ffffff' : '#1b1128';
    ctx.fill();

    // Jagged dorsal spikes along back
    ctx.beginPath();
    const spikeAngles = [-2.55, -2.05, -1.57, -1.09, -0.59];
    for (const sa of spikeAngles) {
      const bx1 = Math.cos(sa - 0.16) * (e.radius - 1);
      const by1 = 6 + Math.sin(sa - 0.16) * (e.radius - 1);
      const tipX = Math.cos(sa) * (e.radius + 6.5);
      const tipY = 6 + Math.sin(sa) * (e.radius + 6.5);
      const bx2 = Math.cos(sa + 0.16) * (e.radius - 1);
      const by2 = 6 + Math.sin(sa + 0.16) * (e.radius - 1);
      ctx.moveTo(bx1, by1);
      ctx.lineTo(tipX, tipY);
      ctx.lineTo(bx2, by2);
    }
    ctx.fillStyle = flash ? '#ffffff' : '#ff4d6d';
    ctx.fill();

    // Subtle crisp outline on shell
    ctx.beginPath();
    ctx.arc(0, 6, e.radius + 0.5, Math.PI, 0, false);
    ctx.closePath();
    ctx.strokeStyle = flash ? '#ffffff' : '#ff5e7e';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Two glowing menacing eyes shifted toward movement dir
    const lookX = e.dir * 2.5;
    if (!flash) {
      ctx.fillStyle = chargeProg > 0.05 ? '#ff9f43' : '#ff5e7e';
      ctx.beginPath();
      ctx.ellipse(-4.2 + lookX, 0.5, 3.2, 2.5, 0.25, 0, TWO_PI);
      ctx.ellipse(4.2 + lookX, 0.5, 3.2, 2.5, -0.25, 0, TWO_PI);
      ctx.fill();

      ctx.fillStyle = '#fff5d6';
      ctx.beginPath();
      ctx.arc(-3.8 + lookX, 0.2, 1.3, 0, TWO_PI);
      ctx.arc(4.6 + lookX, 0.2, 1.3, 0, TWO_PI);
      ctx.fill();

      // Brief orange alert glint when crawler is telegraphing/charging
      if (chargeProg > 0.05) {
        const pulse = 0.75 + 0.25 * Math.sin(time * 26 + e.id);
        const gx = lookX * 1.4;
        const gy = -e.radius - 4;
        ctx.save();
        ctx.globalAlpha = clamp(0.45 + chargeProg * 0.55, 0, 1);
        ctx.fillStyle = '#ff9f43';
        drawFourPointStar(ctx, gx, gy, (6.5 + chargeProg * 3.5) * pulse, 2.0 * pulse);
        ctx.fill();
        ctx.fillStyle = '#fff8dc';
        drawFourPointStar(ctx, gx, gy, (3.6 + chargeProg * 1.8) * pulse, 1.1 * pulse);
        ctx.fill();
        ctx.restore();
      }
    }
  } else if (e.kind === 'turret') {
    const charge = clamp(1 - e.fireTimer / Math.max(0.1, e.fireInterval), 0, 1);
    const aboutToFire = e.fireTimer < 0.7 || chargeProg > 0.05;

    // Subtle pulsing amber/red telegraph ring when charging to launch
    if (!flash && chargeProg > 0.05) {
      const pulse = 0.5 + 0.5 * Math.sin(time * (18 + chargeProg * 18) + e.id);
      const ringR = 13 + (1 - chargeProg) * 7 + pulse * 2.5;
      ctx.save();
      ctx.beginPath();
      ctx.arc(0, -6.5, ringR, 0, TWO_PI);
      ctx.strokeStyle = chargeProg > 0.65 ? '#ff4757' : '#ff9f43';
      ctx.globalAlpha = 0.32 + chargeProg * 0.52;
      ctx.lineWidth = 2.0 + chargeProg * 1.4;
      ctx.stroke();
      ctx.restore();
    }

    // Armored base bolted onto planet
    ctx.beginPath();
    ctx.moveTo(-15, 12);
    ctx.lineTo(-11, -3);
    ctx.lineTo(11, -3);
    ctx.lineTo(15, 12);
    ctx.closePath();
    ctx.fillStyle = flash ? '#ffffff' : '#1c1528';
    ctx.fill();
    ctx.strokeStyle = flash ? '#ffffff' : palette.planetRim;
    ctx.lineWidth = 2;
    ctx.stroke();

    // Launcher barrel crown
    traceRoundedRect(ctx, -8, -14, 16, 13, 4);
    ctx.fillStyle = flash ? '#ffffff' : '#2c1f3d';
    ctx.fill();
    ctx.strokeStyle = flash ? '#ffffff' : chargeProg > 0.5 ? '#ffd166' : '#ff6b81';
    ctx.lineWidth = 1.8;
    ctx.stroke();

    // Glowing red aiming lens + charge dot
    if (!flash) {
      const lensPulse = aboutToFire ? 1 + 0.25 * Math.sin(time * 24) : 1;
      ctx.beginPath();
      ctx.arc(0, -6.5, 5.2 * lensPulse, 0, TWO_PI);
      ctx.fillStyle = aboutToFire ? '#ff3838' : '#d63031';
      ctx.fill();

      // Charge ring around lens
      ctx.beginPath();
      ctx.arc(0, -6.5, 7.5, -Math.PI / 2, -Math.PI / 2 + Math.max(charge, chargeProg) * TWO_PI);
      ctx.strokeStyle = aboutToFire ? '#ffd166' : 'rgba(255, 107, 129, 0.65)';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Bright central aiming dot
      ctx.beginPath();
      ctx.arc(0, -6.5, 2.2 * lensPulse, 0, TWO_PI);
      ctx.fillStyle = aboutToFire ? '#ffffff' : '#ffcccc';
      ctx.fill();

      // Bolts on base
      ctx.fillStyle = palette.accent;
      ctx.beginPath();
      ctx.arc(-8.5, 7, 1.5, 0, TWO_PI);
      ctx.arc(8.5, 7, 1.5, 0, TWO_PI);
      ctx.fill();
    }
  } else if (e.kind === 'spitter') {
    // SPITTER: Plump horned dark silhouette creature hugging planet surface,
    // 3 expressive orange/magenta glowing eyes & pulsing mouth orb + 3-way fan charge halo
    const breath = Math.sin(time * 5.2 + e.id) * 0.05;
    const swell = 1 + chargeProg * 0.14;

    // Expanding/pulsing warm charge halo behind body when telegraphing fan shot
    if (!flash && chargeProg > 0) {
      const pulse = 0.5 + 0.5 * Math.sin(time * (16 + chargeProg * 26) + e.id);
      const haloR = e.radius + 7 + chargeProg * 11 + pulse * 3.5;

      ctx.save();
      const grad = ctx.createRadialGradient(0, -1, 4, 0, -1, haloR + 6);
      grad.addColorStop(0, `rgba(255, 159, 67, ${0.18 + chargeProg * 0.28})`);
      grad.addColorStop(0.65, `rgba(255, 94, 126, ${0.12 + chargeProg * 0.22})`);
      grad.addColorStop(1, 'rgba(255, 94, 126, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, -1, haloR + 6, 0, TWO_PI);
      ctx.fill();

      ctx.beginPath();
      ctx.arc(0, -1, haloR, 0, TWO_PI);
      ctx.strokeStyle = chargeProg > 0.65 ? '#ffd166' : '#ff7f50';
      ctx.globalAlpha = 0.38 + chargeProg * 0.55;
      ctx.lineWidth = 1.8 + chargeProg * 1.8;
      ctx.stroke();

      // Subtle 3-way fan aim ticks when charge is near firing
      if (chargeProg > 0.25) {
        const localAim = e.aimAngle - rot;
        ctx.globalAlpha = (chargeProg - 0.25) * 0.95;
        ctx.strokeStyle = '#ffd166';
        ctx.lineWidth = 2;
        ctx.lineCap = 'round';
        for (let k = -1; k <= 1; k++) {
          const fanA = localAim + k * 0.34;
          const r1 = e.radius + 4;
          const r2 = e.radius + 10 + chargeProg * 7;
          ctx.beginPath();
          ctx.moveTo(Math.cos(fanA) * r1, -1 + Math.sin(fanA) * r1);
          ctx.lineTo(Math.cos(fanA) * r2, -1 + Math.sin(fanA) * r2);
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    ctx.save();
    ctx.scale((1 + breath) * swell, (1 - breath) * swell);

    // Curved stubby horns flanking plump silhouette
    ctx.fillStyle = flash ? '#ffffff' : '#1b1029';
    ctx.strokeStyle = flash ? '#ffffff' : '#ff6b81';
    ctx.lineWidth = 1.6;

    // Left horn
    ctx.beginPath();
    ctx.moveTo(-11, -5);
    ctx.quadraticCurveTo(-20, -14, -15, -21);
    ctx.quadraticCurveTo(-11, -14, -6, -10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Right horn
    ctx.beginPath();
    ctx.moveTo(11, -5);
    ctx.quadraticCurveTo(20, -14, 15, -21);
    ctx.quadraticCurveTo(11, -14, 6, -10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Plump dome body hugging planet surface
    ctx.beginPath();
    ctx.moveTo(-16, 11);
    ctx.bezierCurveTo(-18, -3, -12, -13, 0, -13.5);
    ctx.bezierCurveTo(12, -13, 18, -3, 16, 11);
    ctx.quadraticCurveTo(0, 13.5, -16, 11);
    ctx.closePath();
    ctx.fillStyle = flash ? '#ffffff' : '#1b1029';
    ctx.fill();
    ctx.strokeStyle = flash ? '#ffffff' : chargeProg > 0.4 ? '#ffd166' : '#ff7f50';
    ctx.lineWidth = 1.9;
    ctx.stroke();

    if (!flash) {
      // 3 expressive bright orange/magenta glowing eyes across upper brow
      const eyeGlow = 1 + chargeProg * 0.25;
      const eyes = [
        { x: -7.5, y: -4.2, r: 2.6, col: '#ff6b9d' },
        { x: 0, y: -7.4, r: 3.3, col: '#ff9f43' },
        { x: 7.5, y: -4.2, r: 2.6, col: '#ff6b9d' },
      ];
      for (const eye of eyes) {
        ctx.beginPath();
        ctx.arc(eye.x, eye.y, eye.r * eyeGlow, 0, TWO_PI);
        ctx.fillStyle = eye.col;
        ctx.fill();

        ctx.beginPath();
        ctx.arc(eye.x, eye.y - 0.3, eye.r * 0.48, 0, TWO_PI);
        ctx.fillStyle = '#fff9db';
        ctx.fill();
      }

      // Pulsing glowing mouth orb
      const mouthPulse = 1 + 0.16 * Math.sin(time * (9 + chargeProg * 26) + e.id);
      const mouthR = (3.6 + chargeProg * 4.2) * mouthPulse;

      // Dark mouth cavity rim
      ctx.beginPath();
      ctx.ellipse(0, 4.2, 6.2 + chargeProg * 2.2, 4.4 + chargeProg * 2.4, 0, 0, TWO_PI);
      ctx.fillStyle = '#2d0b24';
      ctx.fill();
      ctx.strokeStyle = '#ff5e7e';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      // Glowing plasma orb inside mouth
      ctx.beginPath();
      ctx.arc(0, 4.2, mouthR + 2.5, 0, TWO_PI);
      ctx.fillStyle = chargeProg > 0 ? 'rgba(255, 165, 60, 0.45)' : 'rgba(255, 94, 126, 0.25)';
      ctx.fill();

      ctx.beginPath();
      ctx.arc(0, 4.2, mouthR, 0, TWO_PI);
      ctx.fillStyle = chargeProg > 0.55 ? '#ffd166' : '#ff9f43';
      ctx.fill();

      ctx.beginPath();
      ctx.arc(0, 4.2, mouthR * 0.5, 0, TWO_PI);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
    }
    ctx.restore();
  } else if (e.kind === 'laser_tower') {
    // LASER TOWER: Sleek dark geometric obelisk/prism bolted to planet surface
    // with vivid crimson/cyan crystal emitter tip & contracting energy ring on charge
    const tipY = -19;

    // Armored plinth bolted onto planet
    ctx.beginPath();
    ctx.moveTo(-14, 12);
    ctx.lineTo(-10, 2);
    ctx.lineTo(10, 2);
    ctx.lineTo(14, 12);
    ctx.closePath();
    ctx.fillStyle = flash ? '#ffffff' : '#161124';
    ctx.fill();
    ctx.strokeStyle = flash ? '#ffffff' : palette.planetRim;
    ctx.lineWidth = 1.9;
    ctx.stroke();

    // Sleek dark geometric obelisk spire
    ctx.beginPath();
    ctx.moveTo(-8.5, 3);
    ctx.lineTo(-5.5, -14);
    ctx.lineTo(0, -17.5);
    ctx.lineTo(5.5, -14);
    ctx.lineTo(8.5, 3);
    ctx.closePath();
    ctx.fillStyle = flash ? '#ffffff' : '#1d1530';
    ctx.fill();
    ctx.strokeStyle = flash ? '#ffffff' : chargeProg > 0.1 ? '#ff4757' : '#5cf2ff';
    ctx.lineWidth = 1.8;
    ctx.stroke();

    // Side prism stabilizer fins
    ctx.beginPath();
    ctx.moveTo(-8, 1);
    ctx.lineTo(-13, -5);
    ctx.lineTo(-7, -7);
    ctx.closePath();
    ctx.moveTo(8, 1);
    ctx.lineTo(13, -5);
    ctx.lineTo(7, -7);
    ctx.closePath();
    ctx.fillStyle = flash ? '#ffffff' : '#161124';
    ctx.fill();
    ctx.strokeStyle = flash ? '#ffffff' : '#5cf2ff';
    ctx.lineWidth = 1.3;
    ctx.stroke();

    if (!flash) {
      // Central glowing energy conduit slit along obelisk
      ctx.strokeStyle = chargeProg > 0.2 ? '#ff4757' : '#5cf2ff';
      ctx.lineWidth = 2.2 + chargeProg * 1.4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, 5);
      ctx.lineTo(0, -12);
      ctx.stroke();

      // Base mounting bolts
      ctx.fillStyle = '#5cf2ff';
      ctx.beginPath();
      ctx.arc(-8.5, 7.5, 1.5, 0, TWO_PI);
      ctx.arc(8.5, 7.5, 1.5, 0, TWO_PI);
      ctx.fill();

      // Contracting energy ring & flare around crystal emitter during charge
      if (chargeProg > 0) {
        const pulse = 0.5 + 0.5 * Math.sin(time * (22 + chargeProg * 28) + e.id);
        const contractR = Math.max(5.5, 22 * (1 - chargeProg * 0.74));

        ctx.save();
        ctx.translate(0, tipY);

        // Soft crimson/cyan glow halo
        ctx.beginPath();
        ctx.arc(0, 0, 9 + chargeProg * 8 + pulse * 2.5, 0, TWO_PI);
        ctx.fillStyle = chargeProg > 0.45 ? 'rgba(255, 71, 87, 0.35)' : 'rgba(92, 242, 255, 0.28)';
        ctx.fill();

        // Contracting energy ring
        ctx.rotate(time * (3.5 + chargeProg * 6));
        ctx.beginPath();
        ctx.arc(0, 0, contractR, 0, TWO_PI);
        ctx.strokeStyle = chargeProg > 0.5 ? '#ff4757' : '#5cf2ff';
        ctx.globalAlpha = 0.45 + chargeProg * 0.55;
        ctx.lineWidth = 2.2 + chargeProg * 1.2;
        ctx.setLineDash([7, 5]);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }

      // Vivid crimson/cyan crystal emitter tip perched at apex
      const tipScale = 1 + chargeProg * 0.32 + 0.08 * Math.sin(time * 10 + e.id);
      ctx.save();
      ctx.translate(0, tipY);
      ctx.scale(tipScale, tipScale);

      ctx.beginPath();
      ctx.moveTo(0, -7.5);
      ctx.lineTo(5.2, 0);
      ctx.lineTo(0, 6.2);
      ctx.lineTo(-5.2, 0);
      ctx.closePath();
      ctx.fillStyle = chargeProg > 0.35 ? '#ff4757' : '#ff5e7e';
      ctx.fill();
      ctx.strokeStyle = chargeProg > 0.6 ? '#ffffff' : '#5cf2ff';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      // Inner crystal bright facet
      ctx.beginPath();
      ctx.moveTo(0, -4.2);
      ctx.lineTo(2.4, 0);
      ctx.lineTo(0, 3.2);
      ctx.lineTo(-2.4, 0);
      ctx.closePath();
      ctx.fillStyle = chargeProg > 0.5 ? '#ffffff' : '#b8fbff';
      ctx.fill();

      ctx.restore();
    }
  } else if (e.kind === 'bomber') {
    // BOMBER: Stout dark armored mortar-beetle with tilted barrel silhouette
    // & glowing amber fuse spark pulsing brighter during charge
    const tiltDir = e.dir >= 0 ? 1 : -1;
    const recoil = chargeProg > 0 ? chargeProg * 1.8 : 0;

    // Subtle pulsing amber telegraph aura during charge
    if (!flash && chargeProg > 0) {
      const pulse = 0.5 + 0.5 * Math.sin(time * (18 + chargeProg * 22) + e.id);
      ctx.save();
      ctx.beginPath();
      ctx.arc(0, 0, e.radius + 6 + pulse * 4 + chargeProg * 5, 0, TWO_PI);
      ctx.strokeStyle = '#ff9f43';
      ctx.globalAlpha = 0.26 + chargeProg * 0.5;
      ctx.lineWidth = 2.0 + chargeProg * 1.4;
      ctx.stroke();
      ctx.restore();
    }

    // Tilted mortar barrel silhouette emerging from armored back
    ctx.save();
    ctx.translate(tiltDir * 2, -3 + recoil * 0.6);
    ctx.rotate(tiltDir * 0.42);

    // Barrel tube
    traceRoundedRect(ctx, -6, -18, 12, 16, 2.5);
    ctx.fillStyle = flash ? '#ffffff' : '#251a36';
    ctx.fill();
    ctx.strokeStyle = flash ? '#ffffff' : '#ff9f43';
    ctx.lineWidth = 1.9;
    ctx.stroke();

    // Reinforced muzzle collar
    traceRoundedRect(ctx, -7.8, -20.5, 15.6, 5, 2);
    ctx.fillStyle = flash ? '#ffffff' : '#181026';
    ctx.fill();
    ctx.strokeStyle = flash ? '#ffffff' : chargeProg > 0.5 ? '#ffd166' : '#ff9f43';
    ctx.lineWidth = 1.7;
    ctx.stroke();

    // Glowing amber fuse spark at muzzle/breech
    if (!flash) {
      const sparkFlicker = 0.8 + 0.35 * Math.sin(time * (28 + chargeProg * 36) + e.id);
      const sparkR = (3.2 + chargeProg * 5.2) * sparkFlicker;

      // Short curved fuse wire
      ctx.strokeStyle = '#d4a373';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, -20.5);
      ctx.quadraticCurveTo(tiltDir * 3, -24.5, tiltDir * 1.5, -26.5);
      ctx.stroke();

      // Glowing amber fuse spark aura + crisp star core
      const sx = tiltDir * 1.5;
      const sy = -26.5;
      ctx.beginPath();
      ctx.arc(sx, sy, sparkR * 1.45, 0, TWO_PI);
      ctx.fillStyle = `rgba(255, 159, 67, ${0.32 + chargeProg * 0.48})`;
      ctx.fill();

      ctx.fillStyle = chargeProg > 0.55 ? '#ffd166' : '#ff9f43';
      drawFourPointStar(ctx, sx, sy, sparkR * 1.35, sparkR * 0.45);
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(sx, sy, sparkR * 0.4, 0, TWO_PI);
      ctx.fill();
    }
    ctx.restore();

    // Sturdy beetle claws gripping surface
    ctx.strokeStyle = flash ? '#ffffff' : '#140c1f';
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-11, 7);
    ctx.lineTo(-14.5, 13);
    ctx.moveTo(-4, 8);
    ctx.lineTo(-5, 13.5);
    ctx.moveTo(4, 8);
    ctx.lineTo(5, 13.5);
    ctx.moveTo(11, 7);
    ctx.lineTo(14.5, 13);
    ctx.stroke();

    // Stout armored beetle shell
    ctx.beginPath();
    ctx.moveTo(-16.5, 10);
    ctx.bezierCurveTo(-17.5, -3, -11, -10.5, 0, -10.5);
    ctx.bezierCurveTo(11, -10.5, 17.5, -3, 16.5, 10);
    ctx.closePath();
    ctx.fillStyle = flash ? '#ffffff' : '#1a1226';
    ctx.fill();
    ctx.strokeStyle = flash ? '#ffffff' : '#ff9f43';
    ctx.lineWidth = 2.0;
    ctx.stroke();

    if (!flash) {
      // Segmented shell armor ridge
      ctx.strokeStyle = 'rgba(255, 209, 102, 0.45)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-13, 3.5);
      ctx.quadraticCurveTo(0, -0.5, 13, 3.5);
      ctx.stroke();

      // Fierce glowing amber beetle eyes
      const eyeShift = tiltDir * 3.2;
      ctx.fillStyle = chargeProg > 0.5 ? '#ffd166' : '#ff9f43';
      ctx.beginPath();
      ctx.ellipse(-4.5 + eyeShift, 0.2, 2.8, 2.0, 0.22, 0, TWO_PI);
      ctx.ellipse(4.5 + eyeShift, 0.2, 2.8, 2.0, -0.22, 0, TWO_PI);
      ctx.fill();

      ctx.fillStyle = '#fff9db';
      ctx.beginPath();
      ctx.arc(-4.2 + eyeShift, 0, 1.0, 0, TWO_PI);
      ctx.arc(4.8 + eyeShift, 0, 1.0, 0, TWO_PI);
      ctx.fill();
    }
  } else {
    // Crystal cluster (loot enemy)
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

      // Specular facet highlight
      if (!flash) {
        ctx.beginPath();
        ctx.moveTo(0, -sh.h);
        ctx.lineTo(-sh.w * 0.65, -sh.h * 0.7);
        ctx.lineTo(0, -sh.h * 0.15);
        ctx.closePath();
        ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
        ctx.fill();
      }
      ctx.restore();
    }
  }

  // Orbiting dizzy stars when stunned
  if (e.stunTimer > 0) {
    for (let i = 0; i < 3; i++) {
      const a = time * 6.5 + (i * TWO_PI) / 3;
      const sx = Math.cos(a) * 12;
      const sy = -e.radius - 8 + Math.sin(a) * 3.5;
      ctx.fillStyle = '#ffd166';
      drawFourPointStar(ctx, sx, sy, 4.2, 1.6);
      ctx.fill();
    }
  }

  ctx.restore();

  // Sleek HP bar positioned cleanly outward along planet normal
  if (e.hp < e.maxHp) {
    const barDist = e.radius + (e.kind === 'laser_tower' ? 22 : 16);
    const barColor =
      e.kind === 'crystal'
        ? '#5cf2ff'
        : e.kind === 'bomber'
          ? '#ff9f43'
          : e.kind === 'laser_tower'
            ? '#ff4757'
            : '#ff5e7e';
    drawHpBar(
      ctx,
      e.x + e.nx * barDist,
      e.y + e.ny * barDist,
      e.hp / Math.max(1, e.maxHp),
      28,
      4.5,
      barColor
    );
  }
}

// ============================================================================
// 7. THE HUNGRY MONSTER & BOSS MONSTER (Iconic Centerpiece!)
// ============================================================================

function renderMonsterAndBoss(
  ctx: CanvasRenderingContext2D,
  level: LevelState,
  player: PlayerState,
  planetMap: Map<number, Planet>,
  palette: WorldPalette
): void {
  const m = level.monster;
  const host = planetMap.get(m.planetId);
  const time = level.timeElapsed;

  // Boss shield barrier & parasitic core tethers (drawn behind cores & monster)
  if (m.isBoss && host && !m.fed) {
    if (!m.vulnerable) {
      // Glowing shield barrier around Boss planet
      const shieldR = host.radius + 32;
      const pulse = 0.5 + 0.5 * Math.sin(time * 5);

      ctx.save();
      ctx.translate(host.x, host.y);

      ctx.beginPath();
      ctx.arc(0, 0, shieldR, 0, TWO_PI);
      ctx.fillStyle = 'rgba(255, 94, 126, 0.07)';
      ctx.fill();

      ctx.rotate(time * 0.45);
      ctx.beginPath();
      ctx.arc(0, 0, shieldR, 0, TWO_PI);
      ctx.strokeStyle = '#ff6b81';
      ctx.globalAlpha = 0.55 + pulse * 0.25;
      ctx.lineWidth = 3.2;
      ctx.setLineDash([18, 10]);
      ctx.stroke();

      ctx.rotate(-time * 0.9);
      ctx.beginPath();
      ctx.arc(0, 0, shieldR + 7, 0, TWO_PI);
      ctx.strokeStyle = '#ff9ff3';
      ctx.globalAlpha = 0.35;
      ctx.lineWidth = 2;
      ctx.setLineDash([7, 14]);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      // Tether beams from Boss center to each alive Parasitic Core
      for (const c of m.cores) {
        if (c.dead) continue;
        renderCoreTether(ctx, host.x, host.y, c.x, c.y, time);
      }
    }
  }

  // Render Monster body
  renderMonsterBody(ctx, m, player, palette, time);

  // Render alive Boss Parasitic Cores
  if (m.isBoss && !m.fed) {
    for (const c of m.cores) {
      if (c.dead) continue;
      renderBossCore(ctx, c, time);
    }
  }

  // Pulsing golden callout once Boss is vulnerable!
  if (m.isBoss && m.vulnerable && !m.fed) {
    const bob = Math.sin(time * 6.5) * 5;
    const callX = m.x + m.nx * (m.radius + 46 + bob);
    const callY = m.y + m.ny * (m.radius + 46 + bob);
    const pulse = 1 + 0.06 * Math.sin(time * 8);

    ctx.save();
    ctx.translate(callX, callY);
    ctx.scale(pulse, pulse);

    const text = '跳进嘴里喂食!';
    ctx.font = '900 15px "Inter", "PingFang SC", system-ui, sans-serif';
    const tw = ctx.measureText(text).width;
    const bw = tw + 24;
    const bh = 30;

    traceRoundedRect(ctx, -bw * 0.5, -bh * 0.5, bw, bh, 15);
    ctx.fillStyle = 'rgba(20, 12, 30, 0.88)';
    ctx.fill();
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 2.4;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffd166';
    ctx.fillText(text, 0, 1);

    // Small golden pointer chevron toward monster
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

function renderCoreTether(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  time: number
): void {
  ctx.save();
  // Soft outer beam
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.strokeStyle = 'rgba(255, 107, 129, 0.28)';
  ctx.lineWidth = 7;
  ctx.stroke();

  // Inner animated energy line
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.strokeStyle = '#ff9ff3';
  ctx.lineWidth = 2.2;
  ctx.setLineDash([8, 6]);
  ctx.lineDashOffset = time * 42;
  ctx.stroke();
  ctx.setLineDash([]);

  // Energy pulse orb flowing toward boss
  const t = (time * 0.9) % 1;
  const px = x2 + (x1 - x2) * t;
  const py = y2 + (y1 - y2) * t;
  ctx.beginPath();
  ctx.arc(px, py, 3.8, 0, TWO_PI);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.restore();
}

function renderBossCore(ctx: CanvasRenderingContext2D, c: MonsterCore, time: number): void {
  const flash = c.hitFlash > 0;
  const pulse = 1 + 0.1 * Math.sin(time * 7 + c.id);

  ctx.save();
  ctx.translate(c.x, c.y);

  // Outer rotating energy ring
  ctx.save();
  ctx.rotate(time * 2.4 + c.id);
  ctx.beginPath();
  ctx.arc(0, 0, (c.radius + 5) * pulse, 0, TWO_PI);
  ctx.strokeStyle = flash ? '#ffffff' : '#ff9ff3';
  ctx.lineWidth = 2.2;
  ctx.setLineDash([7, 5]);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  // Spiky parasitic orb body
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
  ctx.strokeStyle = flash ? '#ffffff' : '#ff5e7e';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();

  // Glowing inner core crystal
  ctx.beginPath();
  ctx.arc(0, 0, c.radius * 0.52 * pulse, 0, TWO_PI);
  ctx.fillStyle = flash ? '#ffffff' : '#ff6b81';
  ctx.fill();

  ctx.beginPath();
  ctx.arc(0, 0, c.radius * 0.24, 0, TWO_PI);
  ctx.fillStyle = '#fff0f6';
  ctx.fill();

  ctx.restore();

  // Core HP bar
  drawHpBar(ctx, c.x, c.y - c.radius - 13, c.hp / Math.max(1, c.maxHp), 34, 5, '#ff9ff3');
}

function renderMonsterBody(
  ctx: CanvasRenderingContext2D,
  m: Monster,
  player: PlayerState,
  palette: WorldPalette,
  time: number
): void {
  const rot = normalAngle(m.nx, m.ny);
  const scale = m.isBoss ? 1.38 : 1.0;

  // Chomp squeeze elastic animation
  const chompWave = m.chompAnim > 0 ? Math.sin(m.chompAnim * Math.PI * 2.5) * m.chompAnim : 0;
  const breath = Math.sin(time * 3.4) * 0.03;
  const sx = (1 + chompWave * 0.24 + breath) * scale;
  const sy = (1 - chompWave * 0.2 - breath) * scale;

  // Transform player direction into monster's local coordinates for dynamic eye tracking
  const dx = player.x - m.x;
  const dy = player.y - m.y;
  const cos = Math.cos(-rot);
  const sin = Math.sin(-rot);
  const localPx = dx * cos - dy * sin;
  const localPy = dx * sin + dy * cos;

  ctx.save();
  ctx.translate(m.x, m.y);
  ctx.rotate(rot);

  // Anchor squash near base on planet surface
  ctx.translate(0, 14 * scale);
  ctx.scale(sx, sy);
  ctx.translate(0, -14 * scale);

  // Warm inviting halo when monster mouth is open & ready to eat!
  if (m.vulnerable && !m.fed && m.mouthOpen > 0.25) {
    const glowR = 34 + m.mouthOpen * 16;
    const g = ctx.createRadialGradient(0, -4, 4, 0, -4, glowR);
    g.addColorStop(0, 'rgba(255, 209, 102, 0.36)');
    g.addColorStop(1, 'rgba(255, 77, 109, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, -4, glowR, 0, TWO_PI);
    ctx.fill();
  }

  // Boss pre-attack telegraph warning aura (for its 3 attack patterns)
  const bossTelegraph = m.isBoss && !m.vulnerable && !m.fed ? clamp(m.bossTelegraph, 0, 1) : 0;
  const telegraphColor =
    m.bossPatternIndex === 1 ? '#ff9f43' : m.bossPatternIndex === 2 ? '#ff385c' : '#ff4757';
  const telegraphAccent =
    m.bossPatternIndex === 1 ? '#ffd166' : m.bossPatternIndex === 2 ? '#ff9ff3' : '#ff6b81';

  if (bossTelegraph > 0) {
    const pulse = 0.5 + 0.5 * Math.sin(time * (18 + bossTelegraph * 26));
    const auraR = 40 + bossTelegraph * 22 + pulse * 5;

    ctx.save();
    // Soft radial danger glow
    const tg = ctx.createRadialGradient(0, -6, 6, 0, -6, auraR);
    tg.addColorStop(0, `rgba(255, 71, 87, ${0.24 + bossTelegraph * 0.36})`);
    tg.addColorStop(0.6, `rgba(255, 159, 67, ${0.12 + bossTelegraph * 0.2})`);
    tg.addColorStop(1, 'rgba(255, 71, 87, 0)');
    ctx.fillStyle = tg;
    ctx.beginPath();
    ctx.arc(0, -6, auraR, 0, TWO_PI);
    ctx.fill();

    // Expanding crisp warning ring
    const expandR = 31 + bossTelegraph * 21;
    ctx.beginPath();
    ctx.arc(0, -6, expandR, 0, TWO_PI);
    ctx.strokeStyle = telegraphColor;
    ctx.globalAlpha = 0.38 + bossTelegraph * 0.58;
    ctx.lineWidth = 2.4 + bossTelegraph * 2.2;
    ctx.stroke();

    // Counter-rotating dashed inner telegraph halo
    ctx.save();
    ctx.translate(0, -6);
    ctx.rotate(-time * (2.6 + bossTelegraph * 4.2));
    ctx.beginPath();
    ctx.arc(0, 0, 34 + pulse * 4, 0, TWO_PI);
    ctx.strokeStyle = telegraphAccent;
    ctx.globalAlpha = 0.3 + bossTelegraph * 0.5;
    ctx.lineWidth = 1.8;
    ctx.setLineDash([8, 6]);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    ctx.restore();
  }

  // Boss dramatic curved horns + golden crown
  if (m.isBoss) {
    ctx.fillStyle = palette.monsterBody;
    ctx.strokeStyle = m.vulnerable ? '#ffd166' : bossTelegraph > 0 ? telegraphAccent : '#ff6b81';
    ctx.lineWidth = bossTelegraph > 0 ? 2.6 : 2.2;

    // Left horn
    ctx.beginPath();
    ctx.moveTo(-20, -18);
    ctx.quadraticCurveTo(-36, -34, -27, -46);
    ctx.quadraticCurveTo(-20, -34, -12, -24);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Right horn
    ctx.beginPath();
    ctx.moveTo(20, -18);
    ctx.quadraticCurveTo(36, -34, 27, -46);
    ctx.quadraticCurveTo(20, -34, 12, -24);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Crown motif between horns
    ctx.beginPath();
    ctx.moveTo(-11, -29);
    ctx.lineTo(-13, -41);
    ctx.lineTo(-5, -35);
    ctx.lineTo(0, -45);
    ctx.lineTo(5, -35);
    ctx.lineTo(13, -41);
    ctx.lineTo(11, -29);
    ctx.closePath();
    ctx.fillStyle = m.vulnerable ? '#ffd166' : bossTelegraph > 0.35 ? '#ffd166' : '#ff6b81';
    ctx.fill();
    ctx.strokeStyle = palette.monsterBody;
    ctx.lineWidth = 1.6;
    ctx.stroke();
  } else {
    // Classic cute stubby monster ear/horn tufts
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
  }

  // Iconic bold dark silhouetted Monster body perched on the planet
  ctx.beginPath();
  ctx.moveTo(-28, 18);
  ctx.bezierCurveTo(-31, -8, -24, -30, 0, -31);
  ctx.bezierCurveTo(24, -30, 31, -8, 28, 18);
  ctx.quadraticCurveTo(0, 22, -28, 18);
  ctx.closePath();
  ctx.fillStyle = palette.monsterBody;
  ctx.fill();

  // Crisp subtle silhouette rim
  ctx.strokeStyle =
    m.isBoss && m.vulnerable
      ? '#ffd166'
      : bossTelegraph > 0
        ? telegraphColor
        : palette.planetRim;
  ctx.globalAlpha =
    m.isBoss && m.vulnerable ? 0.9 : bossTelegraph > 0 ? 0.55 + bossTelegraph * 0.45 : 0.45;
  ctx.lineWidth = bossTelegraph > 0 ? 2.6 + bossTelegraph * 1.2 : 2.2;
  ctx.stroke();
  ctx.globalAlpha = 1;

  // Wide jagged-teeth mouth opening dynamically via m.mouthOpen
  const open = clamp(m.mouthOpen, 0, 1);
  const mouthW = 16 + open * 8;
  const mouthH = 3.5 + open * 15.5;
  const mouthY = 4;

  ctx.save();
  ctx.beginPath();
  ctx.ellipse(0, mouthY, mouthW, mouthH, 0, 0, TWO_PI);
  ctx.closePath();

  if (m.fed) {
    // Happy satisfied full smile!
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 2.8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, 1, 12, 0.2, Math.PI - 0.2);
    ctx.stroke();

    // Rosy satisfied cheeks
    ctx.fillStyle = 'rgba(255, 107, 129, 0.45)';
    ctx.beginPath();
    ctx.ellipse(-16, -2, 4.5, 2.8, 0, 0, TWO_PI);
    ctx.ellipse(16, -2, 4.5, 2.8, 0, 0, TWO_PI);
    ctx.fill();
  } else {
    // Glowing warm mouth interior
    const bellyGrad = ctx.createRadialGradient(0, mouthY + 2, 2, 0, mouthY, mouthW + 4);
    bellyGrad.addColorStop(0, palette.monsterBelly);
    bellyGrad.addColorStop(0.72, '#9b1d3a');
    bellyGrad.addColorStop(1, '#3d0919');
    ctx.fillStyle = bellyGrad;
    ctx.fill();

    // Clip interior details (tongue + crisp sharp jagged teeth!)
    ctx.clip();

    // Warm tongue hint when mouth opens
    if (open > 0.22) {
      ctx.fillStyle = '#ff8fa3';
      ctx.beginPath();
      ctx.ellipse(0, mouthY + mouthH * 0.72, mouthW * 0.55, mouthH * 0.42, 0, 0, TWO_PI);
      ctx.fill();
    }

    // Upper & lower jagged crisp white teeth
    const toothCount = 5;
    const toothSpan = (mouthW * 1.75) / toothCount;
    const toothH = 4 + open * 4.5;
    ctx.fillStyle = '#fff9f0';

    // Upper teeth
    ctx.beginPath();
    for (let i = 0; i < toothCount; i++) {
      const tx = -mouthW * 0.875 + i * toothSpan;
      ctx.moveTo(tx, mouthY - mouthH - 1);
      ctx.lineTo(tx + toothSpan * 0.5, mouthY - mouthH + toothH);
      ctx.lineTo(tx + toothSpan, mouthY - mouthH - 1);
    }
    ctx.fill();

    // Lower teeth
    ctx.beginPath();
    for (let i = 0; i < toothCount; i++) {
      const tx = -mouthW * 0.875 + (i + 0.5) * toothSpan - toothSpan * 0.5;
      ctx.moveTo(tx, mouthY + mouthH + 1);
      ctx.lineTo(tx + toothSpan * 0.5, mouthY + mouthH - toothH * 0.85);
      ctx.lineTo(tx + toothSpan, mouthY + mouthH + 1);
    }
    ctx.fill();
  }
  ctx.restore();

  // Two large expressive white eyes whose dark pupils dynamically track (player.x, player.y)!
  const eyePositions = [
    { x: -10.5, y: -15.5, r: 7.4 },
    { x: 10.5, y: -15.5, r: 7.4 },
  ];

  for (const eye of eyePositions) {
    if (m.fed) {
      // Happy closed "^ ^" eyes
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(eye.x, eye.y + 2, 5.5, Math.PI + 0.3, -0.3);
      ctx.stroke();
      continue;
    }

    // Crisp white sclera (shifts warm-tinted during boss attack telegraph)
    ctx.beginPath();
    ctx.arc(eye.x, eye.y, eye.r, 0, TWO_PI);
    ctx.fillStyle = bossTelegraph > 0.35 ? '#fff3d6' : '#ffffff';
    ctx.fill();

    // Dynamic pupil tracking player!
    const ex = localPx - eye.x;
    const ey = localPy - eye.y;
    const ed = Math.hypot(ex, ey) || 1;
    const maxOffset = eye.r * 0.42;
    const px = eye.x + (ex / ed) * maxOffset;
    const py = eye.y + (ey / ed) * maxOffset;

    ctx.beginPath();
    ctx.arc(px, py, 3.4, 0, TWO_PI);
    ctx.fillStyle = bossTelegraph > 0.45 ? telegraphColor : '#120b1d';
    ctx.fill();

    // Tiny glossy white glint
    ctx.beginPath();
    ctx.arc(px - 1.1, py - 1.1, 1.2, 0, TWO_PI);
    ctx.fillStyle = '#ffffff';
    ctx.fill();

    // Dramatic Boss glowing eye flare during attack telegraph
    if (bossTelegraph > 0) {
      const flarePulse = 0.85 + 0.25 * Math.sin(time * 32 + eye.x);
      ctx.save();
      ctx.translate(px, py);

      // Fiery eye halo
      ctx.beginPath();
      ctx.arc(0, 0, (6 + bossTelegraph * 6) * flarePulse, 0, TWO_PI);
      ctx.fillStyle = telegraphColor;
      ctx.globalAlpha = 0.28 + bossTelegraph * 0.4;
      ctx.fill();

      // Rotating crisp 4-point star flare
      ctx.rotate(time * 4.5);
      ctx.globalAlpha = 0.55 + bossTelegraph * 0.45;
      ctx.fillStyle = telegraphAccent;
      drawFourPointStar(
        ctx,
        0,
        0,
        (6.5 + bossTelegraph * 9.5) * flarePulse,
        (1.6 + bossTelegraph * 2.0) * flarePulse
      );
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      drawFourPointStar(
        ctx,
        0,
        0,
        (3.5 + bossTelegraph * 5.0) * flarePulse,
        (0.9 + bossTelegraph * 1.1) * flarePulse
      );
      ctx.fill();
      ctx.restore();
    }
  }

  // Fierce brows while Boss shield is active
  if (m.isBoss && !m.vulnerable && !m.fed) {
    ctx.strokeStyle = palette.monsterBody;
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

// ============================================================================
// 8. PLAYER (4 Distinct Silhouettes + Dash Ghosts + Scarf Ribbon + Shield)
// ============================================================================

function renderPlayer(
  ctx: CanvasRenderingContext2D,
  level: LevelState,
  player: PlayerState,
  run: RunState
): void {
  const char = getCharacter(run.characterId);
  const time = level.timeElapsed;

  // 1. Dash Ghosts (always fade cleanly even if eaten)
  for (const g of player.dashGhosts) {
    if (g.alpha <= 0.01) continue;
    ctx.save();
    ctx.translate(g.x, g.y);
    ctx.rotate(normalAngle(g.nx, g.ny));
    ctx.globalAlpha = g.alpha * 0.45;
    ctx.fillStyle = char.accentColor;
    traceRoundedRect(ctx, -10, -14, 20, 24, 9);
    ctx.fill();
    ctx.restore();
  }

  if (player.eaten) return;

  // 2. Scarf / Energy Ribbon Trail behind player
  if (player.scarfTrail.length >= 2) {
    const isBlade = run.characterId === 'blade';
    const isDashing = player.dashTimer > 0;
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
      ctx.globalAlpha = frac * (isDashing ? 0.85 : isBlade ? 0.78 : 0.45);
      ctx.lineWidth = Math.max(1.5, frac * (isBlade ? 8.5 : isDashing ? 9 : 5.5));
      ctx.stroke();
    }
    ctx.restore();
  }

  // 3. Player Silhouette Body aligned cleanly to (player.nx, player.ny)
  const blinkAlpha =
    player.invulnTimer > 0 && Math.floor(time * 20) % 2 === 0 ? 0.42 : 1;

  ctx.save();
  ctx.translate(player.x, player.y);
  ctx.rotate(normalAngle(player.nx, player.ny));
  ctx.globalAlpha = blinkAlpha;

  // Anchor squash & stretch cleanly at player feet
  ctx.translate(0, player.radius);
  ctx.scale(player.squashX, player.squashY);
  ctx.translate(0, -player.radius);

  // Subtle dash glow halo
  if (player.dashTimer > 0) {
    ctx.beginPath();
    ctx.arc(0, 0, 20, 0, TWO_PI);
    ctx.fillStyle = char.accentColor;
    ctx.globalAlpha = blinkAlpha * 0.28;
    ctx.fill();
    ctx.globalAlpha = blinkAlpha;
  }

  drawCharacterSilhouette(ctx, run.characterId, char.accentColor, char.eyeColor, player, time);

  ctx.restore();

  // 4. Energy Shield Bubble (Aegis Overdrive purple hex or Stage cyan bubble)
  if (player.shieldActive) {
    renderPlayerShield(ctx, player, time);
  }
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

  // Animated stubby legs (iconic TNTBF silhouette!)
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
    // PULSE: Rounded explorer silhouette + bobbing glowing cyan antenna + visor accent
    const bob = Math.sin(time * 9 + player.runCycle * 0.5) * 2.4;

    // Springy antenna stem
    ctx.strokeStyle = bodyInk;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(0, -11);
    ctx.quadraticCurveTo(-dir * 4 + bob * 0.4, -18, -dir * 2 + bob, -23);
    ctx.stroke();

    // Glowing cyan antenna tip
    ctx.beginPath();
    ctx.arc(-dir * 2 + bob, -23.5, 4.2, 0, TWO_PI);
    ctx.fillStyle = accent;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(-dir * 2 + bob, -23.5, 1.8, 0, TWO_PI);
    ctx.fillStyle = '#ffffff';
    ctx.fill();

    // Crisp dark ink body
    traceRoundedRect(ctx, -10.5, -13, 21, 21, 9.5);
    ctx.fillStyle = bodyInk;
    ctx.fill();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Subtle visor brow accent
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-6 + dir * 2, -8.5);
    ctx.lineTo(6 + dir * 2, -8.5);
    ctx.stroke();

    drawPlayerEyes(ctx, dir, -2.5, eyeColor, 3.2);
  } else if (charId === 'blade') {
    // BLADE: Sleek angular assassin with twin swept horns & crimson scarf collar
    ctx.fillStyle = bodyInk;
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1.4;

    // Swept back twin horns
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

    // Sleek tapered body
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

    // Flowing crimson scarf collar around lower neck
    ctx.beginPath();
    ctx.moveTo(-10, 3.5);
    ctx.quadraticCurveTo(0, 7.5, 10, 3.5);
    ctx.lineTo(10, 7.5);
    ctx.quadraticCurveTo(0, 11, -10, 7.5);
    ctx.closePath();
    ctx.fillStyle = '#ff5e7e';
    ctx.fill();

    // Expressive sharp eyes
    drawPlayerEyes(ctx, dir, -3.5, eyeColor, 3.0);
  } else if (charId === 'chrono') {
    // CHRONO: Scholar silhouette + floating golden halo ring hovering above head
    const hover = Math.sin(time * 5.2) * 2;

    // Floating golden halo ring
    ctx.save();
    ctx.translate(0, -20 + hover);
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.ellipse(0, 0, 11, 3.6, 0, 0, TWO_PI);
    ctx.stroke();

    // Orbiting tiny golden time bead on halo
    const beadA = time * 4.2;
    ctx.fillStyle = '#fff9db';
    ctx.beginPath();
    ctx.arc(Math.cos(beadA) * 11, Math.sin(beadA) * 3.6, 2.2, 0, TWO_PI);
    ctx.fill();
    ctx.restore();

    // Hooded rounded body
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

    // Golden cloak clasp accent
    ctx.fillStyle = '#ffd166';
    drawFourPointStar(ctx, dir * 1.5, 4.5, 3.6, 1.3);
    ctx.fill();

    drawPlayerEyes(ctx, dir, -4, eyeColor, 3.3);
  } else {
    // VOLT: Sturdy boxy heavy silhouette + twin-coil crown + glowing horizontal visor
    const spark = Math.sin(time * 28) > 0.2;

    // Twin Tesla coil prongs on top
    ctx.fillStyle = bodyInk;
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1.6;
    traceRoundedRect(ctx, -9, -20, 4.5, 8, 1.8);
    ctx.fill();
    ctx.stroke();
    traceRoundedRect(ctx, 4.5, -20, 4.5, 8, 1.8);
    ctx.fill();
    ctx.stroke();

    // Glowing coil tips + tiny electric arc between them
    ctx.fillStyle = '#74f2ff';
    ctx.beginPath();
    ctx.arc(-6.75, -20.5, 2.4, 0, TWO_PI);
    ctx.arc(6.75, -20.5, 2.4, 0, TWO_PI);
    ctx.fill();

    if (spark) {
      ctx.strokeStyle = '#d8f8ff';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-4.5, -20.5);
      ctx.lineTo(0, -22.5 + Math.sin(time * 40) * 1.5);
      ctx.lineTo(4.5, -20.5);
      ctx.stroke();
    }

    // Boxy armored body
    traceRoundedRect(ctx, -11.5, -13, 23, 21.5, 5.5);
    ctx.fillStyle = bodyInk;
    ctx.fill();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2;
    ctx.stroke();

    // Glowing horizontal visor shifted slightly toward facing
    const vx = dir * 1.8;
    traceRoundedRect(ctx, -8.5 + vx, -7.5, 17, 6.2, 3);
    ctx.fillStyle = '#182442';
    ctx.fill();
    ctx.strokeStyle = eyeColor;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Glowing visor bar + twin bright eyes inside
    traceRoundedRect(ctx, -7 + vx, -6.2, 14, 3.6, 1.8);
    ctx.fillStyle = eyeColor;
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(-2.4 + dir * 3.4, -4.4, 1.4, 0, TWO_PI);
    ctx.arc(3.6 + dir * 3.4, -4.4, 1.4, 0, TWO_PI);
    ctx.fill();
  }
}

function drawPlayerEyes(
  ctx: CanvasRenderingContext2D,
  dir: number,
  eyeY: number,
  eyeColor: string,
  eyeR: number
): void {
  const shift = dir * 2.4;
  const ex1 = -3.8 + shift;
  const ex2 = 3.8 + shift;

  ctx.fillStyle = eyeColor;
  ctx.beginPath();
  ctx.arc(ex1, eyeY, eyeR, 0, TWO_PI);
  ctx.arc(ex2, eyeY, eyeR, 0, TWO_PI);
  ctx.fill();

  // Crisp dark pupils looking in facing direction
  ctx.fillStyle = '#120d1d';
  ctx.beginPath();
  ctx.arc(ex1 + dir * 1.2, eyeY, eyeR * 0.45, 0, TWO_PI);
  ctx.arc(ex2 + dir * 1.2, eyeY, eyeR * 0.45, 0, TWO_PI);
  ctx.fill();
}

function renderPlayerShield(ctx: CanvasRenderingContext2D, player: PlayerState, time: number): void {
  const pulse = 1 + 0.06 * Math.sin(time * 7);
  const r = (player.radius + 9.5) * pulse;

  ctx.save();
  ctx.translate(player.x, player.y);

  if (player.aegisActive) {
    // Purple pulsing hexagonal energy shield
    ctx.save();
    ctx.rotate(time * 1.4);
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i * TWO_PI) / 6;
      const hx = Math.cos(a) * (r + 2);
      const hy = Math.sin(a) * (r + 2);
      if (i === 0) ctx.moveTo(hx, hy);
      else ctx.lineTo(hx, hy);
    }
    ctx.closePath();
    ctx.fillStyle = 'rgba(162, 155, 254, 0.22)';
    ctx.fill();
    ctx.strokeStyle = '#c56cf0';
    ctx.lineWidth = 2.6;
    ctx.stroke();

    // Inner bright hex vertices
    ctx.fillStyle = '#e0d4ff';
    for (let i = 0; i < 6; i++) {
      const a = (i * TWO_PI) / 6;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * (r + 2), Math.sin(a) * (r + 2), 2.1, 0, TWO_PI);
      ctx.fill();
    }
    ctx.restore();

    // Subtle remaining Aegis timer arc if timed
    if (player.shieldTimer > 0) {
      const frac = clamp(player.shieldTimer / 5, 0, 1);
      ctx.beginPath();
      ctx.arc(0, 0, r + 6, -Math.PI / 2, -Math.PI / 2 + frac * TWO_PI);
      ctx.strokeStyle = '#a29bfe';
      ctx.lineWidth = 2.2;
      ctx.stroke();
    }
  } else {
    // Classic cyan bubble shield
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, TWO_PI);
    ctx.fillStyle = 'rgba(116, 242, 255, 0.16)';
    ctx.fill();
    ctx.strokeStyle = '#74f2ff';
    ctx.lineWidth = 2.4;
    ctx.stroke();

    // Glossy specular crescent
    ctx.beginPath();
    ctx.arc(0, 0, r - 3.5, -Math.PI * 0.78, -Math.PI * 0.35);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.stroke();
  }

  ctx.restore();
}

// ============================================================================
// 9. COMBAT VISUALS (Auto-Lock Reticle, Projectiles, Slashes, Lightning, FX)
// ============================================================================

function renderAutoLockReticle(
  ctx: CanvasRenderingContext2D,
  player: PlayerState,
  target: LockTarget | null,
  time: number
): void {
  if (!target || player.eaten) return;

  const color =
    target.kind === 'boss_core'
      ? '#ff9ff3'
      : target.kind === 'missile'
        ? '#ffd166'
        : '#5cf2ff';

  // Faint dashed aim line from player to locked target
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(player.x, player.y);
  ctx.lineTo(target.x, target.y);
  ctx.strokeStyle = color;
  ctx.globalAlpha = 0.28;
  ctx.lineWidth = 1.6;
  ctx.setLineDash([6, 8]);
  ctx.lineDashOffset = -time * 40;
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  // Rotating corner-bracket diamond reticle around target
  const pulse = 1 + 0.08 * Math.sin(time * 10);
  const r = (target.radius + 11) * pulse;
  const cornerLen = 7.5;

  ctx.save();
  ctx.translate(target.x, target.y);
  ctx.rotate(Math.PI / 4 + time * 1.35);

  ctx.strokeStyle = color;
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';

  // 4 crisp corner brackets of a diamond
  for (let i = 0; i < 4; i++) {
    ctx.rotate(Math.PI / 2);
    ctx.beginPath();
    ctx.moveTo(r - cornerLen, -r);
    ctx.lineTo(r, -r);
    ctx.lineTo(r, -r + cornerLen);
    ctx.stroke();
  }

  // Subtle center crosshair ticks
  ctx.globalAlpha = 0.5;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-4, 0);
  ctx.lineTo(4, 0);
  ctx.moveTo(0, -4);
  ctx.lineTo(0, 4);
  ctx.stroke();

  ctx.restore();
}

function renderBeams(ctx: CanvasRenderingContext2D, level: LevelState): void {
  const time = level.timeElapsed;
  for (const b of level.beams) {
    if (b.dead) continue;
    renderBeamHazard(ctx, b, time);
  }
}

function renderBeamHazard(ctx: CanvasRenderingContext2D, b: BeamHazard, time: number): void {
  const progress = clamp(1 - b.timer / Math.max(0.001, b.maxTimer), 0, 1);

  ctx.save();
  ctx.translate(b.x, b.y);
  ctx.rotate(b.angle);

  if (b.phase === 'telegraph') {
    const pulseWave = 0.5 + 0.5 * Math.sin(time * (14 + progress * 36) + b.id);
    const lineColor = progress < 0.5 ? '#ff9f43' : '#ff385c';
    const hotFlash = progress > 0.78 && pulseWave > 0.55;

    // Soft tightening danger corridor preview
    const corridorW = Math.max(3, b.width * (1.28 - progress * 0.68));
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(b.length, 0);
    ctx.strokeStyle = progress < 0.5 ? '#ff9f43' : '#ff4757';
    ctx.globalAlpha = 0.08 + progress * 0.14 + pulseWave * 0.06;
    ctx.lineWidth = corridorW;
    ctx.lineCap = 'butt';
    ctx.stroke();

    // Crisp dashed warning sightline that pulses faster, tightens, and brightens -> vivid crimson
    const sightW = Math.max(1.6, 3.4 - progress * 1.4) + pulseWave * 0.9;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(b.length, 0);
    ctx.strokeStyle = hotFlash ? '#fff0f3' : lineColor;
    ctx.globalAlpha = 0.42 + progress * 0.56;
    ctx.lineWidth = sightW;
    ctx.lineCap = 'round';
    ctx.setLineDash([12, 8]);
    ctx.lineDashOffset = -time * (75 + progress * 130);
    ctx.stroke();
    ctx.setLineDash([]);

    // Sharp warning centerline flash right before discharge
    if (progress > 0.62) {
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(b.length, 0);
      ctx.strokeStyle = '#ffffff';
      ctx.globalAlpha = (progress - 0.62) * 1.45 * (0.45 + 0.55 * pulseWave);
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }

    // Glowing charging circle & rotating cross-ticks at the beam origin
    const originR = 5.5 + progress * 6.5 + pulseWave * 2.2;
    const contractR = Math.max(7, 22 * (1 - progress * 0.62));

    ctx.globalAlpha = 0.28 + progress * 0.45;
    ctx.fillStyle = lineColor;
    ctx.beginPath();
    ctx.arc(0, 0, originR + 5, 0, TWO_PI);
    ctx.fill();

    ctx.globalAlpha = 0.65 + progress * 0.35;
    ctx.fillStyle = hotFlash ? '#ffffff' : lineColor;
    ctx.beginPath();
    ctx.arc(0, 0, originR * 0.65, 0, TWO_PI);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.globalAlpha = 0.7 + progress * 0.3;
    ctx.beginPath();
    ctx.arc(0, 0, originR * 0.3, 0, TWO_PI);
    ctx.fill();

    // Rotating cross-ticks & contracting lock ring at origin
    ctx.save();
    ctx.rotate(time * (3.2 + progress * 6.5));
    ctx.strokeStyle = hotFlash ? '#ffffff' : lineColor;
    ctx.globalAlpha = 0.55 + progress * 0.45;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, contractR, 0, TWO_PI);
    ctx.stroke();

    const tickInner = contractR * 0.65;
    const tickOuter = contractR + 5.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      ctx.moveTo(Math.cos(a) * tickInner, Math.sin(a) * tickInner);
      ctx.lineTo(Math.cos(a) * tickOuter, Math.sin(a) * tickOuter);
    }
    ctx.stroke();
    ctx.restore();
  } else {
    // FIRING PHASE: Dramatic blazing laser beam!
    const tailFade = clamp(b.timer / Math.min(0.11, Math.max(0.02, b.maxTimer * 0.28)), 0, 1);
    const introBoost = progress < 0.14 ? 1 + (1 - progress / 0.14) * 0.34 : 1;
    const flicker =
      (0.92 + 0.12 * Math.sin(time * 78 + b.id * 9) + 0.05 * Math.cos(time * 135)) * introBoost;

    ctx.lineCap = 'round';

    // 1. Wide soft outer glow
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(b.length, 0);
    ctx.strokeStyle = b.color;
    ctx.globalAlpha = 0.22 * tailFade;
    ctx.lineWidth = b.width * 2.45 * flicker;
    ctx.stroke();

    // 2. Luminous mid-glow envelope
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(b.length, 0);
    ctx.strokeStyle = b.color;
    ctx.globalAlpha = 0.48 * tailFade;
    ctx.lineWidth = b.width * 1.48 * flicker;
    ctx.stroke();

    // 3. Bright colored beam body
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(b.length, 0);
    ctx.strokeStyle = b.color;
    ctx.globalAlpha = 0.96 * tailFade;
    ctx.lineWidth = b.width * flicker;
    ctx.stroke();

    // 4. Crisp pure-white inner laser core (b.width * 0.45)
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(b.length, 0);
    ctx.strokeStyle = '#ffffff';
    ctx.globalAlpha = tailFade;
    ctx.lineWidth = b.width * 0.45 * flicker;
    ctx.stroke();

    // Bright origin flare
    ctx.save();
    ctx.globalAlpha = 0.42 * tailFade;
    ctx.fillStyle = b.color;
    ctx.beginPath();
    ctx.arc(0, 0, b.width * 1.35 * flicker, 0, TWO_PI);
    ctx.fill();

    ctx.rotate(time * 12 + b.id);
    ctx.globalAlpha = tailFade;
    ctx.fillStyle = '#ffffff';
    drawFourPointStar(ctx, 0, 0, b.width * 1.15 * flicker, b.width * 0.36 * flicker);
    ctx.fill();
    ctx.restore();

    // Bright tip flare
    ctx.save();
    ctx.translate(b.length, 0);
    ctx.globalAlpha = 0.36 * tailFade;
    ctx.fillStyle = b.color;
    ctx.beginPath();
    ctx.arc(0, 0, b.width * 1.15 * flicker, 0, TWO_PI);
    ctx.fill();

    ctx.rotate(-time * 14 + b.id);
    ctx.globalAlpha = tailFade;
    ctx.fillStyle = '#ffffff';
    drawFourPointStar(ctx, 0, 0, b.width * 0.92 * flicker, b.width * 0.3 * flicker);
    ctx.fill();
    ctx.restore();
  }

  ctx.restore();
}

function renderProjectiles(ctx: CanvasRenderingContext2D, level: LevelState): void {
  const time = level.timeElapsed;
  for (const p of level.projectiles) {
    if (p.dead) continue;
    renderProjectile(ctx, p, time);
  }
}

function renderProjectile(ctx: CanvasRenderingContext2D, p: Projectile, time: number): void {
  // Trail
  if (p.trail.length >= 2) {
    ctx.save();
    if (p.kind === 'mortar') {
      // Crisp dotted parabolic trail for instant mid-air arc readability
      for (let i = 0; i < p.trail.length; i++) {
        const pt = p.trail[i];
        const frac = 1 - i / Math.max(1, p.trail.length - 1);
        const dotR = Math.max(1.3, 3.4 * frac);

        ctx.beginPath();
        ctx.arc(pt.x, pt.y, dotR + 1.2, 0, TWO_PI);
        ctx.fillStyle = 'rgba(20, 12, 30, 0.55)';
        ctx.globalAlpha = frac * 0.7;
        ctx.fill();

        ctx.beginPath();
        ctx.arc(pt.x, pt.y, dotR, 0, TWO_PI);
        ctx.fillStyle = i % 2 === 0 ? '#ffd166' : '#ff9f43';
        ctx.globalAlpha = frac * 0.85;
        ctx.fill();
      }
    } else {
      ctx.lineCap = 'round';
      for (let i = 0; i < p.trail.length - 1; i++) {
        const a = p.trail[i];
        const b = p.trail[i + 1];
        const frac = 1 - i / (p.trail.length - 1);
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.strokeStyle = p.kind === 'missile' ? 'rgba(255, 210, 160, 0.55)' : p.color;
        ctx.globalAlpha = frac * (p.kind === 'spread_orb' ? 0.68 : 0.55);
        ctx.lineWidth = Math.max(1.5, p.radius * (p.kind === 'spread_orb' ? 1.35 : 1.15) * frac);
        ctx.stroke();

        // Luminous inner core streak for spread_orb
        if (p.kind === 'spread_orb') {
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.strokeStyle = '#fff9db';
          ctx.globalAlpha = frac * 0.55;
          ctx.lineWidth = Math.max(1, p.radius * 0.52 * frac);
          ctx.stroke();
        }
      }
    }
    ctx.restore();
  }

  const velAngle = Math.atan2(p.vy, p.vx);

  ctx.save();
  ctx.translate(p.x, p.y);

  if (p.kind === 'pulse') {
    ctx.rotate(velAngle);
    // Outer glow
    ctx.beginPath();
    ctx.ellipse(0, 0, p.radius * 2.1, p.radius * 1.1, 0, 0, TWO_PI);
    ctx.fillStyle = p.color;
    ctx.globalAlpha = 0.35;
    ctx.fill();
    ctx.globalAlpha = 1;

    // Crisp elongated glowing bolt
    traceRoundedRect(ctx, -p.radius * 1.7, -p.radius * 0.65, p.radius * 3.4, p.radius * 1.3, p.radius * 0.65);
    ctx.fillStyle = p.color;
    ctx.fill();

    traceRoundedRect(ctx, -p.radius * 1.1, -p.radius * 0.32, p.radius * 2.2, p.radius * 0.64, p.radius * 0.32);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
  } else if (p.kind === 'glaive') {
    // Spinning 4-point razor star blade
    ctx.rotate(p.spin);
    ctx.beginPath();
    ctx.arc(0, 0, p.radius + 3, 0, TWO_PI);
    ctx.strokeStyle = 'rgba(255, 94, 126, 0.4)';
    ctx.lineWidth = 2;
    ctx.stroke();

    drawFourPointStar(ctx, 0, 0, p.radius * 1.45, p.radius * 0.45);
    ctx.fillStyle = p.color;
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, p.radius * 0.32, 0, TWO_PI);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
  } else if (p.kind === 'scatter') {
    // Golden starburst pellet
    ctx.rotate(p.spin * 0.6);
    ctx.beginPath();
    ctx.arc(0, 0, p.radius + 3.5, 0, TWO_PI);
    ctx.fillStyle = 'rgba(255, 209, 102, 0.28)';
    ctx.fill();

    drawFourPointStar(ctx, 0, 0, p.radius * 1.5, p.radius * 0.55);
    ctx.fillStyle = p.color;
    ctx.fill();

    ctx.beginPath();
    ctx.arc(0, 0, p.radius * 0.45, 0, TWO_PI);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
  } else if (p.kind === 'missile') {
    // Smoking rocket pointing along velocity
    ctx.rotate(velAngle);

    // Flickering engine thruster flame
    const flameLen = 6 + Math.sin(time * 45 + p.id) * 3;
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.moveTo(-7, -3.2);
    ctx.lineTo(-7 - flameLen, 0);
    ctx.lineTo(-7, 3.2);
    ctx.closePath();
    ctx.fill();

    // Rocket fins
    ctx.fillStyle = '#ff4d6d';
    ctx.beginPath();
    ctx.moveTo(-7, -3.5);
    ctx.lineTo(-10, -7.5);
    ctx.lineTo(-2, -3.5);
    ctx.moveTo(-7, 3.5);
    ctx.lineTo(-10, 7.5);
    ctx.lineTo(-2, 3.5);
    ctx.closePath();
    ctx.fill();

    // Missile body
    ctx.beginPath();
    ctx.moveTo(10, 0);
    ctx.quadraticCurveTo(5, -5, -7, -4);
    ctx.lineTo(-7, 4);
    ctx.quadraticCurveTo(5, 5, 10, 0);
    ctx.closePath();
    ctx.fillStyle = '#241933';
    ctx.fill();
    ctx.strokeStyle = '#fff3e6';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Red warhead nose
    ctx.beginPath();
    ctx.arc(6.5, 0, 2.2, 0, TWO_PI);
    ctx.fillStyle = '#ff4d6d';
    ctx.fill();
  } else if (p.kind === 'boss_orb') {
    // Pulsing crimson boss orb
    const pulse = 1 + 0.16 * Math.sin(time * 16 + p.id);

    ctx.beginPath();
    ctx.arc(0, 0, (p.radius + 5) * pulse, 0, TWO_PI);
    ctx.fillStyle = 'rgba(255, 71, 87, 0.28)';
    ctx.fill();

    ctx.beginPath();
    ctx.arc(0, 0, p.radius * pulse, 0, TWO_PI);
    ctx.fillStyle = '#ff4757';
    ctx.fill();
    ctx.strokeStyle = '#ff9ff3';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, p.radius * 0.42, 0, TWO_PI);
    ctx.fillStyle = '#fff0f5';
    ctx.fill();
  } else if (p.kind === 'spread_orb') {
    // Glowing warm plasma orb with crisp bright white core
    const pulse = 1 + 0.12 * Math.sin(time * 22 + p.id);

    // Warm outer plasma halo
    ctx.beginPath();
    ctx.arc(0, 0, (p.radius + 4.8) * pulse, 0, TWO_PI);
    ctx.fillStyle = p.color;
    ctx.globalAlpha = 0.28;
    ctx.fill();
    ctx.globalAlpha = 1;

    // Vivid plasma body + crisp outline
    ctx.beginPath();
    ctx.arc(0, 0, p.radius * pulse, 0, TWO_PI);
    ctx.fillStyle = p.color;
    ctx.fill();
    ctx.strokeStyle = '#fff3d6';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Crisp bright white core
    ctx.beginPath();
    ctx.arc(0, 0, p.radius * 0.48, 0, TWO_PI);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
  } else if (p.kind === 'mortar') {
    // Chunky spinning dark-outlined gravity bomb with glowing amber pulsing fuse core
    const fusePulse = 0.85 + 0.3 * Math.sin(time * 34 + p.id);

    // Subtle amber danger aura
    ctx.beginPath();
    ctx.arc(0, 0, p.radius + 5.5, 0, TWO_PI);
    ctx.fillStyle = 'rgba(255, 159, 67, 0.26)';
    ctx.fill();

    ctx.rotate(p.spin + time * 6.5);

    // Chunky bomb casing with 4 stubby lugs so spin is super readable
    const r = p.radius + 1.5;
    ctx.fillStyle = '#181024';
    ctx.strokeStyle = '#ff9f43';
    ctx.lineWidth = 2.0;

    // 4 small armor lugs around shell
    for (let i = 0; i < 4; i++) {
      ctx.save();
      ctx.rotate((i * Math.PI) / 2);
      traceRoundedRect(ctx, -2.4, -r - 2.6, 4.8, 3.6, 1.2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Main heavy bomb sphere
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, TWO_PI);
    ctx.fillStyle = '#181024';
    ctx.fill();
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 2.1;
    ctx.stroke();

    // Glowing amber pulsing fuse core in center
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.56 * fusePulse, 0, TWO_PI);
    ctx.fillStyle = '#ff9f43';
    ctx.fill();

    ctx.beginPath();
    ctx.arc(0, 0, r * 0.3 * fusePulse, 0, TWO_PI);
    ctx.fillStyle = '#fff9db';
    ctx.fill();

    // Sparkling fuse tip on top lug
    ctx.fillStyle = '#ffd166';
    drawFourPointStar(ctx, 0, -r - 4.2, 4.5 * fusePulse, 1.4 * fusePulse);
    ctx.fill();
  } else {
    // Fallback arc spark orb
    ctx.beginPath();
    ctx.arc(0, 0, p.radius, 0, TWO_PI);
    ctx.fillStyle = p.color;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, 0, p.radius * 0.45, 0, TWO_PI);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
  }

  ctx.restore();
}

function renderSlashes(ctx: CanvasRenderingContext2D, level: LevelState): void {
  for (const s of level.slashes) {
    renderSlashEffect(ctx, s);
  }
}

function renderSlashEffect(ctx: CanvasRenderingContext2D, s: SlashEffect): void {
  const progress = 1 - clamp(s.timer / Math.max(0.001, s.duration), 0, 1);
  const alpha = clamp(1 - progress, 0, 1);

  ctx.save();
  ctx.translate(s.x, s.y);

  if (s.kind === 'slash') {
    // Phantom Slash: spinning 360° crimson energy blade crescents
    ctx.rotate(progress * 4.5);
    ctx.beginPath();
    ctx.arc(0, 0, s.radius, 0, TWO_PI);
    ctx.strokeStyle = s.color;
    ctx.globalAlpha = alpha * 0.45;
    ctx.lineWidth = 10 * alpha + 2;
    ctx.stroke();

    for (let i = 0; i < 3; i++) {
      const a = (i * TWO_PI) / 3;
      ctx.beginPath();
      ctx.arc(0, 0, s.radius, a, a + 1.35);
      ctx.strokeStyle = '#ffffff';
      ctx.globalAlpha = alpha;
      ctx.lineWidth = 4.5 * alpha + 1;
      ctx.lineCap = 'round';
      ctx.stroke();
    }
  } else if (s.kind === 'emp') {
    // EMP jagged crackling electric ring
    ctx.beginPath();
    const segs = 28;
    for (let i = 0; i <= segs; i++) {
      const a = (i / segs) * TWO_PI;
      const jag = (i % 2 === 0 ? 1 : -1) * (5 + 6 * alpha);
      const r = Math.max(4, s.radius + jag);
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.strokeStyle = s.color;
    ctx.globalAlpha = alpha * 0.9;
    ctx.lineWidth = 4.5 * alpha + 1.5;
    ctx.stroke();

    ctx.strokeStyle = '#ffffff';
    ctx.globalAlpha = alpha * 0.8;
    ctx.lineWidth = 1.6;
    ctx.stroke();
  } else if (s.kind === 'chrono') {
    // Golden time-ripple ring with subtle clock ticks
    ctx.beginPath();
    ctx.arc(0, 0, s.radius, 0, TWO_PI);
    ctx.fillStyle = s.color;
    ctx.globalAlpha = alpha * 0.14;
    ctx.fill();

    ctx.strokeStyle = s.color;
    ctx.globalAlpha = alpha * 0.9;
    ctx.lineWidth = 4 * alpha + 1.5;
    ctx.stroke();

    ctx.lineWidth = 2;
    for (let i = 0; i < 12; i++) {
      const a = (i * TWO_PI) / 12;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * (s.radius - 10), Math.sin(a) * (s.radius - 10));
      ctx.lineTo(Math.cos(a) * s.radius, Math.sin(a) * s.radius);
      ctx.stroke();
    }
  } else if (s.kind === 'mortar_blast') {
    // Mortar Blast: vibrant expanding orange-gold danger shock-ring with fading warm core flash
    const blastR = Math.max(4, s.radius);

    // Fading warm core flash
    const coreGrad = ctx.createRadialGradient(0, 0, 2, 0, 0, blastR);
    coreGrad.addColorStop(0, `rgba(255, 248, 220, ${alpha * 0.68})`);
    coreGrad.addColorStop(0.45, `rgba(255, 195, 75, ${alpha * 0.36})`);
    coreGrad.addColorStop(1, 'rgba(255, 94, 58, 0)');
    ctx.fillStyle = coreGrad;
    ctx.beginPath();
    ctx.arc(0, 0, blastR, 0, TWO_PI);
    ctx.fill();

    // Fiery outer danger halo
    ctx.beginPath();
    ctx.arc(0, 0, blastR, 0, TWO_PI);
    ctx.strokeStyle = '#ff5e3a';
    ctx.globalAlpha = alpha * 0.55;
    ctx.lineWidth = 10 * alpha + 3;
    ctx.stroke();

    // Vibrant expanding orange-gold shock-ring
    ctx.beginPath();
    ctx.arc(0, 0, blastR, 0, TWO_PI);
    ctx.strokeStyle = '#ff9f43';
    ctx.globalAlpha = alpha * 0.96;
    ctx.lineWidth = 5.5 * alpha + 2;
    ctx.stroke();

    // Crisp golden-white inner shock-ring
    ctx.beginPath();
    ctx.arc(0, 0, blastR * 0.74, 0, TWO_PI);
    ctx.strokeStyle = '#fff3b0';
    ctx.globalAlpha = alpha * 0.82;
    ctx.lineWidth = 2.6 * alpha + 1;
    ctx.stroke();

    // 8 crisp geometric radial blast sparks
    ctx.strokeStyle = '#ffd166';
    ctx.globalAlpha = alpha * 0.9;
    ctx.lineWidth = 2.4 * alpha + 0.8;
    ctx.lineCap = 'round';
    for (let i = 0; i < 8; i++) {
      const a = (i * TWO_PI) / 8 + progress * 0.35;
      const rIn = blastR * 0.55;
      const rOut = blastR * 0.96;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * rIn, Math.sin(a) * rIn);
      ctx.lineTo(Math.cos(a) * rOut, Math.sin(a) * rOut);
      ctx.stroke();
    }
  } else {
    // Gravity Nova & Dash Blast shockwave double rings
    ctx.beginPath();
    ctx.arc(0, 0, s.radius, 0, TWO_PI);
    ctx.fillStyle = s.color;
    ctx.globalAlpha = alpha * 0.16;
    ctx.fill();

    ctx.strokeStyle = s.color;
    ctx.globalAlpha = alpha * 0.95;
    ctx.lineWidth = 6 * alpha + 2;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, s.radius * 0.78, 0, TWO_PI);
    ctx.strokeStyle = '#ffffff';
    ctx.globalAlpha = alpha * 0.65;
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  ctx.restore();
}

function renderLightnings(ctx: CanvasRenderingContext2D, level: LevelState): void {
  for (const bolt of level.lightnings) {
    renderLightningBolt(ctx, bolt, level.timeElapsed);
  }
}

function renderLightningBolt(
  ctx: CanvasRenderingContext2D,
  bolt: LightningBolt,
  time: number
): void {
  if (bolt.points.length < 2) return;
  const alpha = clamp(bolt.timer / Math.max(0.001, bolt.duration), 0, 1);

  // Build jagged polyline across bolt control points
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

  // Outer neon glow
  ctx.strokeStyle = bolt.color;
  ctx.globalAlpha = alpha * 0.5;
  ctx.lineWidth = 8.5;
  ctx.stroke();

  // Mid electric arc
  ctx.globalAlpha = alpha * 0.9;
  ctx.lineWidth = 3.8;
  ctx.stroke();

  // Crisp hot white core
  ctx.strokeStyle = '#ffffff';
  ctx.globalAlpha = alpha;
  ctx.lineWidth = 1.7;
  ctx.stroke();

  // Impact spark nodes
  for (let i = 1; i < bolt.points.length; i++) {
    const pt = bolt.points[i];
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, 4.5 * alpha, 0, TWO_PI);
    ctx.fill();
  }

  ctx.restore();
}

function renderParticles(ctx: CanvasRenderingContext2D, particles: Particle[]): void {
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

function renderFloatingTexts(ctx: CanvasRenderingContext2D, texts: FloatingText[]): void {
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
    ctx.strokeStyle = 'rgba(15, 10, 26, 0.82)';
    ctx.strokeText(ft.text, 0, 0);
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, 0, 0);
    ctx.restore();
  }

  ctx.restore();
}

// ============================================================================
// SCREEN-SPACE OVERLAYS: Chrono Vignette & Off-screen Monster Waypoint Arrow
// ============================================================================

function renderChronoVignette(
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

  // Subtle crisp golden screen frame border
  ctx.strokeStyle = `rgba(255, 215, 110, ${0.48 * fade * pulse})`;
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, width - 8, height - 8);
  ctx.restore();
}

function renderOffscreenMonsterWaypoint(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  level: LevelState,
  camera: CameraState,
  palette: WorldPalette
): void {
  const m = level.monster;
  if (m.fed) return;

  const zoom = Math.max(0.1, camera.zoom);
  const sx = (m.x - camera.x) * zoom + width * 0.5;
  const sy = (m.y - camera.y) * zoom + height * 0.5;

  const pad = 28;
  if (sx >= pad && sx <= width - pad && sy >= pad && sy <= height - pad) {
    return; // Monster is visible on screen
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

  // Crisp directional arrow chevron pointing at monster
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

  // Minimal dark monster badge icon
  ctx.beginPath();
  ctx.arc(0, 0, 12.5, 0, TWO_PI);
  ctx.fillStyle = palette.monsterBody;
  ctx.fill();
  ctx.strokeStyle = badgeColor;
  ctx.lineWidth = 2.4;
  ctx.stroke();

  // Tiny iconic monster eyes inside badge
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

  // Tiny jagged grin
  ctx.fillStyle = badgeColor;
  ctx.beginPath();
  ctx.arc(0, 3.8, 4.4, 0, Math.PI);
  ctx.fill();

  ctx.restore();
}

// ============================================================================
// MAIN ENTRY POINT
// ============================================================================

export function renderWorld(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  level: LevelState,
  player: PlayerState,
  run: RunState,
  camera: CameraState
): void {
  if (width <= 0 || height <= 0) return;

  const palette = getPalette(level.sectorIndex);
  const zoom = Math.max(0.1, camera.zoom);

  const planetMap = new Map<number, Planet>();
  for (const p of level.planets) {
    planetMap.set(p.id, p);
  }

  // 1. Backdrop (screen space)
  renderBackdrop(ctx, width, height, palette, camera, level.timeElapsed);

  // Enter World Camera Transform (with active screen shake)
  let shakeX = 0;
  let shakeY = 0;
  if (level.shakeTime > 0 && level.shakeIntensity > 0) {
    const mag = level.shakeIntensity * clamp(level.shakeTime / 0.16, 0.35, 1);
    shakeX = (Math.random() * 2 - 1) * mag;
    shakeY = (Math.random() * 2 - 1) * mag;
  }

  ctx.save();
  ctx.translate(width * 0.5 + shakeX, height * 0.5 + shakeY);
  ctx.scale(zoom, zoom);
  ctx.translate(-camera.x, -camera.y);

  // 2. Gravity fields & moving planet tracks
  renderGravityFieldsAndTracks(ctx, level, player, palette);

  // 3. Planets
  renderPlanets(ctx, level, palette);

  // 4. Spikes
  renderSpikes(ctx, level, planetMap, palette);

  // 5. Pickups
  renderPickups(ctx, level, palette);

  // 6. The Hungry Monster & Boss Monster (with cores & shield)
  renderMonsterAndBoss(ctx, level, player, planetMap, palette);

  // 7. Enemies
  renderEnemies(ctx, level, planetMap, palette);

  // 8. Auto-Lock Reticle & Aim Line
  renderAutoLockReticle(ctx, player, level.lockTarget, level.timeElapsed);

  // 9. Player (dash ghosts, scarf ribbon, 4 distinct silhouettes, shield)
  renderPlayer(ctx, level, player, run);

  // 10. Combat FX (slashes, beams, projectiles, lightnings, particles, floating texts)
  renderSlashes(ctx, level);
  renderBeams(ctx, level);
  renderProjectiles(ctx, level);
  renderLightnings(ctx, level);
  renderParticles(ctx, level.particles);
  renderFloatingTexts(ctx, level.floatingTexts);

  ctx.restore();

  // 11. Screen-space overlays (Chrono vignette + off-screen monster waypoint)
  renderChronoVignette(ctx, width, height, level.chronoTimer, level.timeElapsed);
  renderOffscreenMonsterWaypoint(ctx, width, height, level, camera, palette);
}
