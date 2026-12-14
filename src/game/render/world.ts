import { RARITY_META, WEAPONS } from '../data/weapons';
import { clamp, isPlanetSolid, pointOnPlanetAtAngle } from '../math';
import type {
  BiomePalette,
  ClusterEventState,
  DroppedWeapon,
  ExplosiveBarrel,
  LevelState,
  Pickup,
  Planet,
  PlayerState,
  SpikeHazard,
  SpringPad,
  StagePoi,
  TutorialBeacon,
  Vec2,
  WormholePortal,
} from '../types';
import { drawWeaponIcon } from '../ui/weaponIcons';

export interface RenderCamera {
  x: number;
  y: number;
  zoom: number;
}

export const TWO_PI = Math.PI * 2;

export function normalAngle(nx: number, ny: number): number {
  return Math.atan2(ny, nx) + Math.PI / 2;
}

export function hash2D(ix: number, iy: number): number {
  let n = Math.imul(ix, 374761393) + Math.imul(iy, 668265263);
  n = (n ^ (n >>> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

export function traceRoundedRect(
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

export function tracePlanetPath(ctx: CanvasRenderingContext2D, p: Planet, expand = 0): void {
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

export function planetMinRadius(p: Planet): number {
  return p.shape === 'circle' ? p.radius : Math.min(p.halfW, p.halfH);
}

export function drawFourPointStar(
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

export function drawRegularPolygon(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  sides: number,
  rotation = 0
): void {
  ctx.beginPath();
  for (let i = 0; i < sides; i++) {
    const a = rotation + (i * TWO_PI) / sides;
    const px = x + Math.cos(a) * radius;
    const py = y + Math.sin(a) * radius;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

export function drawHpBar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  ratio: number,
  width = 30,
  height = 4.5,
  fillColor = '#ff5e7e',
  borderColor?: string
): void {
  const clamped = clamp(ratio, 0, 1);
  const halfW = width * 0.5;
  ctx.save();
  traceRoundedRect(ctx, x - halfW - 1.2, y - height * 0.5 - 1.2, width + 2.4, height + 2.4, 3.2);
  ctx.fillStyle = 'rgba(12, 8, 22, 0.86)';
  ctx.fill();
  if (borderColor) {
    ctx.strokeStyle = borderColor;
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }

  if (clamped > 0) {
    traceRoundedRect(ctx, x - halfW, y - height * 0.5, width * clamped, height, 2);
    ctx.fillStyle = fillColor;
    ctx.fill();
  }
  ctx.restore();
}

// ============================================================================
// 1. 4 BIOME BACKDROPS (Vivid Gradients + 2 Parallax Geometric Layers)
// ============================================================================

function drawGearOutline(ctx: CanvasRenderingContext2D, radius: number, teeth: number): void {
  const inner = radius * 0.8;
  const outer = radius * 1.06;
  ctx.beginPath();
  for (let i = 0; i < teeth * 2; i++) {
    const a = (i * Math.PI) / teeth;
    const r = i % 2 === 0 ? outer : inner;
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.42, 0, TWO_PI);
  ctx.stroke();
}

function drawSnowflakeGlyph(ctx: CanvasRenderingContext2D, size: number): void {
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    const c = Math.cos(a);
    const s = Math.sin(a);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(c * size, s * size);
    const bx = c * size * 0.62;
    const by = s * size * 0.62;
    ctx.moveTo(bx, by);
    ctx.lineTo(bx + Math.cos(a + 0.65) * size * 0.28, by + Math.sin(a + 0.65) * size * 0.28);
    ctx.moveTo(bx, by);
    ctx.lineTo(bx + Math.cos(a - 0.65) * size * 0.28, by + Math.sin(a - 0.65) * size * 0.28);
    ctx.stroke();
  }
}

interface WorldBounds {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

const backdropViewportCache = new WeakMap<
  CanvasRenderingContext2D,
  { x: number; y: number; zoom: number; width: number; height: number }
>();

const touchUiByCtx = new WeakMap<CanvasRenderingContext2D, boolean>();

export function getTouchUiForCtx(ctx: CanvasRenderingContext2D): boolean | undefined {
  return touchUiByCtx.get(ctx);
}

export function renderBackdrop(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  palette: BiomePalette,
  camera: RenderCamera,
  time: number
): void {
  backdropViewportCache.set(ctx, {
    x: camera.x,
    y: camera.y,
    zoom: Math.max(0.1, camera.zoom),
    width,
    height,
  });

  const grad = ctx.createLinearGradient(0, 0, 0, height);
  grad.addColorStop(0, palette.skyTop);
  grad.addColorStop(1, palette.skyBottom);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // Biome-tailored celestial atmospheric focal glow
  const sunX = width * 0.74 - ((camera.x * 0.025) % (width * 0.36));
  const sunY = height * 0.23 - ((camera.y * 0.02) % (height * 0.26));
  const glowR = Math.max(width, height) * 0.48;
  const glow = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, glowR);

  if (palette.id === 'void_abyss') {
    glow.addColorStop(0, 'rgba(255, 62, 165, 0.24)');
    glow.addColorStop(0.45, 'rgba(199, 125, 255, 0.09)');
    glow.addColorStop(1, 'rgba(13, 6, 24, 0)');
  } else if (palette.id === 'molten_forge') {
    glow.addColorStop(0, 'rgba(255, 215, 102, 0.22)');
    glow.addColorStop(0.5, 'rgba(255, 99, 72, 0.08)');
    glow.addColorStop(1, 'rgba(156, 38, 24, 0)');
  } else if (palette.id === 'cryo_core') {
    glow.addColorStop(0, 'rgba(220, 252, 255, 0.22)');
    glow.addColorStop(0.5, 'rgba(116, 242, 255, 0.07)');
    glow.addColorStop(1, 'rgba(27, 79, 140, 0)');
  } else {
    glow.addColorStop(0, 'rgba(255, 255, 255, 0.18)');
    glow.addColorStop(0.5, 'rgba(255, 235, 180, 0.06)');
    glow.addColorStop(1, 'rgba(255, 255, 255, 0)');
  }
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);

  // Subtle biome-specific broad background accents
  ctx.save();
  if (palette.id === 'cryo_core') {
    // Diagonal aurora crystal shafts
    ctx.fillStyle = 'rgba(232, 252, 255, 0.055)';
    for (let i = 0; i < 3; i++) {
      const shift = ((camera.x * 0.06 + i * 360 + Math.sin(time * 0.4 + i) * 40) % (width + 420)) - 210;
      ctx.beginPath();
      ctx.moveTo(shift, 0);
      ctx.lineTo(shift + 95, 0);
      ctx.lineTo(shift - 80, height);
      ctx.lineTo(shift - 175, height);
      ctx.closePath();
      ctx.fill();
    }
  } else if (palette.id === 'void_abyss') {
    // Faint cosmic rift horizon ring
    ctx.strokeStyle = 'rgba(255, 62, 165, 0.12)';
    ctx.lineWidth = 2;
    ctx.setLineDash([16, 12]);
    ctx.beginPath();
    ctx.arc(sunX, sunY, Math.min(width, height) * 0.28, 0, TWO_PI);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.restore();

  // 2 Parallax Geometric Shape Layers tailored to each Biome!
  const layers = [
    { cell: 245, parallax: 0.13, scale: 1.0, driftX: 6.5, driftY: 2.2, alpha: 0.88 },
    { cell: 162, parallax: 0.27, scale: 0.66, driftX: -10.5, driftY: -3.4, alpha: 0.68 },
  ];

  ctx.save();
  for (let li = 0; li < layers.length; li++) {
    const layer = layers[li];
    const ox = camera.x * layer.parallax + time * layer.driftX;
    const oy = camera.y * layer.parallax + time * layer.driftY;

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
        if (sx < -90 || sx > width + 90 || sy < -90 || sy > height + 90) continue;

        const size = (15 + h2 * 25) * layer.scale;
        const shapePick = Math.floor(h1 * 12) % 4;
        const rot = time * (0.12 + h3 * 0.24) * (h2 > 0.5 ? 1 : -1) + h1 * TWO_PI;

        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(rot);
        ctx.lineWidth = 2.2 * layer.scale;

        if (palette.id === 'candy_nebula') {
          if (shapePick === 0) {
            ctx.beginPath();
            ctx.arc(0, 0, size, 0, TWO_PI);
            ctx.stroke();
          } else if (shapePick === 1) {
            ctx.beginPath();
            ctx.moveTo(0, -size * 0.92);
            ctx.lineTo(size * 0.65, 0);
            ctx.lineTo(0, size * 0.92);
            ctx.lineTo(-size * 0.65, 0);
            ctx.closePath();
            if (h3 > 0.5) ctx.fill();
            else ctx.stroke();
          } else if (shapePick === 2) {
            const pulse = 0.85 + 0.2 * Math.sin(time * 2.2 + h2 * 10);
            drawFourPointStar(ctx, 0, 0, size * 0.76 * pulse, size * 0.22 * pulse);
            ctx.fill();
          } else {
            ctx.setLineDash([5, 6]);
            ctx.beginPath();
            ctx.arc(0, 0, size * 0.86, 0, TWO_PI);
            ctx.stroke();
            ctx.setLineDash([]);
            ctx.beginPath();
            ctx.arc(0, 0, Math.max(2.2, size * 0.16), 0, TWO_PI);
            ctx.fill();
          }
        } else if (palette.id === 'cryo_core') {
          if (shapePick === 0) {
            drawRegularPolygon(ctx, 0, 0, size * 0.88, 6);
            ctx.stroke();
          } else if (shapePick === 1) {
            drawSnowflakeGlyph(ctx, size * 0.82);
          } else if (shapePick === 2) {
            // Elongated ice prism shard
            ctx.beginPath();
            ctx.moveTo(0, -size);
            ctx.lineTo(size * 0.34, 0);
            ctx.lineTo(0, size);
            ctx.lineTo(-size * 0.34, 0);
            ctx.closePath();
            if (h3 > 0.45) ctx.fill();
            else ctx.stroke();
          } else {
            drawRegularPolygon(ctx, 0, 0, size * 0.65, 6);
            ctx.fill();
          }
        } else if (palette.id === 'molten_forge') {
          if (shapePick === 0) {
            drawGearOutline(ctx, size * 0.9, 8);
          } else if (shapePick === 1) {
            // Forged hex nut
            drawRegularPolygon(ctx, 0, 0, size * 0.8, 6);
            ctx.stroke();
            ctx.beginPath();
            ctx.arc(0, 0, size * 0.28, 0, TWO_PI);
            ctx.stroke();
          } else if (shapePick === 2) {
            // Glowing rising ember diamond
            const pulse = 0.8 + 0.25 * Math.sin(time * 3.1 + h2 * 9);
            ctx.beginPath();
            ctx.moveTo(0, -size * 0.68 * pulse);
            ctx.lineTo(size * 0.46 * pulse, 0);
            ctx.lineTo(0, size * 0.68 * pulse);
            ctx.lineTo(-size * 0.46 * pulse, 0);
            ctx.closePath();
            ctx.fill();
          } else {
            // Concentric industrial rivet ring
            ctx.setLineDash([9, 6]);
            ctx.beginPath();
            ctx.arc(0, 0, size * 0.88, 0, TWO_PI);
            ctx.stroke();
            ctx.setLineDash([]);
          }
        } else {
          // void_abyss
          if (shapePick === 0) {
            // Dimensional hollow triangle
            drawRegularPolygon(ctx, 0, 0, size * 0.92, 3);
            ctx.stroke();
          } else if (shapePick === 1) {
            // Void rift arc + bright center dot
            ctx.beginPath();
            ctx.arc(0, 0, size * 0.85, 0, Math.PI * 1.35);
            ctx.stroke();
            ctx.beginPath();
            ctx.arc(0, 0, size * 0.2, 0, TWO_PI);
            ctx.fill();
          } else if (shapePick === 2) {
            // Neon crosshair star
            const pulse = 0.8 + 0.25 * Math.sin(time * 3.5 + h3 * 12);
            drawFourPointStar(ctx, 0, 0, size * 0.82 * pulse, size * 0.16 * pulse);
            ctx.fill();
          } else {
            // Nested inverted diamonds
            drawRegularPolygon(ctx, 0, 0, size * 0.78, 4);
            ctx.stroke();
            drawRegularPolygon(ctx, 0, 0, size * 0.36, 4);
            ctx.fill();
          }
        }

        ctx.restore();
      }
    }
  }
  ctx.restore();
}

// ============================================================================
// 2. GRAVITY FIELDS & ORBITING PLANET TRACKS
// ============================================================================

function renderPortalTethers(
  ctx: CanvasRenderingContext2D,
  level: LevelState
): void {
  if (!level.portals || level.portals.length < 2) return;
  const time = level.timeElapsed;

  const byPair = new Map<number, WormholePortal[]>();
  for (const portal of level.portals) {
    const arr = byPair.get(portal.pairId);
    if (arr) arr.push(portal);
    else byPair.set(portal.pairId, [portal]);
  }

  for (const [pairId, pair] of byPair) {
    if (pair.length < 2) continue;
    const a = pair[0];
    const b = pair[1];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 4) continue;

    const nx = -dy / dist;
    const ny = dx / dist;
    const bend = Math.min(110, dist * 0.17) * (pairId % 2 === 0 ? 1 : -1);
    const ctrlX = (a.x + b.x) * 0.5 + nx * bend;
    const ctrlY = (a.y + b.y) * 0.5 + ny * bend;

    ctx.save();
    // Subtle wide ambient tether glow
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.quadraticCurveTo(ctrlX, ctrlY, b.x, b.y);
    ctx.strokeStyle = a.color;
    ctx.globalAlpha = 0.1;
    ctx.lineWidth = 6;
    ctx.stroke();

    // Faint curved dashed tether line
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.quadraticCurveTo(ctrlX, ctrlY, b.x, b.y);
    ctx.strokeStyle = a.color;
    ctx.globalAlpha = 0.34;
    ctx.lineWidth = 1.8;
    ctx.setLineDash([8, 10]);
    ctx.lineDashOffset = -time * 24;
    ctx.stroke();
    ctx.setLineDash([]);

    // Two tiny paired energy motes traveling in opposite directions along the curve
    for (let i = 0; i < 2; i++) {
      const rawT = (time * 0.38 + i * 0.5) % 1;
      const t = i === 0 ? rawT : 1 - rawT;
      const inv = 1 - t;
      const mx = inv * inv * a.x + 2 * inv * t * ctrlX + t * t * b.x;
      const my = inv * inv * a.y + 2 * inv * t * ctrlY + t * t * b.y;
      ctx.beginPath();
      ctx.arc(mx, my, 2.8, 0, TWO_PI);
      ctx.fillStyle = '#ffffff';
      ctx.globalAlpha = 0.52;
      ctx.fill();
    }
    ctx.restore();
  }
}

type RailTrackKind = 'horizontal' | 'vertical' | 'l_shape' | 'conveyor';

interface RailTheme {
  accent: string;
  highlight: string;
  glow: string;
}

interface RailSegment {
  ax: number;
  ay: number;
  dx: number;
  dy: number;
  len: number;
  angle: number;
  cumStart: number;
}

function resolveRailTrackKind(p: Planet, pts: Vec2[]): RailTrackKind {
  if (p.trackKind) return p.trackKind;
  if (p.trackLoop) return 'conveyor';
  if (pts.length > 2) return 'l_shape';
  const dx = Math.abs(pts[1].x - pts[0].x);
  const dy = Math.abs(pts[1].y - pts[0].y);
  return dy > dx ? 'vertical' : 'horizontal';
}

function getRailTheme(kind: RailTrackKind): RailTheme {
  switch (kind) {
    case 'horizontal':
      return {
        accent: '#5cf2ff',
        highlight: '#d6fcff',
        glow: 'rgba(92, 242, 255, 0.25)',
      };
    case 'vertical':
      return {
        accent: '#38ef7d',
        highlight: '#d9ffe8',
        glow: 'rgba(56, 239, 125, 0.25)',
      };
    case 'l_shape':
      return {
        accent: '#ffd166',
        highlight: '#fff4cc',
        glow: 'rgba(255, 209, 102, 0.25)',
      };
    case 'conveyor':
      return {
        accent: '#ff9f43',
        highlight: '#ffeaa7',
        glow: 'rgba(255, 159, 67, 0.28)',
      };
  }
}

function getWorldViewportBounds(ctx: CanvasRenderingContext2D): WorldBounds | null {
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

      return {
        minX: Math.min(x0, x1, x2, x3),
        maxX: Math.max(x0, x1, x2, x3),
        minY: Math.min(y0, y1, y2, y3),
        maxY: Math.max(y0, y1, y2, y3),
      };
    }
  }

  const cached = backdropViewportCache.get(ctx);
  if (cached && cached.width > 0 && cached.height > 0) {
    const halfW = (cached.width * 0.5) / cached.zoom;
    const halfH = (cached.height * 0.5) / cached.zoom;
    return {
      minX: cached.x - halfW,
      maxX: cached.x + halfW,
      minY: cached.y - halfH,
      maxY: cached.y + halfH,
    };
  }

  return null;
}

function traceRailPolyline(ctx: CanvasRenderingContext2D, pts: Vec2[], isLoop: boolean): void {
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) {
    ctx.lineTo(pts[i].x, pts[i].y);
  }
  if (isLoop) {
    ctx.closePath();
  }
}

function sampleRailSegmentPoint(
  segments: RailSegment[],
  dist: number
): { x: number; y: number; angle: number } {
  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i];
    if (dist <= seg.cumStart + seg.len || i === segments.length - 1) {
      const t = clamp((dist - seg.cumStart) / Math.max(1e-4, seg.len), 0, 1);
      return {
        x: seg.ax + seg.dx * t,
        y: seg.ay + seg.dy * t,
        angle: seg.angle,
      };
    }
  }
  const first = segments[0];
  return { x: first.ax, y: first.ay, angle: first.angle };
}

function drawRailDirectionalChevron(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  theme: RailTheme,
  isConveyor: boolean,
  pulse: number
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const wingX = isConveyor ? -4.2 : -3.2;
  const tipX = isConveyor ? 3.4 : 2.6;
  const wingY = isConveyor ? 4.4 : 3.5;

  // Crisp #140c24 cartoon-ink backing so chevron pops unmistakably against the rail
  ctx.strokeStyle = '#140c24';
  ctx.globalAlpha = 0.94;
  ctx.lineWidth = isConveyor ? 4.6 : 3.8;
  ctx.beginPath();
  ctx.moveTo(wingX, -wingY);
  ctx.lineTo(tipX, 0);
  ctx.lineTo(wingX, wingY);
  ctx.stroke();

  // Luminous glowing chevron core
  ctx.strokeStyle = isConveyor ? theme.highlight : theme.accent;
  ctx.globalAlpha = 0.78 + pulse * 0.22;
  ctx.lineWidth = isConveyor ? 2.2 : 1.85;
  ctx.beginPath();
  ctx.moveTo(wingX, -wingY);
  ctx.lineTo(tipX, 0);
  ctx.lineTo(wingX, wingY);
  ctx.stroke();

  if (isConveyor) {
    // Trailing energy bead for unmistakable Mario conveyor flow readability
    ctx.beginPath();
    ctx.arc(-6.8, 0, 1.8, 0, TWO_PI);
    ctx.fillStyle = theme.accent;
    ctx.globalAlpha = 0.75 + pulse * 0.25;
    ctx.fill();
  }
  ctx.restore();
}

function drawRailCornerHub(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  theme: RailTheme,
  spinAngle: number,
  pulse: number
): void {
  ctx.save();
  ctx.translate(x, y);

  // Soft outer ambient glow
  ctx.beginPath();
  ctx.arc(0, 0, 12.5, 0, TWO_PI);
  ctx.fillStyle = theme.glow;
  ctx.fill();

  // Outer dark-ink gear silhouette (#140c24)
  ctx.save();
  ctx.rotate(spinAngle);
  const teeth = 6;
  ctx.fillStyle = '#140c24';
  ctx.beginPath();
  for (let i = 0; i < teeth * 2; i++) {
    const a = (i * Math.PI) / teeth;
    const r = i % 2 === 0 ? 10.2 : 8.1;
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();

  // Inner metallic gear plate
  ctx.beginPath();
  ctx.arc(0, 0, 6.4, 0, TWO_PI);
  ctx.fillStyle = '#261c42';
  ctx.fill();
  ctx.strokeStyle = theme.accent;
  ctx.lineWidth = 1.7;
  ctx.stroke();

  // Tiny mechanical cross-bolt slots
  ctx.strokeStyle = '#140c24';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-3.6, 0);
  ctx.lineTo(3.6, 0);
  ctx.moveTo(0, -3.6);
  ctx.lineTo(0, 3.6);
  ctx.stroke();
  ctx.restore();

  // Glowing center pivot bolt
  ctx.beginPath();
  ctx.arc(0, 0, 2.5 + pulse * 0.35, 0, TWO_PI);
  ctx.fillStyle = theme.highlight;
  ctx.fill();

  ctx.restore();
}

function drawRailEndCapBumper(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  outwardAngle: number,
  theme: RailTheme,
  pulse: number,
  isHighlighted: boolean
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(outwardAngle);

  // Outer ambient stop glow
  ctx.beginPath();
  ctx.arc(0, 0, isHighlighted ? 16 : 13.5, 0, TWO_PI);
  ctx.fillStyle = theme.glow;
  ctx.globalAlpha = isHighlighted ? 0.95 : 0.72;
  ctx.fill();
  ctx.globalAlpha = 1;

  // Rounded mechanical stop-bumper bar perpendicular to the rail axis
  traceRoundedRect(ctx, -4.8, -10.5, 10.6, 21, 5.2);
  ctx.fillStyle = '#261c42';
  ctx.fill();
  ctx.strokeStyle = '#140c24';
  ctx.lineWidth = 3.2;
  ctx.stroke();

  // Vivid outer energy bumper cushion strip
  ctx.strokeStyle = theme.accent;
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(3.2, -6.2);
  ctx.lineTo(3.2, 6.2);
  ctx.stroke();

  // Bold #140c24-stroked circular bolt cap
  ctx.beginPath();
  ctx.arc(0, 0, 7.2, 0, TWO_PI);
  ctx.fillStyle = '#1c1433';
  ctx.fill();
  ctx.strokeStyle = '#140c24';
  ctx.lineWidth = 2.8;
  ctx.stroke();

  // Luminous accent collar ring
  ctx.beginPath();
  ctx.arc(0, 0, 5.2, 0, TWO_PI);
  ctx.strokeStyle = theme.accent;
  ctx.globalAlpha = isHighlighted ? 1 : 0.85;
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.globalAlpha = 1;

  // Glowing 4-point star-bolt center
  const starScale = (isHighlighted ? 1.18 : 0.95) + pulse * 0.14;
  drawFourPointStar(ctx, 0, 0, 4.2 * starScale, 1.65 * starScale);
  ctx.fillStyle = theme.highlight;
  ctx.fill();

  ctx.restore();
}

