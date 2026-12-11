import { getBiomePalette } from '../data/biomes';
import { getCharacter } from '../data/characters';
import { getWeaponDef, RARITY_META } from '../data/weapons';
import { formatStageCode } from '../mapGen';
import { clamp } from '../math';
import type {
  LevelState,
  Planet,
  PlayerState,
  RunState,
  WeaponCategory,
} from '../types';
import type { ClickRect } from '../ui';

export const FONT_SANS =
  '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Segoe UI", system-ui, -apple-system, sans-serif';
export const FONT_DISPLAY =
  '"Trebuchet MS", "Arial Black", "PingFang SC", "Microsoft YaHei", sans-serif';

export const CATEGORY_LABEL: Record<WeaponCategory, string> = {
  melee: '近战',
  rapid: '速射',
  blast: '爆破',
  laser: '激光',
  gravity: '引力',
};

// ============================================================================
// Shared Bold Geometric Canvas UI Primitives
// ============================================================================

export function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const radius = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.arcTo(x + w, y, x + w, y + radius, radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.arcTo(x + w, y + h, x + w - radius, y + h, radius);
  ctx.lineTo(x + radius, y + h);
  ctx.arcTo(x, y + h, x, y + h - radius, radius);
  ctx.lineTo(x, y + radius);
  ctx.arcTo(x, y, x + radius, y, radius);
  ctx.closePath();
}

export function drawPanel(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number,
  fill: string,
  stroke?: string,
  lineWidth = 2,
  shadow = true
): void {
  ctx.save();
  if (shadow) {
    ctx.shadowColor = 'rgba(8, 4, 18, 0.48)';
    ctx.shadowBlur = 16;
    ctx.shadowOffsetY = 6;
  }
  roundRectPath(ctx, x, y, w, h, radius);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;

  if (stroke && lineWidth > 0) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }
  ctx.restore();
}

export function drawPill(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  fill: string,
  stroke?: string,
  lineWidth = 1.5
): void {
  roundRectPath(ctx, x, y, w, h, h / 2);
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke && lineWidth > 0) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }
}

export function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  if (maxWidth <= 20) return [text];
  const lines: string[] = [];
  const paragraphs = text.split('\n');

  for (const para of paragraphs) {
    let current = '';
    let i = 0;
    while (i < para.length) {
      let token = para[i];
      if (/[A-Za-z0-9.+%/-]/.test(token)) {
        let j = i + 1;
        while (j < para.length && /[A-Za-z0-9.+%/-]/.test(para[j])) {
          j++;
        }
        token = para.slice(i, j);
        i = j;
      } else {
        i += 1;
      }

      const candidate = current + token;
      if (ctx.measureText(candidate).width <= maxWidth || current.length === 0) {
        current = candidate;
      } else {
        lines.push(current.trimEnd());
        current = token.trimStart();
      }
    }
    if (current.length > 0) {
      lines.push(current.trimEnd());
    }
  }
  return lines;
}

export function drawWrappedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  align: CanvasTextAlign = 'left',
  maxLines = 6
): number {
  const rawLines = wrapText(ctx, text, maxWidth);
  const lines = rawLines.slice(0, maxLines);
  if (rawLines.length > maxLines && lines.length > 0) {
    const last = lines[lines.length - 1];
    lines[lines.length - 1] =
      last.length > 1 ? `${last.slice(0, last.length - 1)}…` : `${last}…`;
  }
  ctx.textAlign = align;
  ctx.textBaseline = 'top';
  for (let i = 0; i < lines.length; i++) {
    ctx.fillText(lines[i], x, y + i * lineHeight, maxWidth);
  }
  return lines.length * lineHeight;
}

export function drawHeart(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  filled: boolean
): void {
  ctx.save();
  ctx.translate(cx, cy);
  const s = size * 0.55;
  ctx.beginPath();
  ctx.moveTo(0, s * 0.95);
  ctx.bezierCurveTo(-s * 1.45, s * 0.15, -s * 1.45, -s * 0.95, 0, -s * 0.3);
  ctx.bezierCurveTo(s * 1.45, -s * 0.95, s * 1.45, s * 0.15, 0, s * 0.95);
  ctx.closePath();

  if (filled) {
    ctx.fillStyle = '#ff4d6d';
    ctx.fill();
    ctx.strokeStyle = '#ffd1dc';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.beginPath();
    ctx.ellipse(-s * 0.44, -s * 0.34, s * 0.22, s * 0.13, -0.5, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.32)';
    ctx.lineWidth = 1.3;
    ctx.stroke();
  }
  ctx.restore();
}

export function drawShieldIcon(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  color: string,
  filled = true
): void {
  ctx.save();
  ctx.translate(cx, cy);
  const s = size * 0.55;
  ctx.beginPath();
  ctx.moveTo(0, -s * 1.05);
  ctx.lineTo(s * 0.9, -s * 0.54);
  ctx.lineTo(s * 0.76, s * 0.35);
  ctx.lineTo(0, s * 1.08);
  ctx.lineTo(-s * 0.76, s * 0.35);
  ctx.lineTo(-s * 0.9, -s * 0.54);
  ctx.closePath();
  if (filled) {
    ctx.fillStyle = color;
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.1;
    ctx.stroke();
  } else {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(116, 242, 255, 0.38)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }
  ctx.restore();
}