export function drawFixedRailTracks(
  ctx: CanvasRenderingContext2D,
  level: LevelState
): void {
  const time = level.timeElapsed;
  const viewport = getWorldViewportBounds(ctx);
  const cullMargin = 160;
  const renderedTrackGroups = new Set<number>();

  for (const p of level.planets) {
    const pts = p.trackPoints;
    if (!pts || pts.length < 2) continue;

    // Deduplicate shared closed-loop conveyor rails by trackGroupId
    if (p.trackGroupId !== undefined) {
      if (renderedTrackGroups.has(p.trackGroupId)) continue;
      renderedTrackGroups.add(p.trackGroupId);
    }

    // Fast AABB camera culling with generous margin for 60fps mobile performance
    if (viewport) {
      let minX = pts[0].x;
      let maxX = pts[0].x;
      let minY = pts[0].y;
      let maxY = pts[0].y;
      for (let i = 1; i < pts.length; i++) {
        const pt = pts[i];
        if (pt.x < minX) minX = pt.x;
        if (pt.x > maxX) maxX = pt.x;
        if (pt.y < minY) minY = pt.y;
        if (pt.y > maxY) maxY = pt.y;
      }
      if (
        maxX < viewport.minX - cullMargin ||
        minX > viewport.maxX + cullMargin ||
        maxY < viewport.minY - cullMargin ||
        minY > viewport.maxY + cullMargin
      ) {
        continue;
      }
    }

    const isLoop = Boolean(p.trackLoop);
    const kind = resolveRailTrackKind(p, pts);
    const theme = getRailTheme(kind);
    const dir: 1 | -1 = p.trackDir === -1 ? -1 : 1;
    const speedMag = Math.abs(p.trackSpeed ?? (isLoop ? 74 : 56));
    const isPaused = !isLoop && (p.trackPauseTimer ?? 0) > 0;

    // Precompute polyline segments and total length
    const segments: RailSegment[] = [];
    let totalLen = 0;
    const segCount = isLoop ? pts.length : pts.length - 1;
    for (let i = 0; i < segCount; i++) {
      const a = pts[i];
      const b = pts[(i + 1) % pts.length];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const len = Math.hypot(dx, dy);
      if (len < 0.5) continue;
      segments.push({
        ax: a.x,
        ay: a.y,
        dx,
        dy,
        len,
        angle: Math.atan2(dy, dx),
        cumStart: totalLen,
      });
      totalLen += len;
    }
    if (segments.length === 0 || totalLen < 1) continue;

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // 1. Subtle outer ambient glow (stroke-based instead of shadowBlur for mobile 60fps)
    traceRailPolyline(ctx, pts, isLoop);
    ctx.strokeStyle = theme.glow;
    ctx.lineWidth = 16;
    ctx.stroke();

    // 2. Outer dark ink casing (#140c24) so rail pops unmistakably against any biome sky
    traceRailPolyline(ctx, pts, isLoop);
    ctx.strokeStyle = '#140c24';
    ctx.lineWidth = 10;
    ctx.stroke();

    // 3. Inner metallic rail bed (#261c42)
    traceRailPolyline(ctx, pts, isLoop);
    ctx.strokeStyle = '#261c42';
    ctx.lineWidth = 5;
    ctx.stroke();

    // 4. Luminous center conduit (solid underglow + animated dashed energy flow)
    traceRailPolyline(ctx, pts, isLoop);
    ctx.strokeStyle = theme.accent;
    ctx.globalAlpha = isLoop ? 0.52 : 0.42;
    ctx.lineWidth = 2.2;
    ctx.stroke();

    traceRailPolyline(ctx, pts, isLoop);
    ctx.strokeStyle = isLoop ? theme.highlight : theme.accent;
    ctx.globalAlpha = isPaused ? 0.65 : 0.94;
    ctx.lineWidth = 2.2;
    ctx.setLineDash(isLoop ? [10, 12] : [8, 13]);
    const conduitFlowSpeed = isLoop
      ? clamp(speedMag * 0.72, 34, 96)
      : isPaused
        ? 10
        : clamp(speedMag * 0.45, 18, 54);
    ctx.lineDashOffset = -time * dir * conduitFlowSpeed;
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;

    // 5. Animated directional chevrons / light beads along the rail
    if (isLoop) {
      const targetSpacing = 52;
      const chevronCount = clamp(Math.round(totalLen / targetSpacing), 4, 28);
      const spacing = totalLen / chevronCount;
      const flowSpeed = clamp(speedMag * 0.85, 42, 110);
      const flowShift = (((time * flowSpeed * dir) % totalLen) + totalLen) % totalLen;

      for (let i = 0; i < chevronCount; i++) {
        const d = (i * spacing + flowShift) % totalLen;
        const sample = sampleRailSegmentPoint(segments, d);
        const chevAngle = dir < 0 ? sample.angle + Math.PI : sample.angle;
        const pulse = 0.5 + 0.5 * Math.sin(time * 7.5 + i * 0.85);
        drawRailDirectionalChevron(ctx, sample.x, sample.y, chevAngle, theme, true, pulse);
      }
    } else {
      const endMargin = 20;
      const usableLen = totalLen - endMargin * 2;
      if (usableLen > 12) {
        const beadCount = clamp(Math.round(usableLen / 58), 1, 18);
        const spacing = usableLen / beadCount;
        const driftSpeed = isPaused ? 0 : clamp(speedMag * 0.42, 18, 52);
        const phaseShift = (((time * driftSpeed * dir) % spacing) + spacing) % spacing;

        for (let i = 0; i < beadCount; i++) {
          const d = endMargin + i * spacing + phaseShift * 0.85;
          if (d < endMargin - 2 || d > totalLen - endMargin + 2) continue;
          const sample = sampleRailSegmentPoint(segments, d);
          const pulse = 0.5 + 0.5 * Math.sin(time * 5.2 + i * 0.95);

          if (i % 2 === 0 && !isPaused) {
            const chevAngle = dir < 0 ? sample.angle + Math.PI : sample.angle;
            drawRailDirectionalChevron(ctx, sample.x, sample.y, chevAngle, theme, false, pulse);
          } else {
            // Subtle pulsing luminous guide bead on the conduit
            ctx.beginPath();
            ctx.arc(sample.x, sample.y, 4.1, 0, TWO_PI);
            ctx.fillStyle = '#140c24';
            ctx.globalAlpha = 0.9;
            ctx.fill();

            ctx.beginPath();
            ctx.arc(sample.x, sample.y, 2.2 + pulse * 0.45, 0, TWO_PI);
            ctx.fillStyle = theme.highlight;
            ctx.globalAlpha = 0.72 + pulse * 0.28;
            ctx.fill();
            ctx.globalAlpha = 1;
          }
        }
      }
    }

    // 6. Corner pivot hubs (all vertices for closed conveyor loops; interior bends for L-shape / polylines)
    const cornerStart = isLoop ? 0 : 1;
    const cornerEnd = isLoop ? pts.length : pts.length - 1;
    for (let i = cornerStart; i < cornerEnd; i++) {
      const corner = pts[i];
      const pulse = 0.5 + 0.5 * Math.sin(time * 4.6 + i * 1.15);
      const spinAngle = isLoop
        ? time * dir * 1.45 + i * 0.55
        : Math.sin(time * 1.2 + i) * 0.22;
      drawRailCornerHub(ctx, corner.x, corner.y, theme, spinAngle, pulse);
    }

    // 7. Mechanical bumper end-caps for ping-pong rails (!trackLoop)
    if (!isLoop) {
      const firstPt = pts[0];
      const lastPt = pts[pts.length - 1];
      const firstSeg = segments[0];
      const lastSeg = segments[segments.length - 1];

      const startOutAngle = firstSeg.angle + Math.PI;
      const endOutAngle = lastSeg.angle;
      const pulseA = 0.5 + 0.5 * Math.sin(time * 4.8 + p.seed);
      const pulseB = 0.5 + 0.5 * Math.sin(time * 4.8 + p.seed + Math.PI);

      const nearStart = isPaused && Math.hypot(p.x - firstPt.x, p.y - firstPt.y) < 18;
      const nearEnd = isPaused && Math.hypot(p.x - lastPt.x, p.y - lastPt.y) < 18;

      drawRailEndCapBumper(ctx, firstPt.x, firstPt.y, startOutAngle, theme, pulseA, nearStart);
      drawRailEndCapBumper(ctx, lastPt.x, lastPt.y, endOutAngle, theme, pulseB, nearEnd);
    }

    ctx.restore();
  }
}

export function renderGravityFieldsAndTracks(
  ctx: CanvasRenderingContext2D,
  level: LevelState,
  player: PlayerState,
  planetMap: Map<number, Planet>,
  palette: BiomePalette
): void {
  const time = level.timeElapsed;

  // Faint curved dashed tether lines connecting paired Wormhole Portals
  renderPortalTethers(ctx, level);

  // Cosmic fixed-rail tracks (drawn cleanly behind planets alongside orbital path rings)
  drawFixedRailTracks(ctx, level);

  // Orbiting planet dashed orbit rings around orbitParentId + harmonic motion tracks
  for (const p of level.planets) {
    if (p.trackPoints && p.trackPoints.length >= 2) continue;
    if (p.orbitParentId !== null && p.orbitRadius > 4) {
      const parent = planetMap.get(p.orbitParentId);
      if (parent) {
        const dirSign = p.orbitSpeed >= 0 ? 1 : -1;
        const isWideOrbit = p.orbitRadius >= 140;
        const orbitAccent = p.kind === 'bounce' ? palette.bounceRim : palette.planetRim;

        ctx.save();
        if (isWideOrbit) {
          // Subtle tinted accent track glow for wide-orbit ferry moons
          ctx.strokeStyle = orbitAccent;
          ctx.globalAlpha = 0.16;
          ctx.lineWidth = 4.4;
          ctx.setLineDash([10, 11]);
          ctx.lineDashOffset = -time * dirSign * 22;
          ctx.beginPath();
          ctx.arc(parent.x, parent.y, p.orbitRadius, 0, TWO_PI);
          ctx.stroke();

          // Clean crisp dashed orbit path
          ctx.globalAlpha = 1;
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
          ctx.lineWidth = 2.1;
          ctx.setLineDash([8, 9]);
          ctx.lineDashOffset = -time * dirSign * 22;
          ctx.beginPath();
          ctx.arc(parent.x, parent.y, p.orbitRadius, 0, TWO_PI);
          ctx.stroke();
          ctx.setLineDash([]);

          // 4 tiny animated directional chevrons (>) traveling in the exact direction of orbitSpeed
          const chevronCount = 4;
          const speedMag = Math.abs(p.orbitSpeed) > 0.04 ? Math.abs(p.orbitSpeed) : 0.45;
          const flowBase = p.orbitAngle + dirSign * (0.24 + ((time * speedMag * 0.45) % (TWO_PI / chevronCount)));
          for (let i = 0; i < chevronCount; i++) {
            const chevAngle = flowBase + (i * TWO_PI) / chevronCount;
            const cx = parent.x + Math.cos(chevAngle) * p.orbitRadius;
            const cy = parent.y + Math.sin(chevAngle) * p.orbitRadius;
            const tangentAngle = chevAngle + (dirSign >= 0 ? Math.PI / 2 : -Math.PI / 2);

            ctx.save();
            ctx.translate(cx, cy);
            ctx.rotate(tangentAngle);
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';

            // Subtle tinted glow backing
            ctx.strokeStyle = orbitAccent;
            ctx.globalAlpha = 0.42;
            ctx.lineWidth = 3.8;
            ctx.beginPath();
            ctx.moveTo(-3.6, -4.1);
            ctx.lineTo(2.8, 0);
            ctx.lineTo(-3.6, 4.1);
            ctx.stroke();

            // Crisp white '>' chevron
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.86)';
            ctx.globalAlpha = 1;
            ctx.lineWidth = 1.9;
            ctx.beginPath();
            ctx.moveTo(-3.6, -4.1);
            ctx.lineTo(2.8, 0);
            ctx.lineTo(-3.6, 4.1);
            ctx.stroke();
            ctx.restore();
          }
        } else {
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
          ctx.lineWidth = 2;
          ctx.setLineDash([7, 8]);
          ctx.lineDashOffset = -time * dirSign * 18;
          ctx.beginPath();
          ctx.arc(parent.x, parent.y, p.orbitRadius, 0, TWO_PI);
          ctx.stroke();
          ctx.setLineDash([]);

          // Tiny directional orbit arrow ahead of the orbiting moon
          const aheadAngle = p.orbitAngle + dirSign * 0.22;
          const ax = parent.x + Math.cos(aheadAngle) * p.orbitRadius;
          const ay = parent.y + Math.sin(aheadAngle) * p.orbitRadius;
          const tangentAngle = aheadAngle + (dirSign >= 0 ? Math.PI / 2 : -Math.PI / 2);
          ctx.translate(ax, ay);
          ctx.rotate(tangentAngle);
          ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
          ctx.beginPath();
          ctx.moveTo(6, 0);
          ctx.lineTo(-4, -3.5);
          ctx.lineTo(-2, 0);
          ctx.lineTo(-4, 3.5);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      }
    } else if (Math.abs(p.moveAmpX) > 2 || Math.abs(p.moveAmpY) > 2) {
      const ax = Math.abs(p.moveAmpX);
      const ay = Math.abs(p.moveAmpY);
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
      ctx.fillStyle = 'rgba(255, 255, 255, 0.36)';
      ctx.beginPath();
      ctx.arc(p.baseX, p.baseY, 3.2, 0, TWO_PI);
      ctx.fill();
      ctx.restore();
    }
  }

  // Gravity wells around all solid/fading/shaking planets
  for (const p of level.planets) {
    if (!isPlanetSolid(p)) continue;

    const isActiveGrav = player.gravityPlanetId === p.id;
    const expand = p.kind === 'monster' ? 48 : p.kind === 'singularity' ? 46 : 36;
    const ringColor =
      p.kind === 'singularity'
        ? palette.singularityRim
        : p.kind === 'phase'
          ? palette.phaseRim
          : palette.accent;

    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rotation);

    if (p.kind === 'singularity') {
      // Subtle swirling purple-magenta gravity well glow
      const outer = planetMinRadius(p) + expand + 16;
      const g = ctx.createRadialGradient(0, 0, planetMinRadius(p) * 0.8, 0, 0, outer);
      g.addColorStop(0, 'rgba(199, 125, 255, 0.22)');
      g.addColorStop(1, 'rgba(199, 125, 255, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, outer, 0, TWO_PI);
      ctx.fill();
    }

    if (isActiveGrav) {
      tracePlanetPath(ctx, p, expand + 10);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
      ctx.fill();

      tracePlanetPath(ctx, p, expand);
      ctx.strokeStyle = ringColor;
      ctx.globalAlpha = 0.58 + 0.16 * Math.sin(time * 4.5);
      ctx.lineWidth = 2.4;
      ctx.setLineDash([10, 8]);
      ctx.lineDashOffset = -time * 26;
      ctx.stroke();

      tracePlanetPath(ctx, p, expand * 0.52);
      ctx.globalAlpha = 0.24;
      ctx.lineWidth = 1.4;
      ctx.setLineDash([3, 8]);
      ctx.lineDashOffset = time * 14;
      ctx.stroke();
    } else {
      tracePlanetPath(ctx, p, expand);
      ctx.strokeStyle = p.kind === 'singularity' ? palette.singularityRim : 'rgba(255, 255, 255, 0.22)';
      ctx.globalAlpha = p.kind === 'singularity' ? 0.42 : 1;
      ctx.lineWidth = 1.6;
      ctx.setLineDash([4, 9]);
      ctx.stroke();
    }

    ctx.setLineDash([]);
    ctx.restore();
  }
}

// ============================================================================
// 3. ALL 11 PLANET KINDS
// ============================================================================

function getPlanetColors(p: Planet, palette: BiomePalette): { fill: string; rim: string } {
  if (p.frozenOverlayTimer > 0) {
    return { fill: palette.iceFill, rim: palette.iceRim };
  }
  switch (p.kind) {
    case 'bounce':
      return { fill: '#14332a', rim: palette.bounceRim };
    case 'conveyor':
      return { fill: '#171c36', rim: '#00f5d4' };
    case 'ice':
      return { fill: palette.iceFill, rim: palette.iceRim };
    case 'crumble':
      return { fill: palette.crumbleFill, rim: palette.crumbleRim };
    case 'molten':
      return {
        fill: palette.moltenFill,
        rim: p.moltenState === 'hot' ? '#ffd166' : p.moltenState === 'warning' ? '#ff9f43' : palette.moltenRim,
      };
    case 'phase':
      return { fill: palette.phaseFill, rim: palette.phaseRim };
    case 'singularity':
      return { fill: palette.singularityFill, rim: palette.singularityRim };
    case 'monster':
      return { fill: palette.planetFill, rim: palette.monsterBelly };
    default:
      return { fill: palette.planetFill, rim: palette.planetRim };
  }
}

function drawFractureLines(ctx: CanvasRenderingContext2D, r: number, seed: number): void {
  const baseA = (seed % 31) * 0.2;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(Math.cos(baseA) * r * 0.45, Math.sin(baseA) * r * 0.45);
  ctx.lineTo(Math.cos(baseA + 0.35) * r * 0.78, Math.sin(baseA + 0.35) * r * 0.78);
  ctx.lineTo(Math.cos(baseA + 0.12) * r, Math.sin(baseA + 0.12) * r);

  ctx.moveTo(0, 0);
  ctx.lineTo(Math.cos(baseA + 2.1) * r * 0.5, Math.sin(baseA + 2.1) * r * 0.5);
  ctx.lineTo(Math.cos(baseA + 1.8) * r * 0.92, Math.sin(baseA + 1.8) * r * 0.92);

  ctx.moveTo(0, 0);
  ctx.lineTo(Math.cos(baseA - 1.9) * r * 0.42, Math.sin(baseA - 1.9) * r * 0.42);
  ctx.lineTo(Math.cos(baseA - 2.25) * r * 0.85, Math.sin(baseA - 2.25) * r * 0.85);
}

function renderCollapsedPlanet(
  ctx: CanvasRenderingContext2D,
  p: Planet,
  palette: BiomePalette
): void {
  const progress = clamp(p.crumbleTimer / Math.max(0.01, p.respawnDuration), 0, 1);
  const remaining = Math.max(0, p.respawnDuration - p.crumbleTimer);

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

  const ringR = clamp(planetMinRadius(p) * 0.54, 18, 30);
  ctx.save();
  ctx.translate(p.x, p.y);

  ctx.beginPath();
  ctx.arc(0, 0, ringR + 3, 0, TWO_PI);
  ctx.fillStyle = 'rgba(18, 12, 26, 0.6)';
  ctx.fill();

  ctx.beginPath();
  ctx.arc(0, 0, ringR, 0, TWO_PI);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.lineWidth = 3.5;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(0, 0, ringR, -Math.PI / 2, -Math.PI / 2 + progress * TWO_PI);
  ctx.strokeStyle = palette.crumbleRim;
  ctx.lineWidth = 3.8;
  ctx.lineCap = 'round';
  ctx.stroke();

  ctx.font = '800 12px "Inter", "PingFang SC", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fff6e5';
  ctx.fillText(`${remaining.toFixed(1)}s`, 0, 0.5);
  ctx.restore();
}

function renderGhostPhasePlanet(
  ctx: CanvasRenderingContext2D,
  p: Planet,
  palette: BiomePalette,
  time: number
): void {
  const pulse = 0.5 + 0.5 * Math.sin(time * 5 + p.seed);
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.rotation);

  tracePlanetPath(ctx, p, 0);
  ctx.fillStyle = 'rgba(224, 86, 253, 0.05)';
  ctx.fill();

  ctx.strokeStyle = palette.phaseRim;
  ctx.globalAlpha = 0.24 + pulse * 0.18;
  ctx.lineWidth = 2;
  ctx.setLineDash([4, 7]);
  ctx.lineDashOffset = -time * 16;
  ctx.stroke();

  tracePlanetPath(ctx, p, -8);
  ctx.globalAlpha = 0.14;
  ctx.lineWidth = 1.2;
  ctx.setLineDash([3, 8]);
  ctx.stroke();
  ctx.setLineDash([]);

  // Tiny center phase crystal diamond
  ctx.globalAlpha = 0.32 + pulse * 0.2;
  ctx.fillStyle = palette.phaseRim;
  drawFourPointStar(ctx, 0, 0, 9, 3.2);
  ctx.fill();

  ctx.restore();
}

function renderCrumbleOverlay(
  ctx: CanvasRenderingContext2D,
  p: Planet,
  palette: BiomePalette
): void {
  const minR = planetMinRadius(p);
  const progress =
    p.crumbleState === 'shaking'
      ? clamp(p.crumbleTimer / Math.max(0.01, p.crumbleDuration), 0, 1)
      : 0;

  const crackScale = p.crumbleState === 'shaking' ? 0.55 + progress * 0.42 : 0.45;
  const crackLen = minR * crackScale;

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (p.crumbleState === 'shaking') {
    ctx.strokeStyle = `rgba(255, 190, 118, ${0.45 + progress * 0.55})`;
    ctx.lineWidth = 3.5 + progress * 4;
    drawFractureLines(ctx, crackLen, p.seed);
    ctx.stroke();
  }

  ctx.strokeStyle = p.crumbleState === 'shaking' ? '#fff3d6' : palette.crumbleRim;
  ctx.globalAlpha = p.crumbleState === 'shaking' ? 0.95 : 0.72;
  ctx.lineWidth = p.crumbleState === 'shaking' ? 2 + progress * 1.6 : 2;
  drawFractureLines(ctx, crackLen, p.seed);
  ctx.stroke();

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

  if (p.crumbleState === 'shaking') {
    const arcR = clamp(minR * 0.52, 16, 28);
    ctx.save();
    ctx.rotate(-p.rotation);
    ctx.beginPath();
    ctx.arc(0, 0, arcR, 0, TWO_PI);
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.38)';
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

function renderRotatingGearDetails(
  ctx: CanvasRenderingContext2D,
  p: Planet,
  rim: string
): void {
  const minR = planetMinRadius(p);
  const spinSign = p.spinSpeed >= 0 ? 1 : -1;

  // Subtle geometric gear teeth notches along rim for circle planets
  if (p.shape === 'circle') {
    const teeth = clamp(Math.round(p.radius / 7.5), 8, 18);
    ctx.save();
    ctx.fillStyle = rim;
    for (let i = 0; i < teeth; i++) {
      const a = (i * TWO_PI) / teeth;
      ctx.save();
      ctx.rotate(a);
      traceRoundedRect(ctx, p.radius - 2.5, -3, 6.2, 6, 1.4);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  // Interior rotational spokes & directional spin arrows
  ctx.save();
  ctx.strokeStyle = rim;
  ctx.globalAlpha = 0.26;
  ctx.lineWidth = 2.4;
  const spokeCount = 6;
  for (let i = 0; i < spokeCount; i++) {
    const a = (i * TWO_PI) / spokeCount;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * (minR * 0.25), Math.sin(a) * (minR * 0.25));
    ctx.lineTo(Math.cos(a) * (minR * 0.72), Math.sin(a) * (minR * 0.72));
    ctx.stroke();
  }

  // Center axle hub
  ctx.beginPath();
  ctx.arc(0, 0, minR * 0.22, 0, TWO_PI);
  ctx.stroke();

  // Two crisp curved spin direction arrows so player instantly reads CW vs CCW
  ctx.globalAlpha = 0.5;
  ctx.lineWidth = 2;
  const arrowR = minR * 0.48;
  for (let i = 0; i < 2; i++) {
    const startA = i * Math.PI + 0.35;
    const endA = startA + spinSign * 0.85;
    ctx.beginPath();
    ctx.arc(0, 0, arrowR, startA, endA, spinSign < 0);
    ctx.stroke();

    // Arrowhead at endA
    const tipX = Math.cos(endA) * arrowR;
    const tipY = Math.sin(endA) * arrowR;
    const headAngle = endA + (spinSign >= 0 ? Math.PI / 2 : -Math.PI / 2);
    ctx.save();
    ctx.translate(tipX, tipY);
    ctx.rotate(headAngle);
    ctx.fillStyle = rim;
    ctx.beginPath();
    ctx.moveTo(4.5, 0);
    ctx.lineTo(-3, -3);
    ctx.lineTo(-3, 3);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

function renderSingularityInterior(
  ctx: CanvasRenderingContext2D,
  p: Planet,
  palette: BiomePalette,
  time: number
): void {
  const minR = planetMinRadius(p);

  // Deep event horizon core
  const g = ctx.createRadialGradient(0, 0, 2, 0, 0, minR * 0.92);
  g.addColorStop(0, '#04010a');
  g.addColorStop(0.55, palette.singularityFill);
  g.addColorStop(1, 'rgba(199, 125, 255, 0.32)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, minR, 0, TWO_PI);
  ctx.fill();

  // Swirling inward gravity spiral arms
  ctx.save();
  ctx.rotate(-time * 1.9);
  ctx.strokeStyle = palette.singularityRim;
  ctx.lineCap = 'round';
  const arms = 3;
  for (let arm = 0; arm < arms; arm++) {
    const baseAngle = (arm * TWO_PI) / arms;
    ctx.globalAlpha = 0.55;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    for (let step = 0; step <= 22; step++) {
      const t = step / 22;
      const r = minR * (0.14 + t * 0.74);
      const a = baseAngle + t * 2.5;
      const sx = Math.cos(a) * r;
      const sy = Math.sin(a) * r;
      if (step === 0) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    }
    ctx.stroke();
  }

  // Pulsing contracting inner gravity rings
  for (let i = 0; i < 2; i++) {
    const frac = 1 - ((time * 0.65 + i * 0.5) % 1);
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(4, minR * 0.84 * frac), 0, TWO_PI);
    ctx.strokeStyle = '#ffffff';
    ctx.globalAlpha = (1 - frac) * 0.4;
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  ctx.restore();
}

function renderMoltenEffects(
  ctx: CanvasRenderingContext2D,
  p: Planet,
  time: number
): void {
  const minR = planetMinRadius(p);

  if (p.moltenState === 'warning') {
    const pulse = 0.5 + 0.5 * Math.sin(time * 16 + p.seed);
    tracePlanetPath(ctx, p, 5 + pulse * 6);
    ctx.strokeStyle = '#ff6348';
    ctx.globalAlpha = 0.45 + pulse * 0.5;
    ctx.lineWidth = 3 + pulse * 1.8;
    ctx.stroke();
    ctx.globalAlpha = 1;
  } else if (p.moltenState === 'hot') {
    const flicker = 0.5 + 0.5 * Math.sin(time * 24 + p.seed);
    // Blazing lava outer glow halo
    tracePlanetPath(ctx, p, 7 + flicker * 3);
    ctx.strokeStyle = '#ff4757';
    ctx.globalAlpha = 0.55;
    ctx.lineWidth = 7;
    ctx.stroke();

    tracePlanetPath(ctx, p, 2);
    ctx.strokeStyle = '#ffd166';
    ctx.globalAlpha = 0.92;
    ctx.lineWidth = 2.6;
    ctx.stroke();
    ctx.globalAlpha = 1;

    // Animated rising ember flickers around perimeter
    const emberCount = 10;
    for (let i = 0; i < emberCount; i++) {
      const a = (i * TWO_PI) / emberCount + time * 0.5 + p.seed;
      const rise = ((time * 1.8 + i * 0.37) % 1);
      const r = minR + 3 + rise * 14;
      const ex = Math.cos(a) * r;
      const ey = Math.sin(a) * r;
      const sz = (1 - rise) * 3.8;
      ctx.fillStyle = rise < 0.45 ? '#fff3b0' : '#ff6348';
      ctx.globalAlpha = (1 - rise) * 0.9;
      ctx.beginPath();
      ctx.arc(ex, ey, Math.max(0.8, sz), 0, TWO_PI);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
}

function renderStartPlanetMarker(
  ctx: CanvasRenderingContext2D,
  p: Planet,
  palette: BiomePalette,
  time: number
): void {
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

  const pt = pointOnPlanetAtAngle(p, -Math.PI / 2 - 0.32, 0);
  const wave = Math.sin(time * 5.2) * 2.2;
  ctx.save();
  ctx.translate(pt.x, pt.y);
  ctx.rotate(normalAngle(pt.nx, pt.ny));

  ctx.strokeStyle = palette.accent;
  ctx.lineWidth = 2.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 1);
  ctx.lineTo(0, -18);
  ctx.stroke();

  ctx.fillStyle = palette.planetRim;
  ctx.beginPath();
  ctx.moveTo(0, -18);
  ctx.lineTo(13, -14 + wave * 0.4);
  ctx.lineTo(0, -9);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = palette.accent;
  ctx.beginPath();
  ctx.arc(0, 0, 2.5, 0, TWO_PI);
  ctx.fill();
  ctx.restore();
}

function sampleRoundedBoxPerimeter(
  halfW: number,
  halfH: number,
  cr: number,
  dist: number
): { x: number; y: number; nx: number; ny: number } {
  const innerW = Math.max(0, halfW - cr);
  const innerH = Math.max(0, halfH - cr);
  const topLen = innerW * 2;
  const sideLen = innerH * 2;
  const arcLen = cr * (Math.PI / 2);
  const perim = Math.max(1e-4, 2 * topLen + 2 * sideLen + 4 * arcLen);

  let s = ((dist % perim) + perim) % perim;

  if (s < topLen) {
    return { x: -innerW + s, y: -halfH, nx: 0, ny: -1 };
  }
  s -= topLen;

  if (s < arcLen && arcLen > 1e-4) {
    const a = -Math.PI / 2 + (s / arcLen) * (Math.PI / 2);
    const nx = Math.cos(a);
    const ny = Math.sin(a);
    return { x: innerW + nx * cr, y: -innerH + ny * cr, nx, ny };
  }
  s -= arcLen;

  if (s < sideLen) {
    return { x: halfW, y: -innerH + s, nx: 1, ny: 0 };
  }
  s -= sideLen;

  if (s < arcLen && arcLen > 1e-4) {
    const a = (s / arcLen) * (Math.PI / 2);
    const nx = Math.cos(a);
    const ny = Math.sin(a);
    return { x: innerW + nx * cr, y: innerH + ny * cr, nx, ny };
  }
  s -= arcLen;

  if (s < topLen) {
    return { x: innerW - s, y: halfH, nx: 0, ny: 1 };
  }
  s -= topLen;

  if (s < arcLen && arcLen > 1e-4) {
    const a = Math.PI / 2 + (s / arcLen) * (Math.PI / 2);
    const nx = Math.cos(a);
    const ny = Math.sin(a);
    return { x: -innerW + nx * cr, y: innerH + ny * cr, nx, ny };
  }
  s -= arcLen;

  if (s < sideLen) {
    return { x: -halfW, y: innerH - s, nx: -1, ny: 0 };
  }
  s -= sideLen;

  const a = Math.PI + clamp(s / Math.max(1e-4, arcLen), 0, 1) * (Math.PI / 2);
  const nx = Math.cos(a);
  const ny = Math.sin(a);
  return { x: -innerW + nx * cr, y: -innerH + ny * cr, nx, ny };
}

function drawBounceSpringPad(
  ctx: CanvasRenderingContext2D,
  rim: string,
  bounce: number,
  baseAlpha: number
): void {
  const lift = bounce * 2.4;

  // Bouncy spring pad bumper cap sitting along the rim
  const padY = -3.4 - lift * 0.35;
  traceRoundedRect(ctx, -7.2, padY, 14.4, 4.4, 2.2);
  ctx.fillStyle = rim;
  ctx.globalAlpha = baseAlpha;
  ctx.fill();
  ctx.strokeStyle = '#0a2219';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // Crisp mint highlight bar on outer edge of bumper pad
  ctx.strokeStyle = '#e0ffec';
  ctx.lineWidth = 1.3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-4.4, padY + 1.3);
  ctx.lineTo(4.4, padY + 1.3);
  ctx.stroke();

  // Animated upward double-chevron (^) bumper marks
  const c1Y = -6.3 - lift * 0.75;
  const c2Y = -10.5 - lift * 1.25;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Dark contrast backing so neon lime chevrons pop sharply over bright skies
  ctx.strokeStyle = 'rgba(10, 30, 22, 0.72)';
  ctx.globalAlpha = baseAlpha * 0.85;
  ctx.lineWidth = 3.8;
  ctx.beginPath();
  ctx.moveTo(-5.2, c1Y + 3.2);
  ctx.lineTo(0, c1Y);
  ctx.lineTo(5.2, c1Y + 3.2);
  ctx.stroke();

  ctx.globalAlpha = baseAlpha * (0.45 + bounce * 0.45);
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(-3.8, c2Y + 2.5);
  ctx.lineTo(0, c2Y);
  ctx.lineTo(3.8, c2Y + 2.5);
  ctx.stroke();

  // Bright lower chevron
  ctx.strokeStyle = '#d8ffe7';
  ctx.globalAlpha = baseAlpha * 0.96;
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  ctx.moveTo(-5.2, c1Y + 3.2);
  ctx.lineTo(0, c1Y);
  ctx.lineTo(5.2, c1Y + 3.2);
  ctx.stroke();

  // Vivid neon lime-green upper chevron
  ctx.strokeStyle = rim;
  ctx.globalAlpha = baseAlpha * (0.55 + bounce * 0.45);
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(-3.8, c2Y + 2.5);
  ctx.lineTo(0, c2Y);
  ctx.lineTo(3.8, c2Y + 2.5);
  ctx.stroke();
}

function renderBouncePerimeterPads(
  ctx: CanvasRenderingContext2D,
  p: Planet,
  rim: string,
  time: number,
  baseAlpha: number
): void {
  if (p.shape === 'circle') {
    const perim = TWO_PI * p.radius;
    const padCount = clamp(Math.round(perim / 54), 6, 10);
    for (let i = 0; i < padCount; i++) {
      const a = (i * TWO_PI) / padCount - Math.PI / 2;
      const nx = Math.cos(a);
      const ny = Math.sin(a);
      const bounce = 0.5 + 0.5 * Math.sin(time * 5.6 + p.seed + i * 0.45);
      ctx.save();
      ctx.translate(nx * p.radius, ny * p.radius);
      ctx.rotate(normalAngle(nx, ny));
      drawBounceSpringPad(ctx, rim, bounce, baseAlpha);
      ctx.restore();
    }
    return;
  }

  const cr = Math.min(p.cornerR, p.halfW - 2, p.halfH - 2);
  const innerW = Math.max(0, p.halfW - cr);
  const innerH = Math.max(0, p.halfH - cr);
  const perim = 4 * innerW + 4 * innerH + TWO_PI * cr;
  const padCount = clamp(Math.round(perim / 108) * 2, 6, 10);

  for (let i = 0; i < padCount; i++) {
    const s = innerW + (i / padCount) * perim;
    const pt = sampleRoundedBoxPerimeter(p.halfW, p.halfH, cr, s);
    const bounce = 0.5 + 0.5 * Math.sin(time * 5.6 + p.seed + i * 0.45);
    ctx.save();
    ctx.translate(pt.x, pt.y);
    ctx.rotate(normalAngle(pt.nx, pt.ny));
    drawBounceSpringPad(ctx, rim, bounce, baseAlpha);
    ctx.restore();
  }
}

function renderConveyorInterior(
  ctx: CanvasRenderingContext2D,
  p: Planet,
  time: number
): void {
  const minR = planetMinRadius(p);
  const dir = p.conveyorDir ?? 1;

  // Indigo-steel inner sheen gradient
  const glowR = Math.max(p.radius, p.halfW, p.halfH);
  const grad = ctx.createRadialGradient(0, 0, glowR * 0.15, 0, 0, glowR);
  grad.addColorStop(0, '#10142a');
  grad.addColorStop(0.68, '#1a2342');
  grad.addColorStop(1, 'rgba(0, 245, 212, 0.24)');
  ctx.fillStyle = grad;
  tracePlanetPath(ctx, p, 0);
  ctx.fill();

  // Concentric inner speed-track rail
  ctx.save();
  ctx.strokeStyle = '#00f5d4';
  ctx.globalAlpha = 0.3;
  ctx.lineWidth = 2.2;
  tracePlanetPath(ctx, p, -11);
  ctx.stroke();

  // Animated inner amber energy dashes racing in conveyorDir
  ctx.strokeStyle = '#ffd166';
  ctx.globalAlpha = 0.55;
  ctx.lineWidth = 2;
  ctx.setLineDash([7, 9]);
  ctx.lineDashOffset = -time * dir * 42;
  tracePlanetPath(ctx, p, -15.5);
  ctx.stroke();
  ctx.setLineDash([]);

  // Central speed turbine hub with two directional curved boost arcs
  const hubR = Math.max(10, minR * 0.34);
  ctx.beginPath();
  ctx.arc(0, 0, hubR * 0.52, 0, TWO_PI);
  ctx.fillStyle = 'rgba(0, 245, 212, 0.16)';
  ctx.fill();
  ctx.strokeStyle = '#00f5d4';
  ctx.globalAlpha = 0.6;
  ctx.lineWidth = 1.8;
  ctx.stroke();

  ctx.rotate(time * dir * 1.6);
  for (let i = 0; i < 2; i++) {
    const startA = i * Math.PI + 0.3;
    const endA = startA + dir * 0.9;
    ctx.strokeStyle = i === 0 ? '#00f5d4' : '#ffd166';
    ctx.globalAlpha = 0.72;
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, 0, hubR, startA, endA, dir < 0);
    ctx.stroke();

    const tipX = Math.cos(endA) * hubR;
    const tipY = Math.sin(endA) * hubR;
    const headAngle = endA + (dir >= 0 ? Math.PI / 2 : -Math.PI / 2);
    ctx.save();
    ctx.translate(tipX, tipY);
    ctx.rotate(headAngle);
    ctx.fillStyle = i === 0 ? '#00f5d4' : '#ffd166';
    ctx.beginPath();
    ctx.moveTo(5, 0);
    ctx.lineTo(-2.8, -3.2);
    ctx.lineTo(-2.8, 3.2);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

function drawConveyorChevronArrow(
  ctx: CanvasRenderingContext2D,
  dir: 1 | -1,
  isAmber: boolean,
  pulse: number,
  baseAlpha: number
): void {
  // Local frame: +x is CW tangent, -x is CCW tangent, -y is outward normal
  ctx.save();
  ctx.translate(0, -4.4);
  if (dir < 0) {
    ctx.scale(-1, 1);
  }
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Draw crisp paired '>>' speed chevron along +x
  for (let c = 0; c < 2; c++) {
    const ox = c === 0 ? -4.2 : 1.4;
    const accent = c === 1 || isAmber ? '#ffd166' : '#00f5d4';

    // Dark ink backing for instant readability over bright skies
    ctx.strokeStyle = 'rgba(12, 16, 36, 0.85)';
    ctx.globalAlpha = baseAlpha * 0.9;
    ctx.lineWidth = 4.0;
    ctx.beginPath();
    ctx.moveTo(ox - 2.6, -3.3);
    ctx.lineTo(ox + 2.4, 0);
    ctx.lineTo(ox - 2.6, 3.3);
    ctx.stroke();

    // Vivid glowing cyan/amber chevron
    ctx.strokeStyle = c === 1 ? '#ffffff' : accent;
    ctx.globalAlpha = baseAlpha * (0.72 + pulse * 0.28);
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(ox - 2.6, -3.3);
    ctx.lineTo(ox + 2.4, 0);
    ctx.lineTo(ox - 2.6, 3.3);
    ctx.stroke();
  }
  ctx.restore();
}

function renderConveyorPerimeterChevrons(
  ctx: CanvasRenderingContext2D,
  p: Planet,
  time: number,
  baseAlpha: number
): void {
  const dir = p.conveyorDir ?? 1;

  if (p.shape === 'circle') {
    const perim = TWO_PI * p.radius;
    const count = clamp(Math.round(perim / 44), 6, 12);
    const angularFlow = (time * dir * 68) / Math.max(24, p.radius);
    for (let i = 0; i < count; i++) {
      const a = (i * TWO_PI) / count + angularFlow;
      const nx = Math.cos(a);
      const ny = Math.sin(a);
      const pulse = 0.5 + 0.5 * Math.sin(time * 9 + i * 0.9);
      ctx.save();
      ctx.translate(nx * p.radius, ny * p.radius);
      ctx.rotate(normalAngle(nx, ny));
      drawConveyorChevronArrow(ctx, dir, i % 2 === 1, pulse, baseAlpha);
      ctx.restore();
    }
    return;
  }

  const cr = Math.min(p.cornerR, p.halfW - 2, p.halfH - 2);
  const innerW = Math.max(0, p.halfW - cr);
  const innerH = Math.max(0, p.halfH - cr);
  const perim = 4 * innerW + 4 * innerH + TWO_PI * cr;
  const count = clamp(Math.round(perim / 48), 6, 14);
  const flowDist = time * dir * 68;

  for (let i = 0; i < count; i++) {
    const s = (i / count) * perim + flowDist;
    const pt = sampleRoundedBoxPerimeter(p.halfW, p.halfH, cr, s);
    const pulse = 0.5 + 0.5 * Math.sin(time * 9 + i * 0.9);
    ctx.save();
    ctx.translate(pt.x, pt.y);
    ctx.rotate(normalAngle(pt.nx, pt.ny));
    drawConveyorChevronArrow(ctx, dir, i % 2 === 1, pulse, baseAlpha);
    ctx.restore();
  }
}

function renderRailCarriageEmblem(
  ctx: CanvasRenderingContext2D,
  p: Planet,
  theme: RailTheme,
  time: number,
  baseAlpha: number
): void {
  const minR = planetMinRadius(p);
  const hubR = clamp(minR * 0.23, 7.5, 13.5);
  const pulse = 0.5 + 0.5 * Math.sin(time * 5.4 + p.seed);
  const isPaused = !p.trackLoop && (p.trackPauseTimer ?? 0) > 0;
  const alpha =
    p.kind === 'crumble' && p.crumbleState === 'shaking' ? baseAlpha * 0.55 : baseAlpha;

  ctx.save();
  // Un-rotate so the mechanical rail carriage mount stays locked to the world rail frame
  ctx.rotate(-p.rotation);
  ctx.globalAlpha = alpha;

  // Soft rail-accent ambient glow halo
  ctx.beginPath();
  ctx.arc(0, 0, hubR + 3.4, 0, TWO_PI);
  ctx.fillStyle = theme.glow;
  ctx.fill();

  // Bold #140c24 dark-ink mechanical carriage collar
  ctx.beginPath();
  ctx.arc(0, 0, hubR + 1.4, 0, TWO_PI);
  ctx.fillStyle = '#140c24';
  ctx.fill();

  // Metallic slate-indigo carriage body with glowing rail accent rim
  ctx.beginPath();
  ctx.arc(0, 0, hubR - 1.0, 0, TWO_PI);
  ctx.fillStyle = '#261c42';
  ctx.fill();
  ctx.strokeStyle = theme.accent;
  ctx.lineWidth = 1.9;
  ctx.stroke();

  // 4 tiny bolt rivets around the carriage collar
  const rivetDist = hubR * 0.67;
  ctx.fillStyle = theme.highlight;
  ctx.globalAlpha = alpha * 0.85;
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + Math.PI / 4;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * rivetDist, Math.sin(a) * rivetDist, 1.15, 0, TWO_PI);
    ctx.fill();
  }

  // Dark inner rail-pin socket + glowing center lock core
  ctx.globalAlpha = alpha;
  ctx.beginPath();
  ctx.arc(0, 0, hubR * 0.43, 0, TWO_PI);
  ctx.fillStyle = '#140c24';
  ctx.fill();

  const coreR = hubR * (isPaused ? 0.31 : 0.25) + pulse * 0.45;
  ctx.beginPath();
  ctx.arc(0, 0, coreR, 0, TWO_PI);
  ctx.fillStyle = isPaused ? '#ffffff' : theme.highlight;
  ctx.fill();

  ctx.restore();
}

export function renderPlanets(
  ctx: CanvasRenderingContext2D,
  level: LevelState,
  palette: BiomePalette
): void {
  const time = level.timeElapsed;

  // Map active anomaly cluster events to their core planets for in-world aura rings
  let anomalyByPlanet: Map<number, ClusterEventState> | null = null;
  if (level.clusterEvents && level.clusterEvents.length > 0) {
    for (const ev of level.clusterEvents) {
      if (ev.kind === 'anomaly_pulse' || ev.kind === 'anomaly_double_elite') {
        if (!anomalyByPlanet) anomalyByPlanet = new Map();
        anomalyByPlanet.set(ev.corePlanetId, ev);
      }
    }
  }

  for (const p of level.planets) {
    if (p.kind === 'crumble' && p.crumbleState === 'collapsed') {
      renderCollapsedPlanet(ctx, p, palette);
      continue;
    }
    if (p.kind === 'phase' && p.phaseState === 'ghost') {
      renderGhostPhasePlanet(ctx, p, palette, time);
      continue;
    }

    const { fill, rim } = getPlanetColors(p, palette);
    const minR = planetMinRadius(p);
    const isIceLook = p.kind === 'ice' || p.frozenOverlayTimer > 0;
    const railPts = p.trackPoints && p.trackPoints.length >= 2 ? p.trackPoints : null;
    const railTheme = railPts ? getRailTheme(resolveRailTrackKind(p, railPts)) : null;
    const anomalyEv = anomalyByPlanet ? anomalyByPlanet.get(p.id) : undefined;

    let jitterX = 0;
    let jitterY = 0;
    if (p.kind === 'crumble' && p.crumbleState === 'shaking') {
      const prog = clamp(p.crumbleTimer / Math.max(0.01, p.crumbleDuration), 0, 1);
      const amp = 1.6 + prog * 4.4;
      jitterX = Math.sin(time * 62 + p.seed) * amp;
      jitterY = Math.cos(time * 74 + p.seed * 1.7) * amp;
    }

    const phaseAlpha =
      p.kind === 'phase' && p.phaseState === 'fading'
        ? 0.38 + 0.42 * (0.5 + 0.5 * Math.sin(time * 24 + p.seed))
        : 1;

    ctx.save();
    ctx.translate(p.x + jitterX, p.y + jitterY);
    ctx.rotate(p.rotation);
    ctx.globalAlpha = phaseAlpha;

    // Subtle glowing pulsing ring around anomaly cluster core planets
    if (anomalyEv) {
      const isDoubleElite = anomalyEv.kind === 'anomaly_double_elite';
      const primaryColor = isDoubleElite ? '#ff4757' : '#c77dff';
      const secondaryColor = isDoubleElite ? '#e056fd' : '#5cf2ff';
      const pulsePhase = anomalyEv.pulsePhase ?? time * 2.4;
      const anomPulse = 0.5 + 0.5 * Math.sin(pulsePhase * 2.2 + time * 1.8);
      const waveT = (time * 0.55 + (anomalyEv.id % 5) * 0.2) % 1;

      // Soft pulsing ambient radial aura
      const auraOuter = minR + 34 + anomPulse * 10;
      const anomGrad = ctx.createRadialGradient(0, 0, minR * 0.88, 0, 0, auraOuter);
      anomGrad.addColorStop(
        0,
        isDoubleElite
          ? `rgba(255, 71, 87, ${(0.22 + anomPulse * 0.14).toFixed(3)})`
          : `rgba(199, 125, 255, ${(0.2 + anomPulse * 0.14).toFixed(3)})`
      );
      anomGrad.addColorStop(
        0.55,
        isDoubleElite ? 'rgba(224, 86, 253, 0.08)' : 'rgba(92, 242, 255, 0.08)'
      );
      anomGrad.addColorStop(1, 'rgba(20, 12, 36, 0)');
      ctx.fillStyle = anomGrad;
      ctx.beginPath();
      ctx.arc(0, 0, auraOuter, 0, TWO_PI);
      ctx.fill();

      // Expanding rhythmic anomaly pulse ring
      tracePlanetPath(ctx, p, 8 + waveT * 24);
      ctx.strokeStyle = primaryColor;
      ctx.globalAlpha = (1 - waveT) * 0.52 * phaseAlpha;
      ctx.lineWidth = 3.2 - waveT * 1.4;
      ctx.stroke();

      // Crisp counter-rotating dashed anomaly halo
      tracePlanetPath(ctx, p, 12 + anomPulse * 4.5);
      ctx.strokeStyle = secondaryColor;
      ctx.globalAlpha = (0.36 + anomPulse * 0.28) * phaseAlpha;
      ctx.lineWidth = 2.0;
      ctx.setLineDash(isDoubleElite ? [12, 8] : [8, 10]);
      ctx.lineDashOffset = (isDoubleElite ? 1 : -1) * time * 30;
      ctx.stroke();
      ctx.setLineDash([]);

      // Orbiting anomaly beacon diamonds around core planet
      const beaconCount = isDoubleElite ? 4 : 3;
      const beaconOrbitR = Math.max(p.radius, p.halfW, p.halfH) + 16 + anomPulse * 3;
      ctx.globalAlpha = (0.65 + anomPulse * 0.3) * phaseAlpha;
      for (let bi = 0; bi < beaconCount; bi++) {
        const ba = time * (isDoubleElite ? 1.15 : -0.85) + (bi * TWO_PI) / beaconCount;
        const bx = Math.cos(ba) * beaconOrbitR;
        const by = Math.sin(ba) * beaconOrbitR;
        drawRegularPolygon(ctx, bx, by, isDoubleElite ? 3.8 : 3.2, 4, ba);
        ctx.fillStyle = bi % 2 === 0 ? primaryColor : secondaryColor;
        ctx.fill();
      }
      ctx.globalAlpha = phaseAlpha;
    }

    // Subtle atmospheric outer ring for large macro planets
    const isMacroPlanet = minR >= 100;
    if (isMacroPlanet) {
      const atmoPulse = 0.5 + 0.5 * Math.sin(time * 2.2 + p.seed);
      const atmoPad = clamp(minR * 0.085, 8, 18);
      tracePlanetPath(ctx, p, atmoPad);
      ctx.strokeStyle = rim;
      ctx.globalAlpha = (0.14 + atmoPulse * 0.08) * phaseAlpha;
      ctx.lineWidth = clamp(minR * 0.045, 4.5, 9);
      ctx.stroke();

      tracePlanetPath(ctx, p, atmoPad + 6);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.24)';
      ctx.globalAlpha = 0.32 * phaseAlpha;
      ctx.lineWidth = 1.4;
      ctx.setLineDash([12, 10]);
      ctx.lineDashOffset = -time * 12;
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = phaseAlpha;
    }

    // Outer special effects behind planet body
    if (p.kind === 'bounce' && !isIceLook) {
      const pulse = 0.5 + 0.5 * Math.sin(time * 5.2 + p.seed);
      // Soft outer breathing spring halo
      tracePlanetPath(ctx, p, 9.5 + pulse * 6);
      ctx.strokeStyle = palette.bounceRim;
      ctx.globalAlpha = (0.14 + pulse * 0.14) * phaseAlpha;
      ctx.lineWidth = 5.5;
      ctx.stroke();

      // Crisp pulsing spring ring
      tracePlanetPath(ctx, p, 5.5 + pulse * 4.5);
      ctx.strokeStyle = palette.bounceRim;
      ctx.globalAlpha = (0.36 + pulse * 0.28) * phaseAlpha;
      ctx.lineWidth = 2.4;
      ctx.stroke();
      ctx.globalAlpha = phaseAlpha;
    } else if (p.kind === 'conveyor') {
      const pulse = 0.5 + 0.5 * Math.sin(time * 6.5 + p.seed);
      tracePlanetPath(ctx, p, 7.5 + pulse * 2.5);
      ctx.strokeStyle = '#00f5d4';
      ctx.globalAlpha = (0.16 + pulse * 0.12) * phaseAlpha;
      ctx.lineWidth = 4.5;
      ctx.stroke();
      ctx.globalAlpha = phaseAlpha;
    } else if (p.kind === 'molten') {
      renderMoltenEffects(ctx, p, time);
    }

    // Subtle rail-accent outer rim halo tying rail-mounted planets to their cosmic rail
    if (railTheme) {
      const railPulse = 0.5 + 0.5 * Math.sin(time * 4.4 + p.seed);
      tracePlanetPath(ctx, p, 3.2);
      ctx.strokeStyle = railTheme.accent;
      ctx.globalAlpha = (0.24 + railPulse * 0.14) * phaseAlpha;
      ctx.lineWidth = 2.4;
      ctx.stroke();
      ctx.globalAlpha = phaseAlpha;
    }

    // Soft drop shadow
    ctx.save();
    ctx.translate(3, 5);
    tracePlanetPath(ctx, p, 0);
    ctx.fillStyle = 'rgba(10, 6, 20, 0.26)';
    ctx.fill();
    ctx.restore();

    // Rotating gear teeth (drawn slightly protruding under/with main silhouette)
    if (p.kind === 'rotating') {
      renderRotatingGearDetails(ctx, p, rim);
    }

    // Iconic dark geometric silhouette fill
    tracePlanetPath(ctx, p, 0);
    ctx.fillStyle = fill;
    ctx.fill();

    // Clipped interior surface styling
    ctx.save();
    tracePlanetPath(ctx, p, -3);
    ctx.clip();

    if (isIceLook) {
      const span = Math.max(p.radius, p.halfW, p.halfH) * 2.2;
      ctx.fillStyle = 'rgba(168, 249, 255, 0.18)';
      ctx.rotate(-0.52);
      ctx.fillRect(-span, -minR * 0.65, span * 2, minR * 0.28);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
      ctx.fillRect(-span, -minR * 0.12, span * 2, minR * 0.14);
      ctx.fillStyle = 'rgba(116, 242, 255, 0.12)';
      ctx.fillRect(-span, minR * 0.28, span * 2, minR * 0.22);
    } else if (p.kind === 'bounce') {
      // Rich emerald-tinted inner glow + crisp inner spring rings
      const glowR = Math.max(p.radius, p.halfW, p.halfH);
      const bounceGrad = ctx.createRadialGradient(0, 0, glowR * 0.18, 0, 0, glowR);
      bounceGrad.addColorStop(0, 'rgba(56, 239, 125, 0.05)');
      bounceGrad.addColorStop(0.66, 'rgba(56, 239, 125, 0.14)');
      bounceGrad.addColorStop(1, 'rgba(56, 239, 125, 0.34)');
      ctx.fillStyle = bounceGrad;
      tracePlanetPath(ctx, p, 0);
      ctx.fill();

      ctx.strokeStyle = palette.bounceRim;
      ctx.globalAlpha = 0.42;
      ctx.lineWidth = 2.6;
      tracePlanetPath(ctx, p, -10.5);
      ctx.stroke();

      ctx.globalAlpha = 0.32;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(8, minR * 0.27), 0, TWO_PI);
      ctx.stroke();
    } else if (p.kind === 'conveyor') {
      renderConveyorInterior(ctx, p, time);
    } else if (p.kind === 'molten') {
      // Glowing magma ember veins
      const veinAlpha =
        p.moltenState === 'hot' ? 0.92 : p.moltenState === 'warning' ? 0.68 : 0.28;
      ctx.strokeStyle = p.moltenState === 'hot' ? '#ffd166' : '#ff6348';
      ctx.globalAlpha = veinAlpha;
      ctx.lineWidth = p.moltenState === 'hot' ? 3.4 : 2.2;
      ctx.lineCap = 'round';
      drawFractureLines(ctx, minR * 0.85, p.seed + 7);
      ctx.stroke();
    } else if (p.kind === 'phase') {
      // Faceted crystalline grid
      ctx.strokeStyle = palette.phaseRim;
      ctx.globalAlpha = 0.24;
      ctx.lineWidth = 1.6;
      drawRegularPolygon(ctx, 0, 0, minR * 0.62, 6, time * 0.2);
      ctx.stroke();
      drawRegularPolygon(ctx, 0, 0, minR * 0.32, 6, -time * 0.3);
      ctx.stroke();
    } else if (p.kind === 'singularity') {
      renderSingularityInterior(ctx, p, palette, time);
    } else if (p.kind === 'rotating') {
      renderRotatingGearDetails(ctx, p, rim);
    } else {
      // Classic TNTBF subtle flat craters (richer scaled detail on macro planets)
      ctx.fillStyle = 'rgba(255, 255, 255, 0.045)';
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

      if (isMacroPlanet) {
        // Subtle inner topographic ring + extra balanced craters scaled to macro radius
        ctx.strokeStyle = rim;
        ctx.globalAlpha = 0.14;
        ctx.lineWidth = 2;
        tracePlanetPath(ctx, p, -minR * 0.14);
        ctx.stroke();

        ctx.globalAlpha = 0.08;
        ctx.lineWidth = 1.5;
        ctx.setLineDash([10, 12]);
        tracePlanetPath(ctx, p, -minR * 0.32);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.globalAlpha = 1;
        ctx.fillStyle = 'rgba(255, 255, 255, 0.038)';
        for (let ci = 0; ci < 3; ci++) {
          const ca = p.seed * 1.7 + ci * 2.15 + 0.8;
          const cd = minR * (0.24 + (ci % 2) * 0.32);
          const cr = minR * (0.065 + (ci === 1 ? 0.04 : 0));
          ctx.beginPath();
          ctx.arc(Math.cos(ca) * cd, Math.sin(ca) * cd, cr, 0, TWO_PI);
          ctx.fill();
        }
      }
    }
    ctx.restore();

    // Bold crisp colored rim
    tracePlanetPath(ctx, p, -1.5);
    ctx.strokeStyle = rim;
    ctx.lineWidth =
      p.kind === 'bounce' ||
      p.kind === 'conveyor' ||
      (p.kind === 'molten' && p.moltenState === 'hot')
        ? 5.5
        : 4.5;
    if (p.kind === 'phase' && p.phaseState === 'fading') {
      ctx.setLineDash([10, 6]);
    }
    ctx.stroke();
    ctx.setLineDash([]);

    // Secondary crisp rim accents
    if (isIceLook) {
      tracePlanetPath(ctx, p, -5);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.42)';
      ctx.lineWidth = 1.6;
      ctx.stroke();
    } else if (p.kind === 'bounce') {
      tracePlanetPath(ctx, p, -7);
      ctx.strokeStyle = '#d8ffe7';
      ctx.globalAlpha = 0.55 * phaseAlpha;
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 8]);
      ctx.lineDashOffset = -time * 22;
      ctx.stroke();
      ctx.setLineDash([]);

      // Evenly spaced bouncy spring pads & animated upward double-chevrons (^)
      renderBouncePerimeterPads(ctx, p, rim, time, phaseAlpha);
      ctx.globalAlpha = phaseAlpha;
    } else if (p.kind === 'conveyor') {
      const dir = p.conveyorDir ?? 1;
      tracePlanetPath(ctx, p, -5.8);
      ctx.strokeStyle = '#ffd166';
      ctx.globalAlpha = 0.78 * phaseAlpha;
      ctx.lineWidth = 2.2;
      ctx.setLineDash([8, 8]);
      ctx.lineDashOffset = -time * dir * 56;
      ctx.stroke();
      ctx.setLineDash([]);

      // Animated flowing chevron arrows (>>>) racing continuously around perimeter in conveyorDir!
      renderConveyorPerimeterChevrons(ctx, p, time, phaseAlpha);
      ctx.globalAlpha = phaseAlpha;
    } else if (p.kind === 'singularity') {
      tracePlanetPath(ctx, p, -5);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }

    // Mechanical center rail-mount hub for fixed-rail moving planets
    if (railTheme) {
      renderRailCarriageEmblem(ctx, p, railTheme, time, phaseAlpha);
    }

    // Crumble fracture & countdown overlay
    if (p.kind === 'crumble') {
      renderCrumbleOverlay(ctx, p, palette);
    }

    // Respawn recovery flash
    if (p.respawnFlash > 0) {
      const f = clamp(p.respawnFlash, 0, 1);
      tracePlanetPath(ctx, p, 0);
      ctx.fillStyle = `rgba(255, 245, 210, ${f * 0.45})`;
      ctx.fill();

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

function renderSpikeCluster(
  ctx: CanvasRenderingContext2D,
  host: Planet,
  s: SpikeHazard,
  palette: BiomePalette
): void {
  const denom = Math.max(1, s.count - 1);
  for (let i = 0; i < s.count; i++) {
    const offset = (i - (s.count - 1) / 2) * (s.widthAngle / denom);
    const pt = pointOnPlanetAtAngle(host, s.angle + offset, 0);

    ctx.save();
    ctx.translate(pt.x, pt.y);
    ctx.rotate(normalAngle(pt.nx, pt.ny));

    ctx.beginPath();
    ctx.moveTo(-4.8, 1.2);
    ctx.lineTo(0, -12.8);
    ctx.lineTo(4.8, 1.2);
    ctx.closePath();

    ctx.fillStyle = s.destructible ? '#ffd166' : palette.spikeFill;
    ctx.fill();

    ctx.strokeStyle = palette.planetFill;
    ctx.lineWidth = 1.5;
    ctx.lineJoin = 'round';
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, -11.9);
    ctx.lineTo(3.8, 0.9);
    ctx.lineTo(0, 0.9);
    ctx.closePath();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.12)';
    ctx.fill();

    ctx.restore();
  }
}