export function drawGoldCoinIcon(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number
): void {
  ctx.save();
  ctx.translate(cx, cy);

  // Gleaming golden radial fill
  const grad = ctx.createRadialGradient(-r * 0.3, -r * 0.35, r * 0.12, 0, 0, r);
  grad.addColorStop(0, '#fff4b8');
  grad.addColorStop(0.4, '#ffd166');
  grad.addColorStop(0.8, '#f59e0b');
  grad.addColorStop(1, '#b45309');

  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fillStyle = grad;
  ctx.fill();

  // Bold dark-bronze rim
  ctx.strokeStyle = '#4a2500';
  ctx.lineWidth = Math.max(1.2, r * 0.22);
  ctx.stroke();

  // Embossed inner coin ring
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.7, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(146, 64, 14, 0.75)';
  ctx.lineWidth = Math.max(0.85, r * 0.12);
  ctx.stroke();

  // Crisp center vertical coin bar
  const barW = Math.max(1.6, r * 0.28);
  const barH = r * 0.84;
  roundRectPath(ctx, -barW * 0.5, -barH * 0.5, barW, barH, barW * 0.45);
  ctx.fillStyle = '#fff8d6';
  ctx.fill();
  ctx.strokeStyle = 'rgba(146, 64, 14, 0.7)';
  ctx.lineWidth = Math.max(0.6, r * 0.08);
  ctx.stroke();

  // Bright white top-left specular glint
  ctx.beginPath();
  ctx.ellipse(-r * 0.34, -r * 0.36, r * 0.22, r * 0.12, -0.65, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
  ctx.fill();

  ctx.restore();
}

// Legacy export kept for menu/shop screens — renders the gleaming gold coin instead of a cyan diamond
export function drawDiamondIcon(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  _color = '#ffd166'
): void {
  drawGoldCoinIcon(ctx, cx, cy, Math.max(4, size * 0.52));
}

export function drawStarIcon(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerR: number,
  innerR: number,
  points: number,
  color: string
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const a = (i * Math.PI) / points - Math.PI / 2;
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.strokeStyle = '#fff9e6';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();
}

export function drawKeycap(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  h: number,
  accent?: string
): number {
  ctx.save();
  ctx.font = `800 ${Math.round(h * 0.56)}px ${FONT_SANS}`;
  const tw = ctx.measureText(text).width;
  const w = Math.max(h + 4, tw + 12);
  roundRectPath(ctx, x, y, w, h, 5);
  ctx.fillStyle = accent ? accent : 'rgba(255, 255, 255, 0.14)';
  ctx.fill();
  ctx.strokeStyle = accent ? '#ffffff' : 'rgba(255, 255, 255, 0.45)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  ctx.fillStyle = accent ? '#160e24' : '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x + w / 2, y + h / 2 + 0.5);
  ctx.restore();
  return w;
}

function drawDropletIcon(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  color: string
): void {
  ctx.save();
  ctx.translate(cx, cy);
  const s = size * 0.5;
  ctx.beginPath();
  ctx.moveTo(0, -s * 1.12);
  ctx.bezierCurveTo(s * 0.92, -s * 0.1, s * 0.96, s * 0.96, 0, s * 1.02);
  ctx.bezierCurveTo(-s * 0.96, s * 0.96, -s * 0.92, -s * 0.1, 0, -s * 1.12);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.strokeStyle = '#d8f6ff';
  ctx.lineWidth = 0.9;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(-s * 0.24, s * 0.22, s * 0.2, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
  ctx.fill();
  ctx.restore();
}

// ============================================================================
// HUD Internal Sections (Mobile-First & Web-Unified Simplified Layout)
// ============================================================================

function renderTopLeftHud(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  level: LevelState,
  player: PlayerState,
  run: RunState,
  nowSec: number
): { rightX: number; bottomY: number } {
  const isCompact = height < 500 || width < 820;
  const palette = getBiomePalette(run.sectorIndex);
  const x = isCompact ? 8 : 14;
  const y = isCompact ? 8 : 12;
  const panelW = isCompact ? 150 : 184;
  const panelH = isCompact ? 74 : 84;
  const pad = isCompact ? 7 : 8;
  const innerW = panelW - pad * 2;
  const mpFlashing = level.mpFlashTimer > 0;

  // Compact translucent dark glass card
  drawPanel(
    ctx,
    x,
    y,
    panelW,
    panelH,
    isCompact ? 10 : 11,
    'rgba(14, 9, 28, 0.78)',
    mpFlashing ? '#ff4757' : 'rgba(255, 255, 255, 0.22)',
    mpFlashing ? 2.2 : 1.4,
    false
  );

  // Row 1: Stage Code Pill (left) + Gold Coin & Count (right)
  const isTutorial = Boolean(level.isTutorial);
  const isBoss = !isTutorial && (level.monster.isBoss || level.nodeKind === 'boss');
  const stageCode = formatStageCode(level.sectorIndex, level.stageIndex);
  const stageLabel = isTutorial ? '引导' : isBoss ? `${stageCode} BOSS` : stageCode;
  ctx.font = `900 ${isCompact ? 9.5 : 11}px ${isTutorial ? FONT_SANS : FONT_DISPLAY}`;
  const stagePillW = Math.min(
    innerW * 0.56,
    Math.max(36, ctx.measureText(stageLabel).width + 12)
  );
  const row1Y = y + (isCompact ? 5 : 6);
  const row1H = isCompact ? 15.5 : 17;

  drawPill(
    ctx,
    x + pad,
    row1Y,
    stagePillW,
    row1H,
    isTutorial
      ? 'rgba(116, 242, 255, 0.18)'
      : isBoss
        ? 'rgba(255, 112, 200, 0.2)'
        : 'rgba(255, 255, 255, 0.1)',
    isTutorial ? '#74f2ff' : isBoss ? '#ff9ff3' : palette.planetRim,
    1.1
  );
  ctx.fillStyle = isTutorial ? '#e6fbff' : isBoss ? '#ffe6fb' : '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(stageLabel, x + pad + stagePillW * 0.5, row1Y + row1H * 0.5 + 0.5, stagePillW - 6);

  // Gold Coin + Count right-aligned
  const goldText = `${run.diamonds}`;
  ctx.font = `900 ${isCompact ? 11.5 : 13}px ${FONT_DISPLAY}`;
  const goldTextW = ctx.measureText(goldText).width;
  const coinR = isCompact ? 5.2 : 6.2;
  const goldRightX = x + panelW - pad - 1;
  drawGoldCoinIcon(ctx, goldRightX - goldTextW - coinR - 4, row1Y + row1H * 0.5, coinR);
  ctx.fillStyle = '#fff4c2';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.fillText(goldText, goldRightX, row1Y + row1H * 0.5 + 0.5);

  // Row 2: Compact HP bar & Shield bar side-by-side
  const row2Y = row1Y + row1H + (isCompact ? 3.5 : 5);
  const barH = isCompact ? 13 : 14;
  const colGap = 5;
  const halfW = (innerW - colGap) * 0.5;

  // HP Bar (left half)
  const hpRatio = clamp(run.hp / Math.max(1, run.maxHp), 0, 1);
  const lowHpPulse = run.hp === 1 ? 0.5 + 0.5 * Math.sin(nowSec * 12) : 0;
  roundRectPath(ctx, x + pad, row2Y, halfW, barH, barH / 2);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
  ctx.fill();

  if (hpRatio > 0.005) {
    ctx.save();
    roundRectPath(ctx, x + pad, row2Y, halfW, barH, barH / 2);
    ctx.clip();
    const hpGrad = ctx.createLinearGradient(x + pad, row2Y, x + pad + halfW, row2Y);
    hpGrad.addColorStop(0, '#e63956');
    hpGrad.addColorStop(1, '#ff6b81');
    ctx.fillStyle = hpGrad;
    ctx.fillRect(x + pad, row2Y, Math.max(4, halfW * hpRatio), barH);
    ctx.restore();
  }
  roundRectPath(ctx, x + pad, row2Y, halfW, barH, barH / 2);
  ctx.strokeStyle =
    run.hp === 1
      ? `rgba(255, 90, 118, ${0.6 + 0.4 * lowHpPulse})`
      : 'rgba(255, 118, 146, 0.48)';
  ctx.lineWidth = 1;
  ctx.stroke();

  drawHeart(ctx, x + pad + 8, row2Y + barH * 0.5, (isCompact ? 8.5 : 9.2) * (1 + 0.12 * lowHpPulse), run.hp > 0);
  ctx.font = `800 ${isCompact ? 9 : 10}px ${FONT_DISPLAY}`;
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.fillText(`${run.hp}/${run.maxHp}`, x + pad + halfW - 4.5, row2Y + barH * 0.5 + 0.5);

  // Shield Bar (right half)
  const shX = x + pad + halfW + colGap;
  const shRatio = clamp(run.shield / Math.max(1, run.maxShield), 0, 1);
  const hasAegis = player.aegisShieldHp > 0;
  roundRectPath(ctx, shX, row2Y, halfW, barH, barH / 2);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
  ctx.fill();

  if (shRatio > 0.005) {
    ctx.save();
    roundRectPath(ctx, shX, row2Y, halfW, barH, barH / 2);
    ctx.clip();
    const shGrad = ctx.createLinearGradient(shX, row2Y, shX + halfW, row2Y);
    shGrad.addColorStop(0, '#0ea5e9');
    shGrad.addColorStop(1, '#74f2ff');
    ctx.fillStyle = shGrad;
    ctx.fillRect(shX, row2Y, Math.max(4, halfW * shRatio), barH);
    ctx.restore();
  } else if (run.shield < run.maxShield && run.shieldRegenDelay <= 0 && run.shieldRegenAccum > 0.02) {
    ctx.save();
    roundRectPath(ctx, shX, row2Y, halfW, barH, barH / 2);
    ctx.clip();
    ctx.fillStyle = 'rgba(0, 245, 212, 0.34)';
    ctx.fillRect(shX, row2Y + barH - 3, halfW * clamp(run.shieldRegenAccum, 0, 1), 3);
    ctx.restore();
  }

  roundRectPath(ctx, shX, row2Y, halfW, barH, barH / 2);
  ctx.strokeStyle = hasAegis ? '#c77dff' : 'rgba(116, 242, 255, 0.5)';
  ctx.lineWidth = hasAegis ? 1.4 : 1;
  ctx.stroke();

  drawShieldIcon(
    ctx,
    shX + 8,
    row2Y + barH * 0.5,
    isCompact ? 8.5 : 9.2,
    hasAegis ? '#c77dff' : '#74f2ff',
    run.shield > 0 || hasAegis
  );
  ctx.font = `800 ${isCompact ? 9 : 10}px ${FONT_DISPLAY}`;
  ctx.fillStyle = hasAegis ? '#f3e5ff' : '#ffffff';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  const shLabel = hasAegis
    ? `${run.shield}+${player.aegisShieldHp}`
    : `${run.shield}/${run.maxShield}`;
  ctx.fillText(shLabel, shX + halfW - 4.5, row2Y + barH * 0.5 + 0.5);

  // Row 3: Compact MP Bar (smooth fill down to 0, flashes red when mpFlashTimer > 0)
  const row3Y = row2Y + barH + (isCompact ? 4 : 5);
  const mpH = isCompact ? 13 : 14;
  const mpRatio = clamp(run.mp / Math.max(1, run.maxMp), 0, 1);

  roundRectPath(ctx, x + pad, row3Y, innerW, mpH, mpH / 2);
  ctx.fillStyle = mpFlashing
    ? `rgba(255, 71, 87, ${0.34 + 0.24 * Math.sin(nowSec * 34)})`
    : 'rgba(255, 255, 255, 0.1)';
  ctx.fill();

  if (mpRatio >= 0.005) {
    const rawFillW = innerW * mpRatio;
    const fillW = mpRatio > 0.01 ? Math.max(3, rawFillW) : rawFillW;
    ctx.save();
    roundRectPath(ctx, x + pad, row3Y, innerW, mpH, mpH / 2);
    ctx.clip();
    const mpGrad = ctx.createLinearGradient(x + pad, row3Y, x + pad + innerW, row3Y);
    if (mpFlashing) {
      mpGrad.addColorStop(0, '#ff4757');
      mpGrad.addColorStop(1, '#ff6b81');
    } else {
      mpGrad.addColorStop(0, '#3b82f6');
      mpGrad.addColorStop(1, '#5cf2ff');
    }
    ctx.fillStyle = mpGrad;
    ctx.fillRect(x + pad, row3Y, fillW, mpH);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
    ctx.fillRect(x + pad, row3Y + 1, fillW, 2.5);
    ctx.restore();
  }

  roundRectPath(ctx, x + pad, row3Y, innerW, mpH, mpH / 2);
  ctx.strokeStyle = mpFlashing ? '#ff4757' : 'rgba(116, 210, 255, 0.5)';
  ctx.lineWidth = mpFlashing ? 1.5 : 1;
  ctx.stroke();

  drawDropletIcon(
    ctx,
    x + pad + 8,
    row3Y + mpH * 0.5,
    isCompact ? 8.2 : 9,
    mpFlashing ? '#ff6b81' : '#5cf2ff'
  );
  ctx.font = `800 ${isCompact ? 9 : 10}px ${FONT_DISPLAY}`;
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.fillText(
    `${Math.floor(run.mp)}/${run.maxMp}`,
    x + pad + innerW - 5,
    row3Y + mpH * 0.5 + 0.5
  );

  // Row 4: Tiny 1-line active weapon indicator (dot + short name only)
  const activeWeapon = run.weapons[run.activeWeaponIdx] ?? run.weapons[0];
  if (activeWeapon) {
    const def = getWeaponDef(activeWeapon.weaponId);
    const rarity = RARITY_META[def.rarity];
    const row4Y = row3Y + mpH + (isCompact ? 7.5 : 9.5);

    ctx.beginPath();
    ctx.arc(x + pad + 4.5, row4Y, 3.1, 0, Math.PI * 2);
    ctx.fillStyle = rarity.color;
    ctx.fill();

    ctx.font = `800 ${isCompact ? 9.5 : 10.5}px ${FONT_SANS}`;
    ctx.fillStyle = 'rgba(245, 240, 255, 0.9)';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const slotsW = run.weapons.length > 1 ? 18 : 0;
    ctx.fillText(def.name, x + pad + 11, row4Y + 0.5, innerW - 13 - slotsW);

    if (run.weapons.length > 1) {
      for (let i = 0; i < 2; i++) {
        const dx = x + panelW - pad - 11 + i * 7.5;
        const active = i === run.activeWeaponIdx;
        ctx.beginPath();
        ctx.arc(dx, row4Y, active ? 2.5 : 1.8, 0, Math.PI * 2);
        ctx.fillStyle = active ? rarity.color : 'rgba(255, 255, 255, 0.28)';
        ctx.fill();
      }
    }
  }

  return { rightX: x + panelW, bottomY: y + panelH };
}

const eventBannerAnimCache = new WeakMap<LevelState, { key: string; startSec: number }>();

function drawSparkleDiamond(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerR: number,
  color: string,
  pulse = 1
): void {
  const r = outerR * pulse;
  const ir = r * 0.34;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const rad = i % 2 === 0 ? r : ir;
    const a = (i * Math.PI) / 4 - Math.PI / 2;
    const px = Math.cos(a) * rad;
    const py = Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();

  ctx.beginPath();
  ctx.arc(0, 0, Math.max(1.4, r * 0.24), 0, Math.PI * 2);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.restore();
}

function renderTopCenterHud(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  leftOccupied: number,
  rightOccupied: number,
  safeDropY: number,
  level: LevelState,
  run: RunState,
  nowSec: number
): void {
  const isCompact = height < 500 || width < 820;
  const cx = width * 0.5;
  const availCenterW = width - leftOccupied - rightOccupied - 16;

  // If viewport is ultra-narrow (e.g. portrait phone), drop center elements cleanly below top HUD cards
  let y = availCenterW < 168 ? safeDropY : isCompact ? 8 : 12;

  // 1. Slim Boss HP Bar — ONLY on Boss stages while Boss is alive/unfed
  if (level.monster.isBoss && !level.monster.fed) {
    const m = level.monster;
    const barW =
      availCenterW >= 168
        ? clamp(availCenterW, 168, 360)
        : clamp(width - 20, 190, 320);
    const barH = m.vulnerable ? (isCompact ? 48 : 54) : isCompact ? 34 : 38;
    const bx =
      availCenterW >= 168
        ? leftOccupied + 8 + (availCenterW - barW) * 0.5
        : cx - barW * 0.5;
    const barCx = bx + barW * 0.5;
    const pulse = 0.5 + 0.5 * Math.sin(nowSec * 9);

    drawPanel(
      ctx,
      bx,
      y,
      barW,
      barH,
      10,
      'rgba(18, 8, 30, 0.84)',
      m.vulnerable ? '#ffd166' : m.bossPhase === 2 ? '#ff4757' : '#ff9ff3',
      m.vulnerable ? 2.2 : 1.5,
      false
    );

    // Compact header line: Phase badge + Boss Name + Core/HP
    const phaseText = m.bossPhase === 2 ? 'P2' : 'P1';
    const phaseColor = m.bossPhase === 2 ? '#ff4757' : '#ff9ff3';
    drawPill(ctx, bx + 7, y + 5, 26, 14, 'rgba(255, 255, 255, 0.1)', phaseColor, 1);
    ctx.font = `900 9px ${FONT_DISPLAY}`;
    ctx.fillStyle = phaseColor;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(phaseText, bx + 20, y + 12.5);

    ctx.font = `900 ${isCompact ? 11 : 12.5}px ${FONT_SANS}`;
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.fillText(m.bossName || '星域巨兽', barCx, y + 12.5, Math.max(60, barW - 92));

    const aliveCores = m.cores.filter((c) => !c.dead).length;
    ctx.font = `800 9.5px ${FONT_DISPLAY}`;
    ctx.textAlign = 'right';
    if (m.cores.length > 0 && !m.vulnerable) {
      ctx.fillStyle = '#ffd166';
      ctx.fillText(`${aliveCores}/${m.cores.length}`, bx + barW - 8, y + 12.5);
    } else if (!m.vulnerable) {
      ctx.fillStyle = '#ffd1dc';
      ctx.fillText(`${Math.max(0, Math.ceil(m.bossHp))}`, bx + barW - 8, y + 12.5);
    }

    // Slim HP Fill Bar
    const hpX = bx + 8;
    const hpY = y + (isCompact ? 22 : 25);
    const hpW = barW - 16;
    const hpH = 7;
    const hpRatio = clamp(m.bossHp / Math.max(1, m.bossMaxHp), 0, 1);

    roundRectPath(ctx, hpX, hpY, hpW, hpH, 3.5);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.fill();

    if (hpRatio > 0.002) {
      const grad = ctx.createLinearGradient(hpX, hpY, hpX + hpW, hpY);
      if (m.bossPhase === 2) {
        grad.addColorStop(0, '#ff4757');
        grad.addColorStop(1, '#ff9f43');
      } else {
        grad.addColorStop(0, '#ff5e7e');
        grad.addColorStop(1, '#c77dff');
      }
      ctx.save();
      roundRectPath(ctx, hpX, hpY, hpW, hpH, 3.5);
      ctx.clip();
      ctx.fillStyle = grad;
      ctx.fillRect(hpX, hpY, Math.max(4, hpW * hpRatio), hpH);
      ctx.restore();
    }

    // 50% Phase 2 threshold tick
    ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
    ctx.fillRect(hpX + hpW * 0.5 - 0.8, hpY - 1, 1.6, hpH + 2);

    // Compact vulnerable execution prompt
    if (m.vulnerable) {
      const pillY = hpY + hpH + 4;
      drawPill(
        ctx,
        bx + 10,
        pillY,
        barW - 20,
        13,
        `rgba(255, 209, 102, ${0.2 + 0.18 * pulse})`,
        '#ffd166',
        1.1
      );
      ctx.font = `900 9px ${FONT_SANS}`;
      ctx.fillStyle = '#fff9d6';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(
        isCompact ? '★ 靠近吞噬终结 ★' : '★ 靠近按 [E] 吞噬终结 ★',
        barCx,
        pillY + 7,
        barW - 28
      );
    }

    y += barH + 6;
  }

  // 2. Brief fade-out Stage Entry Banner (~2s on stage entry)
  if (level.stageBannerTimer > 0) {
    const palette = getBiomePalette(run.sectorIndex);
    const alpha = clamp(level.stageBannerTimer / 0.55, 0, 1);
    const bannerW =
      availCenterW >= 168
        ? clamp(availCenterW, 168, 280)
        : clamp(width - 24, 180, 260);
    const bannerH = isCompact ? 34 : 40;
    const bannerX =
      availCenterW >= 168
        ? leftOccupied + 8 + (availCenterW - bannerW) * 0.5
        : cx - bannerW * 0.5;
    const bannerCx = bannerX + bannerW * 0.5;

    ctx.save();
    ctx.globalAlpha = alpha;
    drawPanel(
      ctx,
      bannerX,
      y,
      bannerW,
      bannerH,
      10,
      'rgba(16, 10, 28, 0.86)',
      palette.planetRim,
      1.5,
      true
    );
    ctx.font = `900 ${isCompact ? 12 : 14.5}px ${FONT_SANS}`;
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(level.stageTitle, bannerCx, y + (isCompact ? 12.5 : 15), bannerW - 16);

    ctx.font = `700 ${isCompact ? 9.5 : 10}px ${FONT_SANS}`;
    ctx.fillStyle = palette.planetRim;
    ctx.fillText(palette.name, bannerCx, y + (isCompact ? 25 : 30), bannerW - 16);
    ctx.restore();

    y += bannerH + 6;
  }

  // 3. Prominent Non-Blocking Event / Sacrifice Success Banner
  const evTimer = level.eventBannerTimer ?? 0;
  const evTitle = level.eventBannerText?.trim() ?? '';
  if (evTimer > 0 && evTitle.length > 0) {
    const evSub = level.eventBannerSub?.trim() ?? '';
    const accent = level.eventBannerColor || '#e056fd';

    // Track smooth entrance slide animation per level + banner content
    const cacheKey = `${evTitle}|${evSub}`;
    let anim = eventBannerAnimCache.get(level);
    if (!anim || anim.key !== cacheKey) {
      anim = { key: cacheKey, startSec: nowSec };
      eventBannerAnimCache.set(level, anim);
    }
    const elapsed = Math.max(0, nowSec - anim.startSec);
    const slideT = clamp(elapsed / 0.26, 0, 1);
    const slideEase = 1 - Math.pow(1 - slideT, 3);
    const slideOffsetY = (1 - slideEase) * (isCompact ? -6 : -12);
    const fadeOut = clamp(evTimer / 0.45, 0, 1);
    const sparklePulse = 0.88 + 0.22 * Math.sin(nowSec * 9.5);

    const fitsBetweenTopHud = availCenterW >= 220;
    const minW = fitsBetweenTopHud
      ? Math.min(availCenterW, isCompact ? 220 : 280)
      : clamp(width - 24, 210, 280);
    const maxW = fitsBetweenTopHud
      ? Math.min(availCenterW, isCompact ? 360 : 460)
      : clamp(width - 20, 220, 350);

    const titleFontSize = isCompact ? 13 : 16;
    const subFontSize = isCompact ? 11 : 13;
    const sparklePad = isCompact ? 26 : 34;

    ctx.font = `900 ${titleFontSize}px ${FONT_SANS}`;
    const titleW = ctx.measureText(evTitle).width;
    ctx.font = `800 ${subFontSize}px ${FONT_SANS}`;
    const subSingleW = evSub ? ctx.measureText(evSub).width : 0;

    const desiredW = Math.max(titleW, subSingleW) + sparklePad * 2 + 12;
    const bannerW = clamp(Math.ceil(desiredW), minW, maxW);
    const textMaxW = Math.max(120, bannerW - sparklePad * 2);

    ctx.font = `800 ${subFontSize}px ${FONT_SANS}`;
    const subLines = evSub ? wrapText(ctx, evSub, textMaxW).slice(0, 2) : [];
    const subLineH = isCompact ? 14 : 17;
    const padY = isCompact ? 7 : 10;
    const titleH = isCompact ? 16 : 20;
    const dividerGap = subLines.length > 0 ? (isCompact ? 7 : 9) : 0;
    const bannerH = padY * 2 + titleH + dividerGap + subLines.length * subLineH;

    const baseY = fitsBetweenTopHud ? y : Math.max(y, safeDropY);
    const bannerY = Math.max(4, Math.round(baseY + slideOffsetY));
    const bannerX = fitsBetweenTopHud
      ? Math.round(leftOccupied + 8 + (availCenterW - bannerW) * 0.5)
      : Math.round(cx - bannerW * 0.5);
    const bannerCx = bannerX + bannerW * 0.5;
    const bannerCy = bannerY + bannerH * 0.5;

    ctx.save();
    ctx.globalAlpha = fadeOut;

    // Outer luminous glow + bold cosmic #140c24 card
    ctx.save();
    ctx.shadowColor = accent;
    ctx.shadowBlur = isCompact ? 14 : 20;
    roundRectPath(ctx, bannerX, bannerY, bannerW, bannerH, isCompact ? 12 : 14);
    ctx.fillStyle = '#140c24';
    ctx.fill();
    ctx.restore();

    // Subtle cosmic inner top glow clipped to card
    ctx.save();
    roundRectPath(ctx, bannerX, bannerY, bannerW, bannerH, isCompact ? 12 : 14);
    ctx.clip();
    const sheenGrad = ctx.createLinearGradient(bannerX, bannerY, bannerX, bannerY + bannerH);
    sheenGrad.addColorStop(0, `${accent}36`);
    sheenGrad.addColorStop(0.5, `${accent}10`);
    sheenGrad.addColorStop(1, 'rgba(20, 12, 36, 0)');
    ctx.fillStyle = sheenGrad;
    ctx.fillRect(bannerX, bannerY, bannerW, bannerH);
    ctx.restore();

    // Crisp glowing rim border
    roundRectPath(ctx, bannerX, bannerY, bannerW, bannerH, isCompact ? 12 : 14);
    ctx.strokeStyle = accent;
    ctx.lineWidth = isCompact ? 1.9 : 2.3;
    ctx.stroke();

    // Sparkle diamond icons on both ends
    const spR = isCompact ? 6.2 : 7.8;
    drawSparkleDiamond(ctx, bannerX + sparklePad * 0.52, bannerCy, spR, accent, sparklePulse);
    drawSparkleDiamond(
      ctx,
      bannerX + bannerW - sparklePad * 0.52,
      bannerCy,
      spR,
      accent,
      2 - sparklePulse
    );

    // Bold title
    const titleY = bannerY + padY + titleH * 0.5;
    ctx.font = `900 ${titleFontSize}px ${FONT_SANS}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(evTitle, bannerCx, titleY + 0.5, textMaxW);

    // Subtle luminous divider + crisp concrete subtitle
    if (subLines.length > 0) {
      const divY = bannerY + padY + titleH + dividerGap * 0.45;
      const divHalfW = Math.min(textMaxW * 0.42, 96);
      const divGrad = ctx.createLinearGradient(bannerCx - divHalfW, divY, bannerCx + divHalfW, divY);
      divGrad.addColorStop(0, 'rgba(255, 255, 255, 0)');
      divGrad.addColorStop(0.5, accent);
      divGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.strokeStyle = divGrad;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(bannerCx - divHalfW, divY);
      ctx.lineTo(bannerCx + divHalfW, divY);
      ctx.stroke();

      ctx.font = `800 ${subFontSize}px ${FONT_SANS}`;
      ctx.fillStyle = '#fff5d6';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      const subStartY = bannerY + padY + titleH + dividerGap;
      for (let i = 0; i < subLines.length; i++) {
        ctx.fillText(subLines[i], bannerCx, subStartY + i * subLineH, textMaxW);
      }
    }

    ctx.restore();
  } else {
    eventBannerAnimCache.delete(level);
  }
}

function renderPauseButton(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  clickRects?: ClickRect[]
): { x: number; y: number; size: number; bottomY: number; margin: number } {
  const isCompact = height < 500 || width < 820;
  const margin = isCompact ? 8 : 14;
  const btnSize = isCompact ? 38 : 40;
  const btnX = width - margin - btnSize;
  const btnY = isCompact ? 8 : 12;

  // Sleek translucent rounded-square button (NO text!)
  drawPanel(
    ctx,
    btnX,
    btnY,
    btnSize,
    btnSize,
    10,
    'rgba(14, 9, 28, 0.8)',
    'rgba(255, 255, 255, 0.3)',
    1.5,
    false
  );

  // Crisp vector ⏸ icon
  const barW = 4.2;
  const barH = 14;
  const gap = 5.2;
  const cx = btnX + btnSize * 0.5;
  const cy = btnY + btnSize * 0.5;

  ctx.save();
  ctx.fillStyle = '#f5effa';
  roundRectPath(ctx, cx - gap * 0.5 - barW, cy - barH * 0.5, barW, barH, 2);
  ctx.fill();
  roundRectPath(ctx, cx + gap * 0.5, cy - barH * 0.5, barW, barH, 2);
  ctx.fill();
  ctx.restore();

  if (clickRects) {
    clickRects.push({
      id: 'hud:pause',
      x: btnX,
      y: btnY,
      w: btnSize,
      h: btnSize,
    });
  }

  return { x: btnX, y: btnY, size: btnSize, bottomY: btnY + btnSize, margin };
}

function drawMinimapPlanetShape(
  ctx: CanvasRenderingContext2D,
  p: Planet,
  px: number,
  py: number,
  scale: number,
  fill: string | null,
  stroke: string | null,
  lineWidth: number,
  dash?: number[]
): void {
  ctx.save();
  ctx.translate(px, py);
  if (dash && dash.length > 0) {
    ctx.setLineDash(dash);
  }
  if (p.shape === 'rounded_box') {
    const hw = Math.max(2.2, p.halfW * scale);
    const hh = Math.max(2.2, p.halfH * scale);
    const cr = Math.min(hw, hh, Math.max(1, p.cornerR * scale));
    ctx.rotate(p.rotation);
    roundRectPath(ctx, -hw, -hh, hw * 2, hh * 2, cr);
  } else {
    const r = Math.max(2.2, p.radius * scale);
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
  }
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke && lineWidth > 0) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }
  ctx.restore();
}

export function computeHudMinimapRect(
  width: number,
  height: number
): { x: number; y: number; w: number; h: number } {
  const isShortMobile = height < 480;
  const isCompact = height < 500 || width < 820;
  const margin = isCompact ? 8 : 14;
  const pauseSize = isCompact ? 38 : 40;
  const pauseY = isCompact ? 8 : 12;
  const pauseX = width - margin - pauseSize;

  if (isShortMobile) {
    // Place minimap beside the top-right pause button so its bottom stays <= 92px,
    // well above the right-hand Skill touch button even on 320px-375px screens.
    const mapW = height < 350 ? 104 : 116;
    const mapH = height < 350 ? 74 : 84;
    const mapX = Math.max(8, pauseX - 6 - mapW);
    return { x: mapX, y: pauseY, w: mapW, h: mapH };
  }

  const mapW = isCompact ? 108 : 144;
  const mapH = isCompact ? 86 : 112;
  const mapX = width - margin - mapW;
  const mapY = pauseY + pauseSize + 8;
  return { x: mapX, y: mapY, w: mapW, h: mapH };
}

function renderStarClusterMinimap(
  ctx: CanvasRenderingContext2D,
  mapRect: { x: number; y: number; w: number; h: number },
  level: LevelState,
  player: PlayerState,
  run: RunState,
  nowSec: number
): void {
  const { x: mapX, y: mapY, w: mapW, h: mapH } = mapRect;

  // Compact textless dark glass card (NO header text, NO legend text!)
  drawPanel(
    ctx,
    mapX,
    mapY,
    mapW,
    mapH,
    10,
    'rgba(14, 8, 28, 0.78)',
    'rgba(245, 239, 250, 0.28)',
    1.5,
    false
  );

  ctx.save();
  roundRectPath(ctx, mapX + 2, mapY + 2, mapW - 4, mapH - 4, 8);
  ctx.clip();

  if (level.planets.length === 0) {
    ctx.restore();
    return;
  }

  // Auto-fit bounding box across planets, monster goal, and shop/sacrifice POIs
  const planetById = new Map<number, Planet>();
  for (const p of level.planets) {
    planetById.set(p.id, p);
  }

  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;

  const expandBounds = (wx: number, wy: number, r: number): void => {
    if (wx - r < minX) minX = wx - r;
    if (wx + r > maxX) maxX = wx + r;
    if (wy - r < minY) minY = wy - r;
    if (wy + r > maxY) maxY = wy + r;
  };

  for (const p of level.planets) {
    const outerR =
      p.shape === 'rounded_box'
        ? Math.max(p.radius, Math.hypot(p.halfW, p.halfH))
        : p.radius;
    const moveAmp = Math.max(Math.abs(p.moveAmpX), Math.abs(p.moveAmpY));
    expandBounds(p.x, p.y, outerR);
    expandBounds(p.baseX, p.baseY, outerR + moveAmp);

    if (p.orbitParentId !== null && p.orbitRadius > 0) {
      const parent = planetById.get(p.orbitParentId);
      if (parent) {
        const parentAmp = Math.max(Math.abs(parent.moveAmpX), Math.abs(parent.moveAmpY));
        expandBounds(parent.baseX, parent.baseY, p.orbitRadius + outerR + parentAmp);
        expandBounds(parent.x, parent.y, p.orbitRadius + outerR);
      }
    }
  }

  if (level.pois) {
    for (const poi of level.pois) {
      if (poi.kind === 'shop' || (poi.kind === 'sacrifice' && !poi.used)) {
        expandBounds(poi.x, poi.y, Math.max(24, poi.radius));
      }
    }
  }

  const livingEnemies = level.enemies ? level.enemies.filter((e) => !e.dead) : [];
  const occupiedPlanetIds = new Set<number>();
  for (const e of livingEnemies) {
    if (e.planetId >= 0) {
      occupiedPlanetIds.add(e.planetId);
    }
    expandBounds(e.x, e.y, Math.max(12, e.radius));
  }

  expandBounds(level.monster.x, level.monster.y, level.monster.radius);

  const rawSpanX = Math.max(120, maxX - minX);
  const rawSpanY = Math.max(120, maxY - minY);
  const worldPad = Math.max(60, Math.max(rawSpanX, rawSpanY) * 0.08);
  minX -= worldPad;
  maxX += worldPad;
  minY -= worldPad;
  maxY += worldPad;

  const pad = 9;
  const availW = mapW - pad * 2;
  const availH = mapH - pad * 2;
  const scale = Math.min(availW / (maxX - minX), availH / (maxY - minY));

  const worldCx = (minX + maxX) * 0.5;
  const worldCy = (minY + maxY) * 0.5;
  const plotCx = mapX + mapW * 0.5;
  const plotCy = mapY + mapH * 0.5;

  const toX = (wx: number): number => plotCx + (wx - worldCx) * scale;
  const toY = (wy: number): number => plotCy + (wy - worldCy) * scale;

  // 1. Faint planet silhouettes (circles / boxes) + red danger halo on enemy-occupied planets
  for (const p of level.planets) {
    const px = toX(p.x);
    const py = toY(p.y);
    const isGhost =
      (p.kind === 'phase' && p.phaseState === 'ghost') ||
      (p.kind === 'crumble' && p.crumbleState === 'collapsed');

    if (occupiedPlanetIds.has(p.id)) {
      ctx.save();
      ctx.translate(px, py);
      if (p.shape === 'rounded_box') {
        const hw = Math.max(2.2, p.halfW * scale) + 2.2;
        const hh = Math.max(2.2, p.halfH * scale) + 2.2;
        const cr = Math.min(hw, hh, Math.max(1.5, p.cornerR * scale + 1.4));
        ctx.rotate(p.rotation);
        roundRectPath(ctx, -hw, -hh, hw * 2, hh * 2, cr);
      } else {
        const r = Math.max(2.2, p.radius * scale) + 2.2;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
      }
      ctx.fillStyle = 'rgba(255, 71, 87, 0.24)';
      ctx.fill();
      ctx.restore();
    }

    if (isGhost) {
      drawMinimapPlanetShape(
        ctx,
        p,
        px,
        py,
        scale,
        'rgba(148, 138, 182, 0.12)',
        'rgba(205, 198, 232, 0.25)',
        0.8,
        [2, 2]
      );
    } else {
      drawMinimapPlanetShape(
        ctx,
        p,
        px,
        py,
        scale,
        'rgba(156, 146, 192, 0.42)',
        occupiedPlanetIds.has(p.id) ? 'rgba(255, 71, 87, 0.5)' : 'rgba(220, 214, 245, 0.26)',
        0.85
      );
    }
  }

  // 1B. Crisp red enemy indicators (regular first, elites on top — strictly before POIs & player!)
  if (livingEnemies.length > 0) {
    const minPlotX = mapX + 4;
    const maxPlotX = mapX + mapW - 4;
    const minPlotY = mapY + 4;
    const maxPlotY = mapY + mapH - 4;

    // Regular enemies: crisp bright red dots (#ff4757, r = 1.8px)
    ctx.save();
    for (const e of livingEnemies) {
      if (e.tier === 'elite') continue;
      const ex = clamp(toX(e.x), minPlotX, maxPlotX);
      const ey = clamp(toY(e.y), minPlotY, maxPlotY);

      ctx.beginPath();
      ctx.arc(ex, ey, 1.8, 0, Math.PI * 2);
      ctx.fillStyle = '#ff4757';
      ctx.fill();
    }

    // Elite enemies: glowing crimson (#ff2e4c, r = 2.8px) with crisp white-pink core
    const elitePulse = 0.5 + 0.5 * Math.sin(nowSec * 7.5);
    for (const e of livingEnemies) {
      if (e.tier !== 'elite') continue;
      const ex = clamp(toX(e.x), minPlotX, maxPlotX);
      const ey = clamp(toY(e.y), minPlotY, maxPlotY);

      ctx.beginPath();
      ctx.arc(ex, ey, 4.1 + elitePulse * 1.4, 0, Math.PI * 2);
      ctx.strokeStyle = '#ff2e4c';
      ctx.globalAlpha = 0.35 + 0.45 * (1 - elitePulse);
      ctx.lineWidth = 1.05;
      ctx.stroke();

      ctx.globalAlpha = 1;
      ctx.beginPath();
      ctx.arc(ex, ey, 2.8, 0, Math.PI * 2);
      ctx.fillStyle = '#ff2e4c';
      ctx.fill();

      ctx.beginPath();
      ctx.arc(ex, ey, 1.15, 0, Math.PI * 2);
      ctx.fillStyle = '#ffd6e0';
      ctx.fill();
    }
    ctx.restore();
  }

  // 2. ONLY 3 POI markers by distinct color & icon (NO text!)
  // 2A. Monster Goal (pulsing bright pink/gold 5-point star icon; tracks free-floating boss live)
  const drawMonsterMinimapStar = (mx: number, my: number): void => {
    const mPulse = 0.5 + 0.5 * Math.sin(nowSec * 6.5);
    const isVuln = level.monster.vulnerable && !level.monster.fed;
    const starColor = isVuln ? '#ffd166' : '#ff70c8';

    ctx.save();
    ctx.beginPath();
    ctx.arc(mx, my, 5.4 + mPulse * 2.4, 0, Math.PI * 2);
    ctx.strokeStyle = starColor;
    ctx.globalAlpha = 0.35 + 0.55 * (1 - mPulse);
    ctx.lineWidth = 1.25;
    ctx.stroke();
    ctx.restore();

    drawStarIcon(
      ctx,
      mx,
      my,
      4.3 + mPulse * 0.75,
      1.95 + mPulse * 0.25,
      5,
      starColor
    );
  };

  if (level.monster.bossFreeFloat || level.monster.planetId === -1) {
    drawMonsterMinimapStar(
      clamp(toX(level.monster.x), mapX + 6, mapX + mapW - 6),
      clamp(toY(level.monster.y), mapY + 6, mapY + mapH - 6)
    );
  } else {
    let drewMonsterPlanet = false;
    for (const p of level.planets) {
      if (p.kind !== 'monster') continue;
      drewMonsterPlanet = true;
      drawMonsterMinimapStar(toX(p.x), toY(p.y));
    }
    if (!drewMonsterPlanet) {
      drawMonsterMinimapStar(toX(level.monster.x), toY(level.monster.y));
    }
  }

  // 2B. Shop & Sacrifice Altar POIs ONLY (NO elite POIs, NO springs, NO dropped weapons!)
  if (level.pois && level.pois.length > 0) {
    for (const poi of level.pois) {
      const mx = toX(poi.x);
      const my = toY(poi.y);
      const pulse = 0.5 + 0.5 * Math.sin(nowSec * 6.5 + poi.id * 1.7);

      if (poi.kind === 'shop') {
        // Gleaming gold circular coin-dot with cyan ring (#ffd166 + #00f5d4)
        ctx.save();
        ctx.translate(mx, my);

        ctx.beginPath();
        ctx.arc(0, 0, 5.2 + pulse * 1.6, 0, Math.PI * 2);
        ctx.strokeStyle = '#00f5d4';
        ctx.globalAlpha = 0.3 + 0.38 * (1 - pulse);
        ctx.lineWidth = 1.1;
        ctx.stroke();

        ctx.globalAlpha = 1;
        ctx.beginPath();
        ctx.arc(0, 0, 3.4, 0, Math.PI * 2);
        ctx.fillStyle = '#ffd166';
        ctx.fill();
        ctx.strokeStyle = '#00f5d4';
        ctx.lineWidth = 1.4;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(-0.9, -0.9, 1, 0, Math.PI * 2);
        ctx.fillStyle = '#fff9db';
        ctx.fill();
        ctx.restore();
      } else if (poi.kind === 'sacrifice' && !poi.used) {
        // Pulsing crimson-violet diamond icon (#e056fd + #ff4757)
        ctx.save();
        ctx.translate(mx, my);

        ctx.beginPath();
        ctx.arc(0, 0, 4.8 + pulse * 2.1, 0, Math.PI * 2);
        ctx.strokeStyle = '#e056fd';
        ctx.globalAlpha = 0.35 + 0.5 * (1 - pulse);
        ctx.lineWidth = 1.15;
        ctx.stroke();

        ctx.globalAlpha = 1;
        ctx.beginPath();
        ctx.moveTo(0, -4.3);
        ctx.lineTo(3.7, 0);
        ctx.lineTo(0, 4.3);
        ctx.lineTo(-3.7, 0);
        ctx.closePath();
        ctx.fillStyle = '#ff4757';
        ctx.fill();
        ctx.strokeStyle = '#e056fd';
        ctx.lineWidth = 1.3;
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  // 3. Player dot: crisp white dot with accent ring
  const px = clamp(toX(player.x), mapX + 6, mapX + mapW - 6);
  const py = clamp(toY(player.y), mapY + 6, mapY + mapH - 6);
  const char = getCharacter(run.characterId);
  const pPulse = 0.5 + 0.5 * Math.sin(nowSec * 8);

  ctx.save();
  ctx.translate(px, py);

  ctx.beginPath();
  ctx.arc(0, 0, 4.2 + pPulse * 1.9, 0, Math.PI * 2);
  ctx.strokeStyle = char.accentColor;
  ctx.globalAlpha = 0.42 + 0.48 * (1 - pPulse);
  ctx.lineWidth = 1.3;
  ctx.stroke();

  ctx.globalAlpha = 1;
  ctx.beginPath();
  ctx.arc(0, 0, 3.2, 0, Math.PI * 2);
  ctx.fillStyle = '#120d1d';
  ctx.fill();

  ctx.beginPath();
  ctx.arc(0, 0, 2.35, 0, Math.PI * 2);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.strokeStyle = char.accentColor;
  ctx.lineWidth = 1.15;
  ctx.stroke();

  ctx.restore();

  // Restore outer card clip
  ctx.restore();
}

// ============================================================================
// Main HUD Entrypoint
// ============================================================================

export function renderHud(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  level: LevelState,
  player: PlayerState,
  run: RunState,
  muted: boolean,
  clickRects?: ClickRect[]
): void {
  void muted;
  ctx.save();
  const nowSec = performance.now() / 1000;

  const leftLayout = renderTopLeftHud(ctx, width, height, level, player, run, nowSec);
  const pauseLayout = renderPauseButton(ctx, width, height, clickRects);
  const mapRect = computeHudMinimapRect(width, height);
  renderStarClusterMinimap(ctx, mapRect, level, player, run, nowSec);

  const rightOccupied = width - Math.min(pauseLayout.x, mapRect.x);
  const safeDropY = Math.max(leftLayout.bottomY, mapRect.y + mapRect.h) + 8;
  renderTopCenterHud(
    ctx,
    width,
    height,
    leftLayout.rightX,
    rightOccupied,
    safeDropY,
    level,
    run,
    nowSec
  );

  ctx.restore();
}