function renderExplosiveBarrel(
  ctx: CanvasRenderingContext2D,
  b: ExplosiveBarrel,
  time: number
): void {
  const flash = b.hitFlash > 0;
  const r = Math.max(10, b.radius);
  const w = r * 1.48;
  const h = r * 1.92;
  const halfW = w * 0.5;
  const halfH = h * 0.5;
  const pulse = 0.5 + 0.5 * Math.sin(time * 8 + b.id * 1.7);

  ctx.save();
  ctx.translate(b.x, b.y);
  ctx.rotate(normalAngle(b.nx, b.ny));

  // Subtle volatile plasma glow aura
  if (!flash) {
    ctx.beginPath();
    ctx.arc(0, 0, r * (1.28 + pulse * 0.12), 0, TWO_PI);
    ctx.fillStyle = `rgba(255, 99, 72, ${0.14 + pulse * 0.1})`;
    ctx.fill();
  }

  // Main chunky canister body (flashes pure white when hitFlash > 0)
  traceRoundedRect(ctx, -halfW, -halfH, w, h, 4.5);
  ctx.fillStyle = flash ? '#ffffff' : '#e63946';
  ctx.fill();

  if (!flash) {
    // Clipped crimson-orange shading & hazard-yellow warning stripes
    ctx.save();
    traceRoundedRect(ctx, -halfW, -halfH, w, h, 4.5);
    ctx.clip();

    // Right-side warm orange highlight band
    ctx.fillStyle = '#ff6348';
    ctx.fillRect(-halfW + 2, -halfH, w * 0.55, h);

    // Top & bottom hazard-yellow caution bands with diagonal dark-ink chevrons
    const stripeH = 4.6;
    const stripeYs = [-halfH + 4.4, halfH - 4.4 - stripeH];
    for (const sy of stripeYs) {
      ctx.fillStyle = '#ffd166';
      ctx.fillRect(-halfW, sy, w, stripeH);
      ctx.fillStyle = '#181026';
      for (let sx = -halfW - 4; sx < halfW + 6; sx += 7.5) {
        ctx.beginPath();
        ctx.moveTo(sx, sy + stripeH);
        ctx.lineTo(sx + 3.2, sy);
        ctx.lineTo(sx + 6.0, sy);
        ctx.lineTo(sx + 2.8, sy + stripeH);
        ctx.closePath();
        ctx.fill();
      }
    }

    // Dark steel top & bottom rim caps
    ctx.fillStyle = '#251a38';
    ctx.fillRect(-halfW, -halfH, w, 4.2);
    ctx.fillRect(-halfW, halfH - 4.2, w, 4.2);
    ctx.restore();

    // Glowing plasma core window in center of canister
    const winW = w * 0.62;
    const winH = h * 0.34;
    traceRoundedRect(ctx, -winW * 0.5, -winH * 0.5, winW, winH, 3);
    ctx.fillStyle = '#1a0c1e';
    ctx.fill();
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 1.3;
    ctx.stroke();

    // Pulsing molten plasma inside window
    traceRoundedRect(ctx, -winW * 0.5 + 1.5, -winH * 0.5 + 1.5, winW - 3, winH - 3, 2);
    ctx.fillStyle = pulse > 0.5 ? '#ff9f43' : '#ff6348';
    ctx.globalAlpha = 0.78 + pulse * 0.22;
    ctx.fill();
    ctx.globalAlpha = 1;

    // Tiny crisp warning flame icon inside plasma core window
    ctx.beginPath();
    ctx.moveTo(0, -winH * 0.34);
    ctx.bezierCurveTo(3.6, -0.5, 4.2, winH * 0.28, 0, winH * 0.36);
    ctx.bezierCurveTo(-4.2, winH * 0.28, -3.6, -0.5, 0, -winH * 0.34);
    ctx.closePath();
    ctx.fillStyle = '#fff9db';
    ctx.fill();

    // Top pressure nozzle cap protruding slightly
    traceRoundedRect(ctx, -halfW * 0.42, -halfH - 3.2, w * 0.42, 3.6, 1.5);
    ctx.fillStyle = '#ffd166';
    ctx.fill();
    ctx.strokeStyle = '#140d21';
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }

  // Bold chunky ink outline around canister
  traceRoundedRect(ctx, -halfW, -halfH, w, h, 4.5);
  ctx.strokeStyle = flash ? '#ffffff' : '#140d21';
  ctx.lineWidth = 2.2;
  ctx.stroke();

  ctx.restore();

  // Mini HP bar if damaged
  if (b.hp < b.maxHp && b.hp > 0) {
    drawHpBar(
      ctx,
      b.x + b.nx * (r + 10),
      b.y + b.ny * (r + 10),
      b.hp / Math.max(1, b.maxHp),
      22,
      3.5,
      '#ff9f43',
      '#140d21'
    );
  }
}

export function renderBarrels(
  ctx: CanvasRenderingContext2D,
  level: LevelState,
  planetMap: Map<number, Planet>
): void {
  if (!level.barrels || level.barrels.length === 0) return;
  const time = level.timeElapsed;
  for (const b of level.barrels) {
    if (b.dead) continue;
    const host = planetMap.get(b.planetId);
    if (host && !isPlanetSolid(host)) continue;
    renderExplosiveBarrel(ctx, b, time);
  }
}

// ============================================================================
// 4.5 IN-MAP STAGE POIS (Shop Kiosk, Sacrifice Altar, Elite Stronghold)
// ============================================================================

function drawPoiPromptPill(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  text: string,
  borderColor: string,
  textColor: string,
  pulse: number
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.font = '800 11.5px "Inter", "PingFang SC", system-ui, sans-serif';
  const tw = ctx.measureText(text).width;
  const pw = tw + 18;
  const ph = 22;

  // Soft outer glow halo
  traceRoundedRect(ctx, -pw * 0.5 - 2, -ph * 0.5 - 2, pw + 4, ph + 4, 13);
  ctx.fillStyle = borderColor;
  ctx.globalAlpha = 0.18 + pulse * 0.14;
  ctx.fill();
  ctx.globalAlpha = 1;

  // Crisp dark pill with neon border
  traceRoundedRect(ctx, -pw * 0.5, -ph * 0.5, pw, ph, 11);
  ctx.fillStyle = 'rgba(14, 9, 26, 0.92)';
  ctx.fill();
  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 1.8;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = textColor;
  ctx.fillText(text, 0, 0.5);
  ctx.restore();
}

function renderShopPoi(
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  nx: number,
  ny: number,
  poi: StagePoi,
  isNearby: boolean,
  time: number,
  isTouchUi = false
): void {
  const pulse = 0.5 + 0.5 * Math.sin(time * 4.5 + poi.id);
  const signBob = Math.sin(time * 3.6 + poi.id) * 2.5;

  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(normalAngle(nx, ny));

  // Soft warm cyan-gold lantern glow behind kiosk
  const glowR = isNearby ? 44 : 36;
  const lanternGlow = ctx.createRadialGradient(0, -18, 4, 0, -18, glowR);
  lanternGlow.addColorStop(0, isNearby ? 'rgba(255, 209, 102, 0.34)' : 'rgba(0, 245, 212, 0.22)');
  lanternGlow.addColorStop(0.55, 'rgba(0, 245, 212, 0.1)');
  lanternGlow.addColorStop(1, 'rgba(0, 245, 212, 0)');
  ctx.fillStyle = lanternGlow;
  ctx.beginPath();
  ctx.arc(0, -18, glowR, 0, TWO_PI);
  ctx.fill();

  // Ground base platform pad
  traceRoundedRect(ctx, -20, -3.5, 40, 5.5, 2.5);
  ctx.fillStyle = '#1b1433';
  ctx.fill();
  ctx.strokeStyle = '#00f5d4';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Main cosmic kiosk body
  traceRoundedRect(ctx, -16, -27, 32, 24, 4);
  ctx.fillStyle = '#140f29';
  ctx.fill();
  ctx.strokeStyle = isNearby ? '#ffd166' : '#00f5d4';
  ctx.lineWidth = isNearby ? 2.2 : 1.7;
  ctx.stroke();

  // Glowing holographic counter display window
  traceRoundedRect(ctx, -12, -23, 24, 13, 3);
  ctx.fillStyle = 'rgba(0, 245, 212, 0.16)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(0, 245, 212, 0.72)';
  ctx.lineWidth = 1.1;
  ctx.stroke();

  // Tiny glowing merchandise icons inside display window
  ctx.fillStyle = '#ffd166';
  drawFourPointStar(ctx, -6.5, -16.5, 3.2, 1.3);
  ctx.fill();
  ctx.fillStyle = '#00f5d4';
  drawRegularPolygon(ctx, 0, -16.5, 3, 4, 0);
  ctx.fill();
  ctx.fillStyle = '#ff6b81';
  ctx.beginPath();
  ctx.arc(6.5, -16.5, 2.4, 0, TWO_PI);
  ctx.fill();

  // Counter ledge trim
  traceRoundedRect(ctx, -17.5, -10.5, 35, 3.6, 1.8);
  ctx.fillStyle = '#ffd166';
  ctx.fill();
  ctx.strokeStyle = '#140f29';
  ctx.lineWidth = 1.1;
  ctx.stroke();

  // Holographic striped awning canopy
  const awningY = -34;
  ctx.beginPath();
  ctx.moveTo(-17, -26);
  ctx.lineTo(-21, awningY + 8);
  ctx.lineTo(21, awningY + 8);
  ctx.lineTo(17, -26);
  ctx.closePath();
  ctx.fillStyle = '#0f2738';
  ctx.fill();

  const stripes = 5;
  const stripeW = 40 / stripes;
  for (let i = 0; i < stripes; i++) {
    const x0 = -20 + i * stripeW;
    ctx.beginPath();
    ctx.moveTo(x0 + 0.5, -26);
    ctx.lineTo(x0, awningY + 8);
    ctx.lineTo(x0 + stripeW, awningY + 8);
    ctx.lineTo(x0 + stripeW - 0.5, -26);
    ctx.closePath();
    ctx.fillStyle = i % 2 === 0 ? '#00f5d4' : '#ffd166';
    ctx.globalAlpha = 0.88;
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Awning crisp ink border
  ctx.beginPath();
  ctx.moveTo(-17, -26);
  ctx.lineTo(-21, awningY + 8);
  ctx.lineTo(21, awningY + 8);
  ctx.lineTo(17, -26);
  ctx.closePath();
  ctx.strokeStyle = '#140f29';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Twin hanging mini neon lanterns under awning eaves
  for (const side of [-1, 1]) {
    const lx = side * 18;
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(lx, awningY + 8);
    ctx.lineTo(lx, awningY + 12.5);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(lx, awningY + 14.5, 2.5 + pulse * 0.4, 0, TWO_PI);
    ctx.fillStyle = '#ffd166';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(lx, awningY + 14.5, 1.1, 0, TWO_PI);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
  }

  // Floating holographic coin/wrench emblem above awning
  const signY = -44 + signBob;
  ctx.save();
  ctx.translate(0, signY);

  // Holo emitter beam cone from awning roof
  ctx.beginPath();
  ctx.moveTo(-5, 10 - signBob);
  ctx.lineTo(-10, 4);
  ctx.lineTo(10, 4);
  ctx.lineTo(5, 10 - signBob);
  ctx.closePath();
  ctx.fillStyle = 'rgba(0, 245, 212, 0.16)';
  ctx.fill();

  // Holographic medallion ring
  ctx.beginPath();
  ctx.arc(0, 0, 9.5, 0, TWO_PI);
  ctx.fillStyle = 'rgba(15, 10, 32, 0.82)';
  ctx.fill();
  ctx.strokeStyle = '#00f5d4';
  ctx.lineWidth = 1.8;
  ctx.stroke();

  // Glowing golden coin-diamond core inside hologram
  drawRegularPolygon(ctx, 0, 0, 5.2, 4, 0);
  ctx.fillStyle = '#ffd166';
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Tiny orbiting spark dot on holo ring
  const spA = time * 3.4;
  ctx.beginPath();
  ctx.arc(Math.cos(spA) * 9.5, Math.sin(spA) * 9.5, 1.7, 0, TWO_PI);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.restore();

  ctx.restore();

  // Upright crisp single-line prompt pill when player is nearby
  if (isNearby) {
    const label = poi.label || '星际商店';
    drawPoiPromptPill(
      ctx,
      sx + nx * 64,
      sy + ny * 64,
      isTouchUi ? label : `[E] ${label}`,
      '#00f5d4',
      '#ffd166',
      pulse
    );
  }
}

function renderSacrificePoi(
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  nx: number,
  ny: number,
  poi: StagePoi,
  isNearby: boolean,
  time: number,
  isTouchUi = false
): void {
  const active = !poi.used;
  const pulse = 0.5 + 0.5 * Math.sin(time * 5.2 + poi.id);

  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(normalAngle(nx, ny));

  // Mysterious crimson-violet aura when active
  if (active) {
    const auraR = isNearby ? 46 : 38;
    const aura = ctx.createRadialGradient(0, -24, 4, 0, -24, auraR);
    aura.addColorStop(0, 'rgba(255, 71, 87, 0.34)');
    aura.addColorStop(0.5, 'rgba(224, 86, 253, 0.16)');
    aura.addColorStop(1, 'rgba(224, 86, 253, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, -24, auraR, 0, TWO_PI);
    ctx.fill();
  }

  // Stepped obsidian altar plinth
  traceRoundedRect(ctx, -19, -4.5, 38, 6.5, 2);
  ctx.fillStyle = active ? '#1b0d29' : '#231e30';
  ctx.fill();
  ctx.strokeStyle = active ? '#e056fd' : '#58506b';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  traceRoundedRect(ctx, -13, -9.5, 26, 5.5, 1.8);
  ctx.fillStyle = active ? '#241038' : '#2a2438';
  ctx.fill();
  ctx.strokeStyle = active ? '#ff4757' : '#58506b';
  ctx.lineWidth = 1.3;
  ctx.stroke();

  // Tall faceted runic obelisk monolith
  ctx.beginPath();
  ctx.moveTo(-9, -9);
  ctx.lineTo(-6.5, -35);
  ctx.lineTo(-2.5, -42);
  ctx.lineTo(-1.2, -31);
  ctx.lineTo(1.2, -31);
  ctx.lineTo(2.5, -42);
  ctx.lineTo(6.5, -35);
  ctx.lineTo(9, -9);
  ctx.closePath();
  ctx.fillStyle = active ? '#160922' : '#252033';
  ctx.fill();
  ctx.strokeStyle = active ? (isNearby ? '#ff6b81' : '#c77dff') : '#615875';
  ctx.lineWidth = active && isNearby ? 2.1 : 1.6;
  ctx.stroke();

  // Glowing carved runic glyph down obelisk center
  ctx.strokeStyle = active ? '#ff4757' : '#4a435c';
  ctx.globalAlpha = active ? 0.72 + pulse * 0.28 : 0.45;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(0, -13);
  ctx.lineTo(0, -28);
  ctx.moveTo(-3.5, -22);
  ctx.lineTo(0, -18.5);
  ctx.lineTo(3.5, -22);
  ctx.moveTo(-3, -15.5);
  ctx.lineTo(3, -15.5);
  ctx.stroke();
  ctx.globalAlpha = 1;

  if (active) {
    // Pulsing crimson-violet altar flame cradled between split monolith tips
    const flameH = 12 + pulse * 3.5;
    const flameY = -36;
    ctx.beginPath();
    ctx.moveTo(0, flameY - flameH);
    ctx.bezierCurveTo(6.5, flameY - 4, 5.5, flameY + 4, 0, flameY + 5);
    ctx.bezierCurveTo(-5.5, flameY + 4, -6.5, flameY - 4, 0, flameY - flameH);
    ctx.closePath();
    ctx.fillStyle = '#ff4757';
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(0, flameY - flameH * 0.65);
    ctx.bezierCurveTo(3.2, flameY - 2, 2.8, flameY + 2.5, 0, flameY + 3.2);
    ctx.bezierCurveTo(-2.8, flameY + 2.5, -3.2, flameY - 2, 0, flameY - flameH * 0.65);
    ctx.closePath();
    ctx.fillStyle = '#ffd1dc';
    ctx.fill();

    // 3 orbiting dark-violet & crimson rune diamonds around obelisk tip
    for (let i = 0; i < 3; i++) {
      const a = time * 2.4 + (i * TWO_PI) / 3;
      const rx = Math.cos(a) * 14.5;
      const ry = -37 + Math.sin(a) * 5.2;
      ctx.save();
      ctx.translate(rx, ry);
      drawRegularPolygon(ctx, 0, 0, 3.1, 4, 0);
      ctx.fillStyle = i === 0 ? '#ff4757' : '#e056fd';
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 0.8;
      ctx.stroke();
      ctx.restore();
    }
  } else {
    // Extinguished altar: subtle dormant ash crystal
    drawRegularPolygon(ctx, 0, -35, 3, 4, 0);
    ctx.fillStyle = 'rgba(130, 122, 152, 0.45)';
    ctx.fill();
  }

  ctx.restore();

  // Upright crisp single-line prompt pill when player is nearby & altar is unused
  if (isNearby && active) {
    const label = poi.label || '星穹献祭坛';
    drawPoiPromptPill(
      ctx,
      sx + nx * 64,
      sy + ny * 64,
      isTouchUi ? label : `[E] ${label}`,
      '#e056fd',
      '#ffb8c6',
      pulse
    );
  }
}

function renderElitePoi(
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  nx: number,
  ny: number,
  poi: StagePoi,
  time: number
): void {
  const active = !poi.used;
  const pulse = 0.5 + 0.5 * Math.sin(time * 6.5 + poi.id);
  const wave = Math.sin(time * 5.6 + poi.id) * 2.6;

  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(normalAngle(nx, ny));

  if (active) {
    // Menacing pulsing red/orange hazard sigil ring painted across the macro planet surface
    const sigilGlow = ctx.createRadialGradient(0, -4, 4, 0, -4, 34);
    sigilGlow.addColorStop(0, `rgba(255, 71, 87, ${0.28 + pulse * 0.16})`);
    sigilGlow.addColorStop(0.65, 'rgba(255, 159, 67, 0.1)');
    sigilGlow.addColorStop(1, 'rgba(255, 71, 87, 0)');
    ctx.fillStyle = sigilGlow;
    ctx.beginPath();
    ctx.arc(0, -4, 34, 0, TWO_PI);
    ctx.fill();

    // Ground hazard sigil band + warning chevron notches
    traceRoundedRect(ctx, -24, -3.5, 48, 5, 2.5);
    ctx.fillStyle = '#240b16';
    ctx.fill();
    ctx.strokeStyle = '#ff5733';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    ctx.strokeStyle = '#ff9f43';
    ctx.lineWidth = 1.5;
    ctx.globalAlpha = 0.65 + pulse * 0.35;
    ctx.beginPath();
    ctx.arc(0, 2, 22 + pulse * 3, Math.PI * 1.12, Math.PI * 1.88);
    ctx.stroke();
    ctx.globalAlpha = 1;

    // Dark iron battle standard pole + cross-bar
    ctx.strokeStyle = '#1b1024';
    ctx.lineWidth = 4.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 1);
    ctx.lineTo(0, -38);
    ctx.stroke();

    ctx.strokeStyle = '#ff9f43';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 1);
    ctx.lineTo(0, -38);
    ctx.moveTo(-7, -34);
    ctx.lineTo(7, -34);
    ctx.stroke();

    // Waving tattered crimson-orange battle standard
    ctx.beginPath();
    ctx.moveTo(1, -35);
    ctx.quadraticCurveTo(13, -34 + wave * 0.4, 24, -30 + wave);
    ctx.lineTo(18, -24 + wave * 0.7);
    ctx.lineTo(23, -18 + wave * 0.9);
    ctx.quadraticCurveTo(12, -19 + wave * 0.4, 1, -20);
    ctx.closePath();
    ctx.fillStyle = '#ff4757';
    ctx.fill();
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Sharp geometric skull/hazard diamond sigil on banner
    drawRegularPolygon(ctx, 10, -27 + wave * 0.35, 3.6, 4, 0);
    ctx.fillStyle = '#1a0918';
    ctx.fill();
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Pulsing danger beacon spark on pole finial
    ctx.beginPath();
    ctx.arc(0, -40, 3.2 + pulse * 1.1, 0, TWO_PI);
    ctx.fillStyle = '#ff5733';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, -40, 1.4, 0, TWO_PI);
    ctx.fillStyle = '#fff3b0';
    ctx.fill();
  } else {
    // Conquered subtle gold seal on planet surface
    traceRoundedRect(ctx, -18, -3, 36, 4.5, 2.2);
    ctx.fillStyle = 'rgba(255, 209, 102, 0.2)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 209, 102, 0.72)';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Shortened serene gold victory standard
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 1);
    ctx.lineTo(0, -24);
    ctx.stroke();

    // Conquered radiant 4-point gold seal emblem
    drawFourPointStar(ctx, 0, -27, 6.2, 2.4);
    ctx.fillStyle = '#ffd166';
    ctx.fill();
    ctx.strokeStyle = '#fff9db';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  ctx.restore();
}

function renderForgePoi(
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  nx: number,
  ny: number,
  poi: StagePoi,
  isNearby: boolean,
  time: number,
  isTouchUi = false
): void {
  const pulse = 0.5 + 0.5 * Math.sin(time * 5.4 + poi.id);
  const floatBob = Math.sin(time * 3.8 + poi.id) * 2.2;

  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(normalAngle(nx, ny));

  // Warm molten-orange & cyan cosmic forge aura
  const glowR = isNearby ? 48 : 38;
  const forgeGlow = ctx.createRadialGradient(0, -18, 4, 0, -18, glowR);
  forgeGlow.addColorStop(0, isNearby ? 'rgba(255, 159, 67, 0.42)' : 'rgba(255, 159, 67, 0.28)');
  forgeGlow.addColorStop(0.52, 'rgba(92, 242, 255, 0.14)');
  forgeGlow.addColorStop(1, 'rgba(255, 99, 72, 0)');
  ctx.fillStyle = forgeGlow;
  ctx.beginPath();
  ctx.arc(0, -18, glowR, 0, TWO_PI);
  ctx.fill();

  // Rising glowing molten ember sparks drifting upward from crucible
  for (let i = 0; i < 5; i++) {
    const cycle = (time * (0.65 + (i % 3) * 0.18) + i * 0.23 + poi.id * 0.17) % 1;
    const ex = Math.sin(time * 3.1 + i * 2.4) * (9 + (i % 2) * 4);
    const ey = -14 - cycle * 38;
    const eAlpha = Math.sin(cycle * Math.PI) * 0.92;
    const er = (1 - cycle * 0.55) * (i % 2 === 0 ? 2.6 : 1.9);

    ctx.save();
    ctx.globalAlpha = eAlpha;
    ctx.fillStyle = i === 2 ? '#5cf2ff' : i % 2 === 0 ? '#ffd166' : '#ff6348';
    drawRegularPolygon(ctx, ex, ey, er, 4, time * 2 + i);
    ctx.fill();
    ctx.restore();
  }

  // Heavy stepped cosmic rune pedestal base
  traceRoundedRect(ctx, -21, -4.5, 42, 6.5, 2.5);
  ctx.fillStyle = '#19102b';
  ctx.fill();
  ctx.strokeStyle = isNearby ? '#ffd166' : '#5cf2ff';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Crucible furnace chamber underneath anvil
  traceRoundedRect(ctx, -15, -14.5, 30, 10.5, 3);
  ctx.fillStyle = '#140c24';
  ctx.fill();
  ctx.strokeStyle = '#ff9f43';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Glowing molten hearth core window
  const hearthGrad = ctx.createRadialGradient(0, -9, 1, 0, -9, 10);
  hearthGrad.addColorStop(0, '#fff4b8');
  hearthGrad.addColorStop(0.5, '#ff9f43');
  hearthGrad.addColorStop(1, '#ff4757');
  traceRoundedRect(ctx, -9.5, -12.2, 19, 6.2, 2.5);
  ctx.fillStyle = hearthGrad;
  ctx.globalAlpha = 0.8 + pulse * 0.2;
  ctx.fill();
  ctx.globalAlpha = 1;

  // Vertical furnace grate bars across molten hearth
  ctx.strokeStyle = '#140c24';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-4, -12.5);
  ctx.lineTo(-4, -5.8);
  ctx.moveTo(4, -12.5);
  ctx.lineTo(4, -5.8);
  ctx.stroke();

  // Iconic bold Cosmic Anvil silhouette mounted atop crucible
  ctx.beginPath();
  ctx.moveTo(-11, -14);
  ctx.lineTo(-8, -22);
  ctx.lineTo(-19.5, -26.5); // pointed anvil horn left
  ctx.lineTo(-12, -31.5);
  ctx.lineTo(13.5, -31.5);
  ctx.lineTo(18.5, -26.5); // beveled anvil heel right
  ctx.lineTo(8, -22);
  ctx.lineTo(11, -14);
  ctx.closePath();
  ctx.fillStyle = '#1c1330';
  ctx.fill();
  ctx.strokeStyle = '#140c24';
  ctx.lineWidth = 3.2;
  ctx.lineJoin = 'round';
  ctx.stroke();

  ctx.strokeStyle = isNearby ? '#ffd166' : '#ff9f43';
  ctx.lineWidth = isNearby ? 2.1 : 1.7;
  ctx.stroke();

  // Glowing molten-orange top striking face sheen
  ctx.strokeStyle = '#fff4b8';
  ctx.globalAlpha = 0.72 + pulse * 0.28;
  ctx.lineWidth = 2.0;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-11, -30.5);
  ctx.lineTo(12.5, -30.5);
  ctx.stroke();
  ctx.globalAlpha = 1;

  // Carved glowing cyan star-rune emblem on anvil waist
  ctx.strokeStyle = '#5cf2ff';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-4.2, -25.5);
  ctx.lineTo(0, -21.5);
  ctx.lineTo(4.2, -25.5);
  ctx.moveTo(0, -27.2);
  ctx.lineTo(0, -18.2);
  ctx.stroke();

  // Floating glowing star-core spark & arcane rune ring hovering over anvil
  const orbY = -41 + floatBob;
  ctx.save();
  ctx.translate(0, orbY);
  ctx.beginPath();
  ctx.arc(0, 0, 7.5 + pulse * 1.4, 0, TWO_PI);
  ctx.strokeStyle = '#5cf2ff';
  ctx.globalAlpha = 0.55 + pulse * 0.35;
  ctx.lineWidth = 1.5;
  ctx.setLineDash([4, 4]);
  ctx.rotate(time * 2.2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.rotate(-time * 2.2);
  ctx.globalAlpha = 1;

  drawFourPointStar(ctx, 0, 0, 5.6 + pulse * 0.9, 2.2);
  ctx.fillStyle = '#ff9f43';
  ctx.fill();
  drawFourPointStar(ctx, 0, 0, 3.2, 1.2);
  ctx.fillStyle = '#fff9db';
  ctx.fill();
  ctx.restore();

  ctx.restore();

  const forgeLabel = poi.label || '锻造炉';
  if (isNearby) {
    drawPoiPromptPill(
      ctx,
      sx + nx * 64,
      sy + ny * 64,
      isTouchUi ? `点击交互 · ${forgeLabel}` : `[E] ${forgeLabel}`,
      '#ff9f43',
      '#fff4c2',
      pulse
    );
  } else {
    drawPoiPromptPill(
      ctx,
      sx + nx * 58,
      sy + ny * 58,
      forgeLabel,
      'rgba(255, 159, 67, 0.55)',
      '#ffe5b4',
      pulse * 0.4
    );
  }
}

function renderVaultPoi(
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  nx: number,
  ny: number,
  poi: StagePoi,
  isNearby: boolean,
  time: number,
  isTouchUi = false,
  level?: LevelState
): void {
  const locked = !poi.used;
  const pulse = 0.5 + 0.5 * Math.sin(time * 5.0 + poi.id);

  // Resolve pylon progress from matching vault cluster event if present
  let alivePylons = 0;
  let totalPylons = 0;
  if (locked && level?.clusterEvents) {
    const vaultEv = level.clusterEvents.find(
      (ev) => ev.kind === 'vault' && ev.corePlanetId === poi.planetId
    );
    if (vaultEv && vaultEv.pylonEnemyIds) {
      totalPylons = vaultEv.pylonsTotal ?? vaultEv.pylonEnemyIds.length;
      for (const id of vaultEv.pylonEnemyIds) {
        if (level.enemies.some((e) => e.id === id && !e.dead)) {
          alivePylons++;
        }
      }
    }
  }

  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(normalAngle(nx, ny));

  // Vault pedestal base pad
  traceRoundedRect(ctx, -20, -4, 40, 5.8, 2.4);
  ctx.fillStyle = '#18102b';
  ctx.fill();
  ctx.strokeStyle = locked ? '#5cf2ff' : '#ffd166';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  if (locked) {
    // Gleaming locked treasure chest inside barrier
    traceRoundedRect(ctx, -14, -22, 28, 18.5, 4);
    ctx.fillStyle = '#241438';
    ctx.fill();
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 1.8;
    ctx.stroke();

    // Chest lid seam & vertical gold straps
    ctx.fillStyle = '#ffd166';
    ctx.fillRect(-13.5, -14.8, 27, 2.2);
    ctx.fillRect(-8.5, -21.5, 2.6, 17.5);
    ctx.fillRect(5.9, -21.5, 2.6, 17.5);

    // Golden center clasp
    traceRoundedRect(ctx, -3.5, -17.2, 7, 6.2, 1.6);
    ctx.fillStyle = '#ff9f43';
    ctx.fill();
    ctx.strokeStyle = '#140c24';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Hexagonal cyan energy barrier dome encasing the chest
    const domeR = 26;
    const domeCy = -12;

    const domeGlow = ctx.createRadialGradient(0, domeCy, 6, 0, domeCy, domeR + 14);
    domeGlow.addColorStop(0, 'rgba(92, 242, 255, 0.14)');
    domeGlow.addColorStop(0.68, `rgba(92, 242, 255, ${(0.24 + pulse * 0.14).toFixed(3)})`);
    domeGlow.addColorStop(1, 'rgba(92, 242, 255, 0)');
    ctx.fillStyle = domeGlow;
    ctx.beginPath();
    ctx.arc(0, domeCy, domeR + 14, 0, TWO_PI);
    ctx.fill();

    // Clipped hexagonal shield dome fill + honeycomb energy lattice
    ctx.save();
    drawRegularPolygon(ctx, 0, domeCy, domeR, 6, Math.PI / 6);
    ctx.fillStyle = `rgba(92, 242, 255, ${(0.12 + pulse * 0.08).toFixed(3)})`;
    ctx.fill();
    ctx.clip();

    // Faint internal hexagonal energy facet lines
    ctx.strokeStyle = 'rgba(180, 252, 255, 0.34)';
    ctx.lineWidth = 1.05;
    drawRegularPolygon(ctx, 0, domeCy, domeR * 0.62, 6, Math.PI / 6);
    ctx.stroke();
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = Math.PI / 6 + (i * TWO_PI) / 6;
      ctx.moveTo(Math.cos(a) * domeR * 0.62, domeCy + Math.sin(a) * domeR * 0.62);
      ctx.lineTo(Math.cos(a) * domeR, domeCy + Math.sin(a) * domeR);
    }
    ctx.stroke();
    ctx.restore();

    // Crisp outer hexagonal cyan barrier rim
    drawRegularPolygon(ctx, 0, domeCy, domeR, 6, Math.PI / 6);
    ctx.strokeStyle = '#140c24';
    ctx.lineWidth = 3.6;
    ctx.stroke();
    ctx.strokeStyle = '#5cf2ff';
    ctx.lineWidth = isNearby ? 2.4 : 2.0;
    ctx.stroke();

    // Pulsing lock emblem mounted at barrier dome crown
    const lockY = domeCy - domeR - 1;
    ctx.save();
    ctx.translate(0, lockY);
    const lockScale = 1 + pulse * 0.1;
    ctx.scale(lockScale, lockScale);

    // Lock shackle arc
    ctx.beginPath();
    ctx.arc(0, -3.5, 4.2, Math.PI, 0);
    ctx.strokeStyle = '#140c24';
    ctx.lineWidth = 3.6;
    ctx.stroke();
    ctx.strokeStyle = '#a8f9ff';
    ctx.lineWidth = 1.9;
    ctx.stroke();

    // Lock body
    traceRoundedRect(ctx, -6, -3.5, 12, 9.5, 2.4);
    ctx.fillStyle = '#140c24';
    ctx.fill();
    ctx.strokeStyle = '#5cf2ff';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Keyhole dot
    ctx.beginPath();
    ctx.arc(0, 1.2, 1.8, 0, TWO_PI);
    ctx.fillStyle = '#ffd166';
    ctx.fill();
    ctx.restore();
  } else {
    // Open glowing golden treasure chest!
    // Radiant golden treasure light beam pouring out of open chest
    const beamGrad = ctx.createLinearGradient(0, -14, 0, -56);
    beamGrad.addColorStop(0, 'rgba(255, 209, 102, 0.56)');
    beamGrad.addColorStop(0.55, 'rgba(255, 244, 184, 0.22)');
    beamGrad.addColorStop(1, 'rgba(255, 209, 102, 0)');
    ctx.beginPath();
    ctx.moveTo(-12, -14);
    ctx.lineTo(-22, -56);
    ctx.lineTo(22, -56);
    ctx.lineTo(12, -14);
    ctx.closePath();
    ctx.fillStyle = beamGrad;
    ctx.fill();

    // Open tilted golden lid behind chest cavity
    ctx.save();
    ctx.translate(-12, -16);
    ctx.rotate(-0.62);
    traceRoundedRect(ctx, 0, -9, 24, 8.5, 3.5);
    ctx.fillStyle = '#331d47';
    ctx.fill();
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 1.8;
    ctx.stroke();
    ctx.restore();

    // Chest lower base brimming with gold shimmer
    traceRoundedRect(ctx, -14, -16, 28, 12.5, 3);
    ctx.fillStyle = '#241438';
    ctx.fill();
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 1.9;
    ctx.stroke();

    // Sparkling mound of golden coins peeking over chest rim
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.arc(-6, -16, 4.2, Math.PI, 0);
    ctx.arc(0, -17.2, 5.0, Math.PI, 0);
    ctx.arc(6.5, -16, 4.0, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#fff9db';
    ctx.beginPath();
    ctx.arc(-1, -18.5, 2.1, 0, TWO_PI);
    ctx.fill();

    // Floating golden sparkle stars rising from open chest
    for (let i = 0; i < 3; i++) {
      const cyc = (time * 0.75 + i * 0.33) % 1;
      const sxOff = (i - 1) * 9 + Math.sin(time * 4 + i * 2) * 2.5;
      const syOff = -22 - cyc * 26;
      ctx.save();
      ctx.globalAlpha = Math.sin(cyc * Math.PI);
      ctx.fillStyle = i === 1 ? '#ffffff' : '#ffd166';
      drawFourPointStar(ctx, sxOff, syOff, 4.2 - cyc * 1.4, 1.5);
      ctx.fill();
      ctx.restore();
    }
  }

  ctx.restore();

  // Upright crisp status / interaction pill for locked vault
  if (locked) {
    let pillText = '供能宝库 · 需破晶柱';
    let borderCol = '#5cf2ff';
    let textCol = '#d8fcff';
    if (totalPylons > 0 && alivePylons > 0) {
      pillText = `供能宝库 · 需破晶柱 (${alivePylons}/${totalPylons})`;
    } else if (totalPylons > 0 && alivePylons === 0 && isNearby) {
      pillText = isTouchUi ? '开启供能宝库' : '[E] 开启供能宝库';
      borderCol = '#ffd166';
      textCol = '#fff4c2';
    }
    if (isNearby || alivePylons > 0) {
      drawPoiPromptPill(
        ctx,
        sx + nx * 62,
        sy + ny * 62,
        pillText,
        borderCol,
        textCol,
        pulse
      );
    }
  }
}

function renderBountyPoi(
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  nx: number,
  ny: number,
  poi: StagePoi,
  isNearby: boolean,
  time: number,
  isTouchUi = false,
  level?: LevelState
): void {
  const active = !poi.used;
  const pulse = 0.5 + 0.5 * Math.sin(time * 5.6 + poi.id);
  const wave = Math.sin(time * 5.0 + poi.id) * 2.4;

  const bountyEv = level?.clusterEvents?.find(
    (ev) => ev.kind === 'bounty' && ev.corePlanetId === poi.planetId
  );
  const isTrialLive = bountyEv?.state === 'active';
  const isCompleted = bountyEv?.state === 'completed' || (poi.used && bountyEv?.state !== 'failed');

  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(normalAngle(nx, ny));

  if (active) {
    // Radiant golden aura behind trial obelisk
    const auraR = isTrialLive ? 52 : isNearby ? 46 : 38;
    const aura = ctx.createRadialGradient(0, -24, 4, 0, -24, auraR);
    aura.addColorStop(
      0,
      isTrialLive ? 'rgba(255, 159, 67, 0.42)' : 'rgba(255, 209, 102, 0.34)'
    );
    aura.addColorStop(0.55, 'rgba(255, 209, 102, 0.12)');
    aura.addColorStop(1, 'rgba(255, 209, 102, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, -24, auraR, 0, TWO_PI);
    ctx.fill();
  }

  // Stepped obsidian & gold pedestal plinth
  traceRoundedRect(ctx, -19, -4.5, 38, 6.2, 2.2);
  ctx.fillStyle = active ? '#1b112e' : '#211c2e';
  ctx.fill();
  ctx.strokeStyle = active ? '#ffd166' : '#5e5673';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  traceRoundedRect(ctx, -12, -9, 24, 5, 1.8);
  ctx.fillStyle = active ? '#291a3d' : '#272236';
  ctx.fill();
  ctx.strokeStyle = active ? '#ff9f43' : '#5e5673';
  ctx.lineWidth = 1.3;
  ctx.stroke();

  // Tall golden obelisk / banner spire
  ctx.beginPath();
  ctx.moveTo(-6.5, -8.5);
  ctx.lineTo(-4.8, -36);
  ctx.lineTo(0, -43);
  ctx.lineTo(4.8, -36);
  ctx.lineTo(6.5, -8.5);
  ctx.closePath();
  ctx.fillStyle = active ? '#1a112b' : '#252033';
  ctx.fill();
  ctx.strokeStyle = active ? (isNearby || isTrialLive ? '#fff4b8' : '#ffd166') : '#615875';
  ctx.lineWidth = active && isNearby ? 2.1 : 1.7;
  ctx.stroke();

  if (active) {
    // Royal golden-crimson star-crest pennant fluttering from obelisk
    ctx.beginPath();
    ctx.moveTo(4.5, -35);
    ctx.quadraticCurveTo(15, -34 + wave * 0.4, 24, -29 + wave);
    ctx.lineTo(18.5, -24.5 + wave * 0.7);
    ctx.lineTo(23.5, -19 + wave * 0.9);
    ctx.quadraticCurveTo(14, -20 + wave * 0.4, 4.5, -21);
    ctx.closePath();
    ctx.fillStyle = isTrialLive ? '#ff6348' : '#ff9f43';
    ctx.fill();
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Crisp tiny star emblem on banner
    drawFourPointStar(ctx, 12.5, -27.5 + wave * 0.4, 3.8, 1.5);
    ctx.fillStyle = '#fff9db';
    ctx.fill();

    // Central golden rune strip along obelisk
    ctx.strokeStyle = '#ffd166';
    ctx.globalAlpha = 0.78 + pulse * 0.22;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(0, -13);
    ctx.lineTo(0, -33);
    ctx.stroke();
    ctx.globalAlpha = 1;

    // Radiant hovering 4-point golden star-crest crown at apex
    const crestY = -49 + Math.sin(time * 4.2 + poi.id) * 2.2;
    ctx.save();
    ctx.translate(0, crestY);
    ctx.beginPath();
    ctx.arc(0, 0, 9.5 + pulse * 2.2, 0, TWO_PI);
    ctx.strokeStyle = isTrialLive ? '#ff9f43' : '#ffd166';
    ctx.globalAlpha = 0.4 + pulse * 0.45;
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.globalAlpha = 1;

    drawFourPointStar(ctx, 0, 0, 8.2 + pulse * 1.1, 3.2);
    ctx.fillStyle = '#ffd166';
    ctx.fill();
    ctx.strokeStyle = '#140c24';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    drawFourPointStar(ctx, 0, 0, 4.2, 1.6);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.restore();
  } else {
    // Dimmed obelisk + crisp completed checkmark badge (or muted X if failed)
    const badgeY = -48;
    ctx.beginPath();
    ctx.arc(0, badgeY, 8.8, 0, TWO_PI);
    ctx.fillStyle = 'rgba(20, 12, 36, 0.88)';
    ctx.fill();
    ctx.strokeStyle = isCompleted ? '#38ef7d' : '#7f8fa6';
    ctx.lineWidth = 1.8;
    ctx.stroke();

    ctx.strokeStyle = isCompleted ? '#a8ffdf' : '#9aa4b8';
    ctx.lineWidth = 2.1;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    if (isCompleted) {
      ctx.moveTo(-4, badgeY + 0.5);
      ctx.lineTo(-1, badgeY + 3.5);
      ctx.lineTo(4.5, badgeY - 3);
    } else {
      ctx.moveTo(-3.2, badgeY - 3.2);
      ctx.lineTo(3.2, badgeY + 3.2);
      ctx.moveTo(3.2, badgeY - 3.2);
      ctx.lineTo(-3.2, badgeY + 3.2);
    }
    ctx.stroke();
  }

  ctx.restore();

  // Upright prompt pill while unused & not yet active
  if (active && !isTrialLive) {
    if (isNearby) {
      drawPoiPromptPill(
        ctx,
        sx + nx * 66,
        sy + ny * 66,
        isTouchUi ? '点击开启 · 悬赏试炼' : '[E] 开启悬赏试炼',
        '#ffd166',
        '#fff4c2',
        pulse
      );
    } else {
      drawPoiPromptPill(
        ctx,
        sx + nx * 60,
        sy + ny * 60,
        '悬赏试炼',
        'rgba(255, 209, 102, 0.55)',
        '#fff4c2',
        pulse * 0.4
      );
    }
  }
}

function renderBountyArenaBarriers(
  ctx: CanvasRenderingContext2D,
  level: LevelState,
  time: number
): void {
  if (!level.clusterEvents || level.clusterEvents.length === 0) return;
  for (const ev of level.clusterEvents) {
    if (ev.kind !== 'bounty' || ev.state !== 'active') continue;
    const cx = ev.arenaCenterX ?? ev.x;
    const cy = ev.arenaCenterY ?? ev.y;
    const r = ev.arenaRadius ?? 420;
    const pulse = 0.5 + 0.5 * Math.sin(time * 4.6);

    ctx.save();
    ctx.translate(cx, cy);

    // Subtle interior rim energy wash
    const rimGrad = ctx.createRadialGradient(0, 0, Math.max(20, r - 48), 0, 0, r + 14);
    rimGrad.addColorStop(0, 'rgba(255, 209, 102, 0)');
    rimGrad.addColorStop(0.72, `rgba(255, 159, 67, ${(0.14 + pulse * 0.08).toFixed(3)})`);
    rimGrad.addColorStop(0.94, `rgba(255, 209, 102, ${(0.32 + pulse * 0.14).toFixed(3)})`);
    rimGrad.addColorStop(1, 'rgba(255, 209, 102, 0)');
    ctx.fillStyle = rimGrad;
    ctx.beginPath();
    ctx.arc(0, 0, r + 14, 0, TWO_PI);
    ctx.fill();

    // Primary golden containment barrier wall
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, TWO_PI);
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 4.2 + pulse * 1.4;
    ctx.globalAlpha = 0.78 + pulse * 0.2;
    ctx.stroke();

    // Crisp bright inner hairline
    ctx.beginPath();
    ctx.arc(0, 0, r - 6, 0, TWO_PI);
    ctx.strokeStyle = '#fff5cc';
    ctx.lineWidth = 1.6;
    ctx.globalAlpha = 0.55 + pulse * 0.25;
    ctx.stroke();

    // Rotating dashed outer rune ring
    ctx.save();
    ctx.rotate(time * 0.28);
    ctx.beginPath();
    ctx.arc(0, 0, r + 8, 0, TWO_PI);
    ctx.setLineDash([18, 14]);
    ctx.strokeStyle = '#ff9f43';
    ctx.lineWidth = 2.4;
    ctx.globalAlpha = 0.65;
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    // Counter-rotating cardinal barrier pylons along the ring
    const nodeCount = 8;
    for (let i = 0; i < nodeCount; i++) {
      const a = (i / nodeCount) * TWO_PI - time * 0.16;
      const nx = Math.cos(a) * r;
      const ny = Math.sin(a) * r;
      drawFourPointStar(ctx, nx, ny, 7 + pulse * 2, 2.8);
      ctx.fillStyle = '#fff5cc';
      ctx.globalAlpha = 0.85;
      ctx.fill();
    }

    ctx.restore();
  }
}

export function renderStagePois(
  ctx: CanvasRenderingContext2D,
  level: LevelState,
  planetMap: Map<number, Planet>,
  isTouchUi = false
): void {
  renderBountyArenaBarriers(ctx, level, level.timeElapsed);
  if (!level.pois || level.pois.length === 0) return;
  const time = level.timeElapsed;
  const nearbyId = level.nearbyPoi?.id ?? -1;

  for (const poi of level.pois) {
    const host = planetMap.get(poi.planetId);
    if (host && !isPlanetSolid(host)) continue;

    // Anchor flush onto the host planet surface using exact surface sample
    const pt = host
      ? pointOnPlanetAtAngle(host, poi.angle, 0)
      : { x: poi.x, y: poi.y, nx: poi.nx, ny: poi.ny };
    const isNearby = poi.id === nearbyId;

    if (poi.kind === 'shop') {
      renderShopPoi(ctx, pt.x, pt.y, pt.nx, pt.ny, poi, isNearby, time, isTouchUi);
    } else if (poi.kind === 'sacrifice') {
      renderSacrificePoi(ctx, pt.x, pt.y, pt.nx, pt.ny, poi, isNearby, time, isTouchUi);
    } else if (poi.kind === 'elite') {
      renderElitePoi(ctx, pt.x, pt.y, pt.nx, pt.ny, poi, time);
    } else if (poi.kind === 'forge') {
      renderForgePoi(ctx, pt.x, pt.y, pt.nx, pt.ny, poi, isNearby, time, isTouchUi);
    } else if (poi.kind === 'vault') {
      renderVaultPoi(ctx, pt.x, pt.y, pt.nx, pt.ny, poi, isNearby, time, isTouchUi, level);
    } else if (poi.kind === 'bounty') {
      renderBountyPoi(ctx, pt.x, pt.y, pt.nx, pt.ny, poi, isNearby, time, isTouchUi, level);
    }
  }
}

function renderSpringPad(
  ctx: CanvasRenderingContext2D,
  spring: SpringPad,
  time: number
): void {
  const color = spring.color || '#38ef7d';
  const pulse = 0.5 + 0.5 * Math.sin(time * 5.2 + spring.id * 1.7);

  // Paired return spring spawn-in animation (spring.spawnAnim: 1.0 -> 0 over ~0.55s)
  const spawnAnim = clamp(spring.spawnAnim ?? 0, 0, 1);
  const isSpawning = spawnAnim > 0.001;
  const spawnT = 1 - spawnAnim; // 0 -> 1
  const spawnScale = isSpawning
    ? spawnT < 0.7
      ? (spawnT / 0.7) * 1.18
      : 1.18 - ((spawnT - 0.7) / 0.3) * 0.18
    : 1;

  // Normalize surface normal & launch direction with safe fallbacks
  const nLen = Math.hypot(spring.nx, spring.ny);
  const nx = nLen > 0.001 ? spring.nx / nLen : 0;
  const ny = nLen > 0.001 ? spring.ny / nLen : -1;

  const lLen = Math.hypot(spring.launchDirX, spring.launchDirY);
  const ldx = lLen > 0.001 ? spring.launchDirX / lLen : nx;
  const ldy = lLen > 0.001 ? spring.launchDirY / lLen : ny;

  // 0. Expanding golden-cyan warp ring around base while newly materializing
  if (isSpawning) {
    const ringAlpha = clamp(1 - spawnT, 0, 1);
    const outerR = 8 + spawnT * 34;
    const innerR = 5 + spawnT * 24;

    ctx.save();
    ctx.translate(spring.x, spring.y);
    ctx.rotate(normalAngle(nx, ny));

    // Soft golden-cyan radial flash at the planet surface
    const flashGrad = ctx.createRadialGradient(0, -4, 1, 0, -4, outerR);
    flashGrad.addColorStop(0, `rgba(255, 245, 196, ${0.72 * ringAlpha})`);
    flashGrad.addColorStop(0.55, `rgba(92, 242, 255, ${0.38 * ringAlpha})`);
    flashGrad.addColorStop(1, 'rgba(92, 242, 255, 0)');
    ctx.fillStyle = flashGrad;
    ctx.beginPath();
    ctx.arc(0, -4, outerR, 0, TWO_PI);
    ctx.fill();

    // Expanding golden outer warp ring
    ctx.beginPath();
    ctx.arc(0, -4, outerR, 0, TWO_PI);
    ctx.strokeStyle = '#ffd166';
    ctx.globalAlpha = 0.92 * ringAlpha;
    ctx.lineWidth = Math.max(1.2, 3.4 * (1 - spawnT * 0.55));
    ctx.stroke();

    // Expanding cyan inner warp ring
    ctx.beginPath();
    ctx.arc(0, -4, innerR, 0, TWO_PI);
    ctx.strokeStyle = '#5cf2ff';
    ctx.globalAlpha = 0.85 * ringAlpha;
    ctx.lineWidth = Math.max(1.0, 2.2 * (1 - spawnT * 0.45));
    ctx.stroke();

    ctx.restore();
  }

  // 1. Dashed Arc / Sightline Preview (marching ants + 3 moving chevrons)
  const startX = spring.x + ldx * 18;
  const startY = spring.y + ldy * 18;
  const hasTarget = Number.isFinite(spring.targetX) && Number.isFinite(spring.targetY);
  const rawDx = hasTarget ? spring.targetX - startX : ldx * 220;
  const rawDy = hasTarget ? spring.targetY - startY : ldy * 220;
  const dist = Math.hypot(rawDx, rawDy);
  const sightlineAlpha = isSpawning ? clamp(spawnT * 1.25, 0, 1) : 1;

  if (dist > 20 && sightlineAlpha > 0.02) {
    const endX = hasTarget ? spring.targetX : startX + ldx * 220;
    const endY = hasTarget ? spring.targetY : startY + ldy * 220;
    const ctrlReach = clamp(dist * 0.52, 48, 240);
    const ctrlX = startX + ldx * ctrlReach;
    const ctrlY = startY + ldy * ctrlReach;

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Subtle wide ambient neon glow under dashed sightline
    ctx.beginPath();
    ctx.moveTo(startX, startY);
    ctx.quadraticCurveTo(ctrlX, ctrlY, endX, endY);
    ctx.strokeStyle = color;
    ctx.globalAlpha = (0.11 + pulse * 0.04) * sightlineAlpha;
    ctx.lineWidth = 6.2;
    ctx.stroke();

    // Animated marching-ants dashed trajectory curve
    ctx.beginPath();
    ctx.moveTo(startX, startY);
    ctx.quadraticCurveTo(ctrlX, ctrlY, endX, endY);
    ctx.strokeStyle = color;
    ctx.globalAlpha = (0.42 + pulse * 0.16) * sightlineAlpha;
    ctx.lineWidth = 2.0;
    ctx.setLineDash([8, 9]);
    ctx.lineDashOffset = -time * 38;
    ctx.stroke();
    ctx.setLineDash([]);

    // 3 faint moving chevron arrows gliding along the Bézier trajectory
    const chevCount = 3;
    for (let i = 0; i < chevCount; i++) {
      const t = (time * 0.52 + i / chevCount + spring.id * 0.13) % 1;
      const inv = 1 - t;
      const px = inv * inv * startX + 2 * inv * t * ctrlX + t * t * endX;
      const py = inv * inv * startY + 2 * inv * t * ctrlY + t * t * endY;
      // Exact derivative of quadratic Bézier for tangent alignment
      const tx = 2 * inv * (ctrlX - startX) + 2 * t * (endX - ctrlX);
      const ty = 2 * inv * (ctrlY - startY) + 2 * t * (endY - ctrlY);
      const ang = Math.atan2(ty, tx);
      const fade = Math.sin(t * Math.PI) * sightlineAlpha;

      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(ang);

      ctx.strokeStyle = color;
      ctx.globalAlpha = fade * 0.48;
      ctx.lineWidth = 3.8;
      ctx.beginPath();
      ctx.moveTo(-4.5, -5.2);
      ctx.lineTo(3.8, 0);
      ctx.lineTo(-4.5, 5.2);
      ctx.stroke();

      ctx.strokeStyle = '#ffffff';
      ctx.globalAlpha = fade * 0.85;
      ctx.lineWidth = 1.7;
      ctx.beginPath();
      ctx.moveTo(-4.5, -5.2);
      ctx.lineTo(3.8, 0);
      ctx.lineTo(-4.5, 5.2);
      ctx.stroke();
      ctx.restore();
    }

    // Subtle destination landing ring at target end
    if (hasTarget) {
      ctx.beginPath();
      ctx.arc(endX, endY, 7 + pulse * 2.5, 0, TWO_PI);
      ctx.strokeStyle = color;
      ctx.globalAlpha = (0.24 + pulse * 0.14) * sightlineAlpha;
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 4]);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.restore();
  }

  // 2. Mechanical Cosmic Spring Pad anchored to planet surface
  const ca = clamp(spring.compressAnim ?? 0, 0, 1);
  // Dynamic spring coil extension: bounces tall when triggered, gently breathes when idle
  const idleBreath = Math.sin(time * 4.4 + spring.id * 1.9) * 1.6;
  const triggerBounce = ca > 0.001 ? Math.sin(ca * Math.PI * 2.5) * ca * 15 + ca * 9 : 0;
  const springHeight = clamp(15 + idleBreath + triggerBounce, 8.5, 34);
  const padStretchX = ca > 0.001 ? 1 + Math.sin(ca * Math.PI * 2) * ca * 0.14 : 1;

  // 2a. Metallic base plate flush with planet surface along (nx, ny)
  ctx.save();
  ctx.translate(spring.x, spring.y);
  ctx.rotate(normalAngle(nx, ny));
  if (isSpawning) {
    ctx.scale(spawnScale, spawnScale);
  }

  // Subtle ambient neon underglow on surface
  const baseGlow = ctx.createRadialGradient(0, -4, 3, 0, -4, 24 + ca * 10);
  baseGlow.addColorStop(0, `${color}55`);
  baseGlow.addColorStop(1, `${color}00`);
  ctx.fillStyle = baseGlow;
  ctx.beginPath();
  ctx.arc(0, -4, 24 + ca * 10, 0, TWO_PI);
  ctx.fill();

  // Metallic beveled base plate
  ctx.beginPath();
  ctx.moveTo(-17, 2.5);
  ctx.lineTo(-14.5, -4.5);
  ctx.lineTo(14.5, -4.5);
  ctx.lineTo(17, 2.5);
  ctx.closePath();
  ctx.fillStyle = '#1b1630';
  ctx.fill();
  ctx.strokeStyle = '#7f8fa6';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Base plate neon accent strip + twin metallic rivets
  ctx.fillStyle = color;
  ctx.globalAlpha = 0.72 + ca * 0.28;
  ctx.fillRect(-9.5, -2.2, 19, 2.2);
  ctx.globalAlpha = 1;

  ctx.fillStyle = '#dfe6e9';
  ctx.beginPath();
  ctx.arc(-12.5, -1, 1.4, 0, TWO_PI);
  ctx.arc(12.5, -1, 1.4, 0, TWO_PI);
  ctx.fill();
  ctx.restore();

  // 2b. Directional zig-zag neon coil spring + curved launch bumper along (ldx, ldy)
  ctx.save();
  ctx.translate(spring.x + nx * 3.5 * spawnScale, spring.y + ny * 3.5 * spawnScale);
  ctx.rotate(normalAngle(ldx, ldy));
  if (isSpawning) {
    ctx.scale(spawnScale, spawnScale);
  }

  // Zig-zag neon coil spring connecting base pivot (0, 0) to bumper bottom (0, -springHeight)
  const coils = 4;
  const coilHalfW = 8.2;
  const traceCoil = (): void => {
    ctx.beginPath();
    ctx.moveTo(0, 0);
    for (let i = 0; i < coils; i++) {
      const yMid = -((i + 0.5) / coils) * springHeight;
      const yNext = -((i + 1) / coils) * springHeight;
      const side = i % 2 === 0 ? 1 : -1;
      ctx.lineTo(side * coilHalfW, yMid);
      if (i === coils - 1) {
        ctx.lineTo(0, yNext);
      }
    }
  };

  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Dark ink backing for strong figure-ground contrast
  traceCoil();
  ctx.strokeStyle = '#110a1f';
  ctx.lineWidth = 5.4;
  ctx.stroke();

  // Neon spring coil body
  traceCoil();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.6;
  ctx.stroke();

  // Crisp bright inner core highlight on coil
  traceCoil();
  ctx.strokeStyle = '#ffffff';
  ctx.globalAlpha = 0.55 + ca * 0.35;
  ctx.lineWidth = 1.05;
  ctx.stroke();
  ctx.globalAlpha = 1;

  // Glowing curved launch bumper plate on top
  ctx.save();
  ctx.translate(0, -springHeight);
  ctx.scale(padStretchX, 1);

  // Soft bumper bloom
  const capGlow = ctx.createRadialGradient(0, -3, 2, 0, -3, 21 + ca * 8);
  capGlow.addColorStop(0, `${color}70`);
  capGlow.addColorStop(1, `${color}00`);
  ctx.fillStyle = capGlow;
  ctx.beginPath();
  ctx.arc(0, -3, 21 + ca * 8, 0, TWO_PI);
  ctx.fill();

  // Curved launch bumper pad silhouette
  ctx.beginPath();
  ctx.moveTo(-16.5, 1.5);
  ctx.quadraticCurveTo(0, -10.5, 16.5, 1.5);
  ctx.lineTo(14.5, 5);
  ctx.quadraticCurveTo(0, -3.2, -14.5, 5);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.strokeStyle = '#110a1f';
  ctx.lineWidth = 2.0;
  ctx.stroke();

  // Bright top specular rim on bumper
  ctx.beginPath();
  ctx.moveTo(-13.5, 0);
  ctx.quadraticCurveTo(0, -8.2, 13.5, 0);
  ctx.strokeStyle = '#ffffff';
  ctx.globalAlpha = 0.85;
  ctx.lineWidth = 1.9;
  ctx.stroke();
  ctx.globalAlpha = 1;

  // Bright directional chevron icon above/on bumper pointing along launch direction (-Y)
  const chevFloat = -9.5 - pulse * 2.2 - ca * 4.5;
  ctx.strokeStyle = '#110a1f';
  ctx.lineWidth = 4.0;
  ctx.beginPath();
  ctx.moveTo(-5.5, chevFloat + 4.5);
  ctx.lineTo(0, chevFloat - 1.5);
  ctx.lineTo(5.5, chevFloat + 4.5);
  ctx.stroke();

  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2.1;
  ctx.beginPath();
  ctx.moveTo(-5.5, chevFloat + 4.5);
  ctx.lineTo(0, chevFloat - 1.5);
  ctx.lineTo(5.5, chevFloat + 4.5);
  ctx.stroke();

  ctx.restore();

  ctx.restore();
}

export function renderSpringPads(
  ctx: CanvasRenderingContext2D,
  level: LevelState,
  planetMap?: Map<number, Planet>
): void {
  if (!level.springs || level.springs.length === 0) return;
  const time = level.timeElapsed;

  for (const spring of level.springs) {
    if (planetMap) {
      const host = planetMap.get(spring.planetId);
      if (host && !isPlanetSolid(host)) continue;
    }
    renderSpringPad(ctx, spring, time);
  }
}

const beaconFocusState = new WeakMap<TutorialBeacon, { focus: number; lastTime: number }>();

export function renderTutorialBeacons(
  ctx: CanvasRenderingContext2D,
  level: LevelState,
  planetMap: Map<number, Planet>,
  isTouchUi = false,
  player?: PlayerState
): void {
  const beacons = level.tutorialBeacons;
  if (!beacons || beacons.length === 0) return;

  const time = level.timeElapsed;
  const viewport = backdropViewportCache.get(ctx);
  const isCompactMobile =
    isTouchUi || (viewport !== undefined && viewport.height > 0 && viewport.height < 520);

  // Update per-beacon smooth focus state (~0.18s transition) and sort so focused beacon draws LAST on top!
  const drawQueue: Array<{ beacon: TutorialBeacon; host: Planet; eased: number }> = [];
  for (const beacon of beacons) {
    const host = planetMap.get(beacon.planetId);
    if (!host || !isPlanetSolid(host)) continue;

    const isFocused =
      player !== undefined &&
      ((player.grounded && player.planetId === beacon.planetId) ||
        player.planetId === beacon.planetId ||
        player.gravityPlanetId === beacon.planetId);

    const prev = beaconFocusState.get(beacon);
    const dt =
      prev !== undefined && time >= prev.lastTime
        ? clamp(time - prev.lastTime, 0, 0.05)
        : 1 / 60;
    const targetFocus = isFocused ? 1 : 0;
    let focus = prev !== undefined ? prev.focus : targetFocus;
    const step = dt / 0.18;
    if (focus < targetFocus) {
      focus = Math.min(targetFocus, focus + step);
    } else if (focus > targetFocus) {
      focus = Math.max(targetFocus, focus - step);
    }
    beaconFocusState.set(beacon, { focus, lastTime: time });
    const eased = focus * focus * (3 - 2 * focus);
    drawQueue.push({ beacon, host, eased });
  }

  // Draw unfocused beacons first and the active/focused beacon LAST so it sits cleanly on top of everything
  drawQueue.sort((a, b) => a.eased - b.eased);

  const titleFont = '900 13.5px "PingFang SC", "Microsoft YaHei", "Inter", system-ui, sans-serif';
  const subFont = '700 11.5px "PingFang SC", "Microsoft YaHei", "Inter", system-ui, sans-serif';

  for (const { beacon, host, eased } of drawQueue) {
    const scale = 1 + 0.42 * eased;

    // Follow live host position smoothly (including moving track & orbiting planets) while
    // keeping signpost anchored stably upright at world-space beacon.angle even on rotating planets.
    const effectiveAltitude = beacon.altitude + (isCompactMobile ? 6 : 0) + 12 * eased;
    const anchor = pointOnPlanetAtAngle(host, beacon.angle - host.rotation, effectiveAltitude);
    const bob = Math.sin(time * 2.5 + beacon.id * 1.4) * (isCompactMobile ? 1.8 : 2.4);
    const pulse = 0.5 + 0.5 * Math.sin(time * 3.8 + beacon.id * 1.1);
    const px = anchor.x;
    const py = anchor.y + bob;
    const accent = beacon.color || '#74f2ff';
    // On touch devices, render concise experiential copy with zero keyboard/keycap symbols
    const subText = isTouchUi ? beacon.touchText : beacon.desktopText;

    ctx.save();
    ctx.translate(px, py);
    ctx.scale(scale, scale);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    ctx.font = titleFont;
    const titleW = ctx.measureText(beacon.title).width;
    ctx.font = subFont;
    const subLines = subText ? subText.split('\n') : [];
    let subW = 0;
    for (const ln of subLines) {
      subW = Math.max(subW, ctx.measureText(ln).width);
    }

    const lineGap = 15.5;
    const pillW = Math.max(titleW + 30, subW + 28, 126);
    const pillH = subLines.length > 0 ? 28 + subLines.length * lineGap : 30;
    const left = -pillW * 0.5;
    const top = -pillH * 0.5;
    const radius = 12;

    // Subtle short stem tick + glowing anchor dot pointing toward host planet surface
    const stemLen = 9.5;
    const stemDirX = -anchor.nx;
    const stemDirY = -anchor.ny;
    const stemStartX = stemDirX * (pillH * 0.5 + 1);
    const stemStartY = stemDirY * (pillH * 0.5 + 1);
    const stemEndX = stemDirX * (pillH * 0.5 + stemLen);
    const stemEndY = stemDirY * (pillH * 0.5 + stemLen);

    ctx.beginPath();
    ctx.moveTo(stemStartX, stemStartY);
    ctx.lineTo(stemEndX, stemEndY);
    ctx.strokeStyle = accent;
    ctx.globalAlpha = 0.48 + pulse * 0.2 + eased * 0.22;
    ctx.lineWidth = 1.6 + eased * 0.35;
    ctx.lineCap = 'round';
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(stemEndX, stemEndY, 2.6 + eased * 0.4, 0, TWO_PI);
    ctx.fillStyle = accent;
    ctx.globalAlpha = 0.8 + pulse * 0.2;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(stemEndX, stemEndY, 1.15, 0, TWO_PI);
    ctx.fillStyle = '#ffffff';
    ctx.globalAlpha = 0.92;
    ctx.fill();

    // Soft outer accent glow behind glass pill (brighter when focused!)
    ctx.save();
    ctx.shadowColor = accent;
    ctx.shadowBlur = 11 + eased * 8 + pulse * (3.5 + eased * 2);
    ctx.globalAlpha = 0.24 + eased * 0.2;
    traceRoundedRect(ctx, left, top, pillW, pillH, radius);
    ctx.fillStyle = accent;
    ctx.fill();
    ctx.restore();

    // Translucent cosmic glass body (richer dark glass rgba(16, 10, 32, 0.90) when focused)
    ctx.globalAlpha = 1;
    traceRoundedRect(ctx, left, top, pillW, pillH, radius);
    const bgR = Math.round(20 - 4 * eased);
    const bgG = Math.round(12 - 2 * eased);
    const bgB = Math.round(36 - 4 * eased);
    const bgA = (0.8 + 0.1 * eased).toFixed(3);
    ctx.fillStyle = `rgba(${bgR}, ${bgG}, ${bgB}, ${bgA})`;
    ctx.fill();

    // Subtle warm top glass sheen highlight
    ctx.save();
    traceRoundedRect(ctx, left + 1, top + 1, pillW - 2, pillH * 0.48, radius - 1);
    ctx.fillStyle = `rgba(255, 250, 240, ${(0.06 + 0.04 * eased).toFixed(3)})`;
    ctx.fill();
    ctx.restore();

    // Crisp dark ink outer contour (#140c24)
    traceRoundedRect(ctx, left, top, pillW, pillH, radius);
    ctx.strokeStyle = '#140c24';
    ctx.lineWidth = 2.8 + eased * 0.4;
    ctx.stroke();

    // Glowing accent rim (brighter & slightly thicker when focused)
    traceRoundedRect(ctx, left + 0.6, top + 0.6, pillW - 1.2, pillH - 1.2, radius - 0.5);
    ctx.strokeStyle = accent;
    ctx.globalAlpha = Math.min(1, 0.78 + pulse * 0.14 + eased * 0.18);
    ctx.lineWidth = 1.35 + eased * 0.55;
    ctx.stroke();
    ctx.globalAlpha = 1;

    // Line 1: Bold signpost title (13.5px base -> ~19.2px focused)
    ctx.font = titleFont;
    ctx.fillStyle = accent;
    const titleY = subLines.length > 0 ? top + 14.5 : 0.5;
    ctx.fillText(beacon.title, 0, titleY);

    // Line 2+: Crisp input-aware subtitle lines (never shows keyboard keys on touch UI)
    if (subLines.length > 0) {
      ctx.font = subFont;
      ctx.fillStyle = eased > 0.5 ? 'rgba(255, 252, 255, 0.97)' : 'rgba(246, 242, 255, 0.92)';
      const firstSubY = top + 31.5;
      for (let i = 0; i < subLines.length; i++) {
        ctx.fillText(subLines[i], 0, firstSubY + i * lineGap);
      }
    }

    ctx.restore();
  }
}

export function renderCheckpoints(
  ctx: CanvasRenderingContext2D,
  level: LevelState,
  planetMap: Map<number, Planet>,
  player?: PlayerState
): void {
  const checkpoints = level.checkpoints;
  if (!checkpoints || checkpoints.length === 0) return;

  const time = level.timeElapsed;
  for (const cp of checkpoints) {
    const host = planetMap.get(cp.planetId);
    if (!host || !isPlanetSolid(host)) continue;

    const surf = pointOnPlanetAtAngle(host, cp.angle, 0);
    const outAngle = Math.atan2(surf.ny, surf.nx);
    const pulse = 0.5 + 0.5 * Math.sin(time * (cp.activated ? 4.2 : 2.1) + cp.id * 1.3);
    const bob = Math.sin(time * 3.1 + cp.id) * (cp.activated ? 2.4 : 1.1);

    ctx.save();
    ctx.translate(surf.x, surf.y);
    ctx.rotate(outAngle + Math.PI / 2);

    // Activation expanding shockwave ring
    if (cp.activateAnim > 0.01) {
      const p = 1 - cp.activateAnim;
      ctx.save();
      ctx.beginPath();
      ctx.arc(0, -18, 12 + p * 44, 0, TWO_PI);
      ctx.strokeStyle = '#5cf2ff';
      ctx.globalAlpha = cp.activateAnim * 0.85;
      ctx.lineWidth = 2.6 * cp.activateAnim + 0.8;
      ctx.stroke();
      ctx.restore();
    }

    // Soft ambient beacon aura when activated
    if (cp.activated) {
      ctx.save();
      const grad = ctx.createRadialGradient(0, -18 + bob, 2, 0, -18 + bob, 28 + pulse * 6);
      grad.addColorStop(0, 'rgba(92, 242, 255, 0.36)');
      grad.addColorStop(0.55, 'rgba(255, 209, 102, 0.14)');
      grad.addColorStop(1, 'rgba(92, 242, 255, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, -18 + bob, 28 + pulse * 6, 0, TWO_PI);
      ctx.fill();
      ctx.restore();
    }

    // Grounded hexagonal pedestal flush with planet rim
    ctx.beginPath();
    ctx.moveTo(-11, 2);
    ctx.lineTo(-8, -6);
    ctx.lineTo(8, -6);
    ctx.lineTo(11, 2);
    ctx.closePath();
    ctx.fillStyle = '#18112d';
    ctx.fill();
    ctx.strokeStyle = cp.activated ? '#5cf2ff' : 'rgba(145, 165, 200, 0.65)';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Pedestal trim light strip
    ctx.beginPath();
    ctx.moveTo(-5.5, -2.5);
    ctx.lineTo(5.5, -2.5);
    ctx.strokeStyle = cp.activated ? '#ffd166' : 'rgba(130, 150, 185, 0.5)';
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.stroke();

    // Subtle holographic emitter beam from pedestal to crystal
    if (cp.activated) {
      ctx.beginPath();
      ctx.moveTo(-4, -6);
      ctx.lineTo(-7, -19 + bob);
      ctx.lineTo(7, -19 + bob);
      ctx.lineTo(4, -6);
      ctx.closePath();
      ctx.fillStyle = `rgba(92, 242, 255, ${(0.12 + pulse * 0.1).toFixed(3)})`;
      ctx.fill();
    }

    // Floating holographic orbit ring around crystal when activated
    const cy = -19 + bob;
    if (cp.activated) {
      ctx.save();
      ctx.translate(0, cy);
      ctx.scale(1, 0.42);
      ctx.rotate(time * 2.2);
      ctx.beginPath();
      ctx.arc(0, 0, 13.5, 0, TWO_PI);
      ctx.strokeStyle = 'rgba(255, 209, 102, 0.72)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([7, 5]);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    // Levitating Diamond Crystal Core
    ctx.save();
    ctx.translate(0, cy);
    ctx.beginPath();
    ctx.moveTo(0, -10.5);
    ctx.lineTo(7.2, 0);
    ctx.lineTo(0, 9.5);
    ctx.lineTo(-7.2, 0);
    ctx.closePath();
    ctx.fillStyle = cp.activated ? '#5cf2ff' : '#4a5772';
    ctx.fill();
    ctx.strokeStyle = '#140c24';
    ctx.lineWidth = 2.0;
    ctx.stroke();
    ctx.strokeStyle = cp.activated ? '#ffffff' : 'rgba(170, 192, 224, 0.75)';
    ctx.lineWidth = 1.1;
    ctx.stroke();

    // Inner bright facet
    ctx.beginPath();
    ctx.moveTo(0, -5.5);
    ctx.lineTo(3.4, 0);
    ctx.lineTo(0, 4.8);
    ctx.lineTo(-3.4, 0);
    ctx.closePath();
    ctx.fillStyle = cp.activated ? '#ffd166' : 'rgba(180, 200, 232, 0.42)';
    ctx.fill();
    ctx.restore();

    ctx.restore();

    // Subtle upright floating status tag when player is on this checkpoint planet
    const playerHere =
      player !== undefined &&
      (player.planetId === cp.planetId ||
        Math.hypot(player.x - cp.x, player.y - cp.y) < 160);
    if (playerHere) {
      const tagPt = pointOnPlanetAtAngle(host, cp.angle, 42);
      ctx.save();
      ctx.translate(tagPt.x, tagPt.y);
      const tagText = cp.activated ? `◈ ${cp.label} · 可传送` : `◈ ${cp.label}`;
      ctx.font = '800 10.5px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif';
      const tw = ctx.measureText(tagText).width + 16;
      const th = 20;
      traceRoundedRect(ctx, -tw * 0.5, -th * 0.5, tw, th, 8);
      ctx.fillStyle = 'rgba(14, 9, 28, 0.84)';
      ctx.fill();
      ctx.strokeStyle = cp.activated ? '#5cf2ff' : 'rgba(155, 175, 210, 0.5)';
      ctx.lineWidth = 1.25;
      ctx.stroke();
      ctx.fillStyle = cp.activated ? '#d6fcff' : '#cbd5e1';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(tagText, 0, 0.5);
      ctx.restore();
    }
  }
}

export function renderSpikes(
  ctx: CanvasRenderingContext2D,
  level: LevelState,
  planetMap: Map<number, Planet>,
  palette: BiomePalette,
  isTouchUi = false,
  player?: PlayerState
): void {
  touchUiByCtx.set(ctx, isTouchUi);

  for (const s of level.spikes) {
    if (s.dead) continue;
    const host = planetMap.get(s.planetId);
    if (!host || !isPlanetSolid(host)) continue;
    renderSpikeCluster(ctx, host, s, palette);
  }

  // Explosive Plasma Barrels hugging planet surfaces
  renderBarrels(ctx, level, planetMap);

  // Directional SpringPad Launchers + Trajectory Preview
  renderSpringPads(ctx, level, planetMap);

  // Key Checkpoint Beacons (星标传送锚点)
  renderCheckpoints(ctx, level, planetMap, player);

  // In-Map Stage POIs mounted onto their host planet surfaces
  renderStagePois(ctx, level, planetMap, isTouchUi);

  // Gentle World-Space Tutorial Signposts (only active in tutorial levels)
  renderTutorialBeacons(ctx, level, planetMap, isTouchUi, player);
}

// ============================================================================
// 5. PICKUPS (Diamond, MP Orb, Heart)
// ============================================================================

function renderPickup(
  ctx: CanvasRenderingContext2D,
  pk: Pickup,
  palette: BiomePalette,
  time: number
): void {
  ctx.save();
  ctx.translate(pk.x, pk.y);

  if (pk.kind === 'diamond') {
    const cosSpin = Math.cos(time * 3.6 + pk.bobPhase);
    const scaleX = 0.52 + 0.48 * Math.abs(cosSpin);
    const coinR = 9.4;

    // Warm golden ambient glow
    ctx.beginPath();
    ctx.arc(0, 0, 13.8, 0, TWO_PI);
    ctx.fillStyle = '#ffd166';
    ctx.globalAlpha = 0.24;
    ctx.fill();
    ctx.globalAlpha = 1;

    ctx.save();
    ctx.scale(scaleX, 1);

    // Subtle 3D metallic rim extrusion on the turning edge
    const edgeShift = (cosSpin >= 0 ? 1 : -1) * (1 - scaleX) * 3.4;
    if (Math.abs(edgeShift) > 0.2) {
      ctx.beginPath();
      ctx.arc(edgeShift, 0, coinR, 0, TWO_PI);
      ctx.fillStyle = '#92400e';
      ctx.fill();
      ctx.strokeStyle = '#4a2500';
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }

    // Main metallic gold disc with warm radial gradient
    const coinGrad = ctx.createRadialGradient(-2.8, -3.2, 1.2, 0, 0, coinR);
    coinGrad.addColorStop(0, '#fff4b8');
    coinGrad.addColorStop(0.38, '#ffd166');
    coinGrad.addColorStop(0.76, '#f59e0b');
    coinGrad.addColorStop(1, '#b45309');

    ctx.beginPath();
    ctx.arc(0, 0, coinR, 0, TWO_PI);
    ctx.fillStyle = coinGrad;
    ctx.fill();
    ctx.strokeStyle = '#4a2500';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Embossed inner coin ring
    ctx.beginPath();
    ctx.arc(0, 0, coinR * 0.72, 0, TWO_PI);
    ctx.strokeStyle = 'rgba(146, 64, 14, 0.75)';
    ctx.lineWidth = 1.25;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, coinR * 0.66, -Math.PI * 0.85, -Math.PI * 0.15);
    ctx.strokeStyle = 'rgba(255, 248, 214, 0.72)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Crisp embossed center coin bar + subtle star glint
    traceRoundedRect(ctx, -1.6, -4.3, 3.2, 8.6, 1.4);
    ctx.fillStyle = '#92400e';
    ctx.fill();
    traceRoundedRect(ctx, -1.9, -4.6, 3.2, 8.6, 1.4);
    ctx.fillStyle = '#fff4b8';
    ctx.fill();
    ctx.strokeStyle = '#b45309';
    ctx.lineWidth = 0.8;
    ctx.stroke();

    // Bright white top-left specular glint
    ctx.fillStyle = '#ffffff';
    ctx.globalAlpha = 0.92;
    ctx.beginPath();
    ctx.ellipse(-3.6, -3.8, 2.2, 1.2, -0.65, 0, TWO_PI);
    ctx.fill();

    // Periodic sparkle star glint across coin face
    const glint = Math.max(0, Math.sin(time * 5.2 + pk.bobPhase * 1.7));
    if (glint > 0.72) {
      const gSize = ((glint - 0.72) / 0.28) * 3.8;
      ctx.globalAlpha = 0.95;
      drawFourPointStar(ctx, 3.4, -3.6, gSize, gSize * 0.32);
      ctx.fill();
    }

    ctx.restore();
  } else if (pk.kind === 'mp_orb') {
    const pulse = 1 + 0.14 * Math.sin(time * 6 + pk.bobPhase);
    // Cyan-blue mana aura
    ctx.beginPath();
    ctx.arc(0, 0, 12 * pulse, 0, TWO_PI);
    ctx.fillStyle = palette.mpOrbColor;
    ctx.globalAlpha = 0.28;
    ctx.fill();
    ctx.globalAlpha = 1;

    // Orbiting mini mana ring
    ctx.save();
    ctx.rotate(time * 3.4 + pk.bobPhase);
    ctx.beginPath();
    ctx.ellipse(0, 0, 10.5, 5.2, 0.4, 0, TWO_PI);
    ctx.strokeStyle = '#a8f9ff';
    ctx.globalAlpha = 0.65;
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.restore();

    // Glowing orb body
    ctx.beginPath();
    ctx.arc(0, 0, 6.8 * pulse, 0, TWO_PI);
    ctx.fillStyle = palette.mpOrbColor;
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Crisp star glint inside
    ctx.fillStyle = '#ffffff';
    drawFourPointStar(ctx, 0, 0, 4.2, 1.4);
    ctx.fill();
  } else if (pk.kind === 'heart') {
    const pulse = 1 + 0.13 * Math.sin(time * 5.8 + pk.bobPhase);
    ctx.scale(pulse, pulse);

    ctx.beginPath();
    ctx.arc(0, 0, 13, 0, TWO_PI);
    ctx.fillStyle = 'rgba(255, 77, 109, 0.24)';
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(0, 8.5);
    ctx.bezierCurveTo(-11, 1.5, -11, -8.5, -4.5, -8.5);
    ctx.bezierCurveTo(-1.2, -8.5, 0, -5.8, 0, -4.4);
    ctx.bezierCurveTo(0, -5.8, 1.2, -8.5, 4.5, -8.5);
    ctx.bezierCurveTo(11, -8.5, 11, 1.5, 0, 8.5);
    ctx.closePath();
    ctx.fillStyle = '#ff4d6d';
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Glossy highlight dot
    ctx.beginPath();
    ctx.arc(-4.2, -4.2, 2.0, 0, TWO_PI);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.fill();
  }

  ctx.restore();
}

function renderWormholePortal(
  ctx: CanvasRenderingContext2D,
  portal: WormholePortal,
  time: number,
  isNearby = false,
  isTouchUi = false
): void {
  const r = Math.max(16, portal.radius);
  const pulse = 0.5 + 0.5 * Math.sin(time * 4.8 + portal.pairId * 1.9);

  ctx.save();
  ctx.translate(portal.x, portal.y);

  // Crisp pulsing highlight ring when player is within manual-confirm range
  if (isNearby) {
    const readyPulse = 0.5 + 0.5 * Math.sin(time * 7.2 + portal.pairId);
    const ringR = r + 10 + readyPulse * 3.8;

    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, ringR + 3, 0, TWO_PI);
    ctx.strokeStyle = portal.color;
    ctx.globalAlpha = 0.24 + readyPulse * 0.18;
    ctx.lineWidth = 6.5;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, ringR, 0, TWO_PI);
    ctx.strokeStyle = '#ffffff';
    ctx.globalAlpha = 0.72 + readyPulse * 0.28;
    ctx.lineWidth = 2.2;
    ctx.stroke();
    ctx.restore();
  }

  // Soft outer cosmic aura glow
  const outerGlow = ctx.createRadialGradient(0, 0, r * 0.45, 0, 0, r * (isNearby ? 1.85 : 1.65));
  outerGlow.addColorStop(0, `${portal.color}55`);
  outerGlow.addColorStop(0.65, `${portal.color}1e`);
  outerGlow.addColorStop(1, `${portal.color}00`);
  ctx.fillStyle = outerGlow;
  ctx.beginPath();
  ctx.arc(0, 0, r * (isNearby ? 1.85 : 1.65), 0, TWO_PI);
  ctx.fill();

  // Rotating outer dashed halo
  ctx.save();
  ctx.rotate(time * (isNearby ? 3.2 : 2.1) + portal.pairId);
  ctx.beginPath();
  ctx.arc(0, 0, r + 5.5 + pulse * 1.8, 0, TWO_PI);
  ctx.strokeStyle = isNearby ? '#ffffff' : portal.color;
  ctx.globalAlpha = isNearby ? 0.95 : 0.85;
  ctx.lineWidth = isNearby ? 2.8 : 2.4;
  ctx.setLineDash([8, 6]);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  // Dark cosmic vortex center
  const coreGrad = ctx.createRadialGradient(0, 0, 2, 0, 0, r);
  coreGrad.addColorStop(0, '#05020d');
  coreGrad.addColorStop(0.68, '#130829');
  coreGrad.addColorStop(1, `${portal.color}88`);
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, TWO_PI);
  ctx.fillStyle = coreGrad;
  ctx.fill();

  // Inward glowing spiral arms inside vortex
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, r - 1.5, 0, TWO_PI);
  ctx.clip();

  ctx.rotate(-time * 3.2 - portal.pairId);
  ctx.lineCap = 'round';
  for (let arm = 0; arm < 3; arm++) {
    const baseA = (arm * TWO_PI) / 3;
    ctx.beginPath();
    for (let step = 0; step <= 16; step++) {
      const t = step / 16;
      const sr = r * (0.2 + t * 0.78);
      const sa = baseA + t * 2.45;
      const px = Math.cos(sa) * sr;
      const py = Math.sin(sa) * sr;
      if (step === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.strokeStyle = arm === 0 ? '#ffffff' : portal.color;
    ctx.globalAlpha = arm === 0 ? 0.55 : 0.75;
    ctx.lineWidth = arm === 0 ? 1.5 : 2.1;
    ctx.stroke();
  }

  // Two contracting inward glowing rings
  for (let i = 0; i < 2; i++) {
    const frac = 1 - ((time * 0.85 + i * 0.5 + portal.pairId * 0.2) % 1);
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(3, r * 0.9 * frac), 0, TWO_PI);
    ctx.strokeStyle = i === 0 ? portal.color : '#ffffff';
    ctx.globalAlpha = (1 - frac) * 0.65;
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }
  ctx.restore();

  // Bold geometric vortex ring rim
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, TWO_PI);
  ctx.strokeStyle = portal.color;
  ctx.lineWidth = isNearby ? 3.6 : 3.2;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(0, 0, r - 2.2, 0, TWO_PI);
  ctx.strokeStyle = isNearby ? 'rgba(255, 255, 255, 0.85)' : 'rgba(255, 255, 255, 0.55)';
  ctx.lineWidth = 1.1;
  ctx.stroke();

  // Crisp tiny pair symbol '◈' at center (geometric diamond-in-diamond)
  const symScale = 1 + pulse * (isNearby ? 0.16 : 0.1);
  ctx.save();
  ctx.scale(symScale, symScale);
  drawRegularPolygon(ctx, 0, 0, 6.2, 4, 0);
  ctx.fillStyle = '#090414';
  ctx.fill();
  ctx.strokeStyle = portal.color;
  ctx.lineWidth = 1.7;
  ctx.stroke();

  drawRegularPolygon(ctx, 0, 0, 2.7, 4, 0);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.restore();

  ctx.restore();

  // Compact floating confirm pill above active nearby portal (zero keycaps on touch UI)
  if (isNearby) {
    const bob = Math.sin(time * 5.2 + portal.pairId) * 2.2;
    const promptText = isTouchUi ? '虫洞传送' : '[E] 传送';
    drawPoiPromptPill(
      ctx,
      portal.x,
      portal.y - (r + 24) + bob,
      promptText,
      portal.color,
      '#ffffff',
      pulse
    );
  }
}

export function renderPortals(
  ctx: CanvasRenderingContext2D,
  level: LevelState,
  isTouchUi?: boolean
): void {
  if (!level.portals || level.portals.length === 0) return;
  const effectiveTouchUi = isTouchUi ?? touchUiByCtx.get(ctx) ?? false;
  const nearbyPortalId = level.nearbyPortal?.id ?? -1;
  const time = level.timeElapsed;
  for (const portal of level.portals) {
    renderWormholePortal(ctx, portal, time, portal.id === nearbyPortalId, effectiveTouchUi);
  }
}

export function renderPickups(
  ctx: CanvasRenderingContext2D,
  level: LevelState,
  palette: BiomePalette,
  isTouchUi?: boolean
): void {
  // Interactive space components: Paired Wormhole Portals
  const effectiveTouchUi = isTouchUi ?? touchUiByCtx.get(ctx) ?? false;
  renderPortals(ctx, level, effectiveTouchUi);

  const time = level.timeElapsed;
  for (const pk of level.pickups) {
    if (pk.collected) continue;
    renderPickup(ctx, pk, palette, time);
  }
}

// ============================================================================
// 6. DROPPED WEAPONS (Rarity Light Pillar + Unique Weapon Icon + Floating Pill)
// ============================================================================

function renderDroppedWeapon(
  ctx: CanvasRenderingContext2D,
  dw: DroppedWeapon,
  isNearby: boolean,
  time: number,
  isTouchUi = false
): void {
  const def = WEAPONS[dw.weapon.weaponId];
  const rarity = RARITY_META[dw.weapon.rarity];
  const bob = Math.sin(time * 4.2 + dw.bobPhase) * 4.5;
  const pulse = 0.5 + 0.5 * Math.sin(time * 6 + dw.bobPhase);

  ctx.save();
  ctx.translate(dw.x, dw.y);

  // 1. Vertical rarity-colored light pillar!
  const pillarH = isNearby ? 104 : 84;
  const pillarW = isNearby ? 26 : 19;
  const pillarGrad = ctx.createLinearGradient(0, 10, 0, -pillarH);
  pillarGrad.addColorStop(0, rarity.color);
  pillarGrad.addColorStop(0.55, `${rarity.color}44`);
  pillarGrad.addColorStop(1, `${rarity.color}00`);

  ctx.save();
  ctx.globalAlpha = isNearby ? 0.42 + pulse * 0.14 : 0.28 + pulse * 0.1;
  ctx.fillStyle = pillarGrad;
  ctx.fillRect(-pillarW * 0.5, -pillarH, pillarW, pillarH + 8);

  // Thin crisp bright center light shaft
  ctx.globalAlpha = isNearby ? 0.72 : 0.46;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(-1.4, -pillarH * 0.82, 2.8, pillarH * 0.82 + 4);
  ctx.restore();

  // Base pedestal halo ring
  ctx.beginPath();
  ctx.ellipse(0, 8, 15 + pulse * 2.5, 5.2, 0, 0, TWO_PI);
  ctx.strokeStyle = rarity.color;
  ctx.globalAlpha = 0.65;
  ctx.lineWidth = 1.8;
  ctx.stroke();
  ctx.globalAlpha = 1;

  // 2. Bobbing geometric weapon badge medallion
  ctx.save();
  ctx.translate(0, -10 + bob);

  // Outer rarity glow
  ctx.beginPath();
  ctx.arc(0, 0, 17 + pulse * 2, 0, TWO_PI);
  ctx.fillStyle = rarity.color;
  ctx.globalAlpha = 0.22;
  ctx.fill();
  ctx.globalAlpha = 1;

  // Crisp hexagon weapon badge
  drawRegularPolygon(ctx, 0, 0, isNearby ? 16.5 : 15, 6, Math.PI / 6);
  ctx.fillStyle = '#150e24';
  ctx.fill();
  ctx.strokeStyle = rarity.color;
  ctx.lineWidth = isNearby ? 2.8 : 2.2;
  ctx.stroke();

  drawWeaponIcon(ctx, dw.weapon.weaponId, dw.weapon.rarity, 0, 0, isNearby ? 28 : 24, time);

  // Installed Star Core Mod indicator dots along bottom of medallion
  if (dw.weapon.mods.length > 0) {
    for (let i = 0; i < dw.weapon.mods.length; i++) {
      const ox = (i - (dw.weapon.mods.length - 1) * 0.5) * 6;
      ctx.beginPath();
      ctx.arc(ox, 12.5, 2.4, 0, TWO_PI);
      ctx.fillStyle = '#ffd166';
      ctx.fill();
      ctx.strokeStyle = '#120b1d';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }
  ctx.restore();

  // 3. Minimal unobtrusive single-line pill ONLY when player is near this dropped weapon
  if (isNearby) {
    const labelY = -36 + bob * 0.6;
    const tagText = isTouchUi ? def.name : `[E] ${def.name}`;
    ctx.font = '800 11.5px "Inter", "PingFang SC", system-ui, sans-serif';
    const tw = ctx.measureText(tagText).width;
    const pw = tw + 16;
    const ph = 20;

    traceRoundedRect(ctx, -pw * 0.5, labelY - ph * 0.5, pw, ph, 10);
    ctx.fillStyle = 'rgba(16, 10, 28, 0.92)';
    ctx.fill();
    ctx.strokeStyle = rarity.color;
    ctx.lineWidth = 1.8;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = rarity.color;
    ctx.fillText(tagText, 0, labelY + 0.5);
  }

  ctx.restore();
}

export function renderDroppedWeapons(
  ctx: CanvasRenderingContext2D,
  level: LevelState,
  isTouchUi = false
): void {
  touchUiByCtx.set(ctx, isTouchUi);
  const time = level.timeElapsed;
  const nearbyId = level.nearbyWeapon?.id ?? -1;
  for (const dw of level.droppedWeapons) {
    renderDroppedWeapon(ctx, dw, dw.id === nearbyId, time, isTouchUi);
  }
}
