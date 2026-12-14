import { getBiomePalette } from '../data/biomes';
import { getCharacter } from '../data/characters';
import { getActiveWeaponSynergy, getWeaponDef, RARITY_META } from '../data/weapons';
import { formatStageCode } from '../mapGen';
import { clamp } from '../math';
import { getTouchUiForCtx } from '../render/world';
import { getStyleRank, getStyleTierProgress } from '../styleRank';
import type {
  ClusterEventState,
  CosmicWeatherId,
  LevelState,
  Planet,
  PlayerState,
  RunState,
  TacticalSkillId,
  WeaponCategory,
} from '../types';
import type { ClickRect } from '../ui';
import { drawWeaponIcon } from './weaponIcons';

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

const WEATHER_BADGE_META: Record<
  CosmicWeatherId,
  { icon: string; name: string; color: string; activeTag?: string }
> = {
  solar_wind: { icon: '☀', name: '太阳风', color: '#ffd166', activeTag: '强风' },
  meteor_shower: { icon: '☄', name: '陨石雨', color: '#ff6348' },
  low_gravity: { icon: '🪶', name: '低重星域', color: '#a8f9ff' },
  gravity_tide: { icon: '◎', name: '引力潮汐', color: '#c77dff', activeTag: '潮涌' },
  mana_storm: { icon: '⚡', name: '星尘风暴', color: '#5cf2ff' },
};

function renderTopLeftHud(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  level: LevelState,
  player: PlayerState,
  run: RunState,
  nowSec: number
): {
  panelX: number;
  panelY: number;
  panelW: number;
  panelH: number;
  rightX: number;
  bottomY: number;
} {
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

  // Row 4: Tiny 1-line active weapon indicator (mini unique weapon icon + short name)
  const activeWeapon = run.weapons[run.activeWeaponIdx] ?? run.weapons[0];
  if (activeWeapon) {
    const def = getWeaponDef(activeWeapon.weaponId);
    const rarity = RARITY_META[activeWeapon.rarity] ?? RARITY_META[def.rarity];
    const row4Y = row3Y + mpH + (isCompact ? 7.5 : 9.5);

    drawWeaponIcon(
      ctx,
      activeWeapon.weaponId,
      activeWeapon.rarity,
      x + pad + 7,
      row4Y,
      isCompact ? 13 : 15,
      nowSec
    );

    ctx.font = `800 ${isCompact ? 9.5 : 10.5}px ${FONT_SANS}`;
    ctx.fillStyle = 'rgba(245, 240, 255, 0.92)';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const slotsW = run.weapons.length > 1 ? 18 : 0;
    ctx.fillText(def.name, x + pad + 16, row4Y + 0.5, innerW - 18 - slotsW);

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

  let bottomY = y + panelH;

  // Compact Cosmic Weather Badge directly below top-left HUD card
  const weather = level.weather;
  if (weather) {
    const meta = WEATHER_BADGE_META[weather.id];
    const wAccent = weather.color || meta.color;
    const isSurging =
      weather.activePhase &&
      (weather.id === 'solar_wind' ||
        weather.id === 'gravity_tide' ||
        weather.id === 'mana_storm');
    const wPulse = isSurging ? 0.5 + 0.5 * Math.sin(nowSec * 8.5) : 0;
    const baseName = weather.name || meta.name;
    const label =
      isSurging && meta.activeTag
        ? `${meta.icon} ${baseName} · ${meta.activeTag}`
        : `${meta.icon} ${baseName}`;

    const wy = bottomY + (isCompact ? 5 : 6);
    const wh = isCompact ? 19 : 21;
    ctx.font = `800 ${isCompact ? 9.5 : 10.5}px ${FONT_SANS}`;
    const textW = ctx.measureText(label).width;
    const ww = clamp(Math.ceil(textW + 18 + (isSurging ? 8 : 0)), 76, panelW + 16);

    ctx.save();
    if (isSurging) {
      ctx.shadowColor = wAccent;
      ctx.shadowBlur = 7 + wPulse * 6;
    }
    drawPill(
      ctx,
      x,
      wy,
      ww,
      wh,
      isSurging ? 'rgba(22, 12, 38, 0.9)' : 'rgba(14, 9, 28, 0.8)',
      wAccent,
      isSurging ? 1.55 + wPulse * 0.45 : 1.2
    );
    ctx.restore();

    if (isSurging) {
      ctx.beginPath();
      ctx.arc(x + ww - 8.5, wy + wh * 0.5, 2.3 + wPulse * 0.65, 0, Math.PI * 2);
      ctx.fillStyle = wAccent;
      ctx.fill();
    }

    ctx.font = `800 ${isCompact ? 9.5 : 10.5}px ${FONT_SANS}`;
    ctx.fillStyle = '#f6f2ff';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x + 8, wy + wh * 0.5 + 0.5, ww - (isSurging ? 20 : 14));

    bottomY = wy + wh;
  }

  return { panelX: x, panelY: y, panelW, panelH, rightX: x + panelW, bottomY };
}

function renderCoopPartnerCard(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  topLeft: {
    panelX: number;
    panelY: number;
    panelW: number;
    panelH: number;
    rightX: number;
    bottomY: number;
  },
  level: LevelState,
  nowSec: number
): number {
  const partner = level.coopPartner;
  if (!partner) return topLeft.bottomY;

  const isCompact = height < 500 || width < 820;
  const x = topLeft.panelX;
  const y = topLeft.bottomY + 6;
  const cardW = isCompact ? 138 : 172;
  const cardH = isCompact ? 38 : 44;
  const pad = isCompact ? 6 : 7;
  const innerW = cardW - pad * 2;
  const isDowned = Boolean(partner.downed || partner.player.downed);
  const revProg = clamp(
    Math.max(partner.reviveProgress ?? 0, partner.player.reviveProgress ?? 0),
    0,
    1
  );
  const sosPulse = isDowned ? 0.5 + 0.5 * Math.sin(nowSec * 10) : 0;
  const char = getCharacter(partner.characterId);
  const roleLabel = partner.label || (partner.slot === 1 ? 'P1 房主' : 'P2 队友');
  const slotColor = partner.slot === 1 ? '#ffd166' : '#48f5ff';

  // Compact translucent glass card directly below top-left HUD
  drawPanel(
    ctx,
    x,
    y,
    cardW,
    cardH,
    isCompact ? 9 : 10,
    isDowned ? 'rgba(32, 10, 24, 0.84)' : 'rgba(14, 9, 28, 0.78)',
    isDowned
      ? sosPulse > 0.5
        ? '#ffd166'
        : '#ff4757'
      : 'rgba(72, 245, 255, 0.42)',
    isDowned ? 1.7 : 1.25,
    false
  );

  // Row 1: Role + Hero Short Name (left) + Live Ping Pill (right)
  const row1Y = y + (isCompact ? 10 : 12);
  let pingW = 0;
  const hasPing =
    typeof level.coopPingMs === 'number' && Number.isFinite(level.coopPingMs);
  if (hasPing) {
    const pingMs = Math.max(0, Math.round(level.coopPingMs!));
    const pingText = `${pingMs}ms`;
    const pingColor =
      pingMs < 60 ? '#2ed573' : pingMs < 130 ? '#ffd166' : '#ff4757';
    ctx.font = `800 ${isCompact ? 8 : 8.5}px ${FONT_DISPLAY}`;
    pingW = Math.max(isCompact ? 26 : 30, ctx.measureText(pingText).width + 8);
    const pingH = isCompact ? 12 : 13;
    const pingX = x + cardW - pad - pingW;
    const pingY = row1Y - pingH * 0.5;
    drawPill(ctx, pingX, pingY, pingW, pingH, 'rgba(8, 12, 24, 0.72)', pingColor, 0.95);
    ctx.fillStyle = pingColor;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(pingText, pingX + pingW * 0.5, row1Y + 0.5);
  }

  // Tiny hero accent pip + "P1 房主 · 流风"
  ctx.beginPath();
  ctx.arc(x + pad + 3.2, row1Y, 2.7, 0, Math.PI * 2);
  ctx.fillStyle = isDowned ? (sosPulse > 0.5 ? '#ffd166' : '#ff4757') : slotColor;
  ctx.fill();

  const headerText = `${roleLabel} · ${char.name}`;
  ctx.font = `800 ${isCompact ? 9 : 10}px ${FONT_SANS}`;
  ctx.fillStyle = isDowned ? '#ffe8b8' : '#f4f8ff';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  const maxHeaderW = Math.max(36, innerW - 10 - (hasPing ? pingW + 4 : 0));
  ctx.fillText(headerText, x + pad + 9, row1Y + 0.5, maxHeaderW);

  // Row 2: Compact HP (red) + Shield (cyan) bars OR pulsing SOS Downed bar
  const row2Y = y + cardH - pad - (isCompact ? 12 : 14);
  const barH = isCompact ? 12 : 14;

  if (isDowned) {
    roundRectPath(ctx, x + pad, row2Y, innerW, barH, barH * 0.5);
    ctx.fillStyle = `rgba(255, 71, 87, ${(0.22 + sosPulse * 0.24).toFixed(3)})`;
    ctx.fill();

    if (revProg > 0.01) {
      ctx.save();
      roundRectPath(ctx, x + pad, row2Y, innerW, barH, barH * 0.5);
      ctx.clip();
      const revGrad = ctx.createLinearGradient(x + pad, row2Y, x + pad + innerW, row2Y);
      revGrad.addColorStop(0, '#2ed573');
      revGrad.addColorStop(1, '#ffd166');
      ctx.fillStyle = revGrad;
      ctx.fillRect(x + pad, row2Y, Math.max(4, innerW * revProg), barH);
      ctx.restore();
    }

    roundRectPath(ctx, x + pad, row2Y, innerW, barH, barH * 0.5);
    ctx.strokeStyle =
      revProg > 0.01
        ? '#2ed573'
        : sosPulse > 0.5
          ? '#ffd166'
          : '#ff5e7e';
    ctx.lineWidth = 1.15;
    ctx.stroke();

    const sosText =
      revProg > 0.01
        ? `✦ 救援中 ${Math.round(revProg * 100)}%`
        : '🆘 倒地 · 靠近救援';
    ctx.font = `900 ${isCompact ? 8.5 : 9.5}px ${FONT_SANS}`;
    ctx.fillStyle = revProg > 0.01 ? '#ffffff' : '#fff5c4';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(sosText, x + cardW * 0.5, row2Y + barH * 0.5 + 0.5, innerW - 6);
  } else {
    const colGap = 4;
    const halfW = (innerW - colGap) * 0.5;

    // Partner HP bar (red)
    const hpRatio = clamp(partner.hp / Math.max(1, partner.maxHp), 0, 1);
    roundRectPath(ctx, x + pad, row2Y, halfW, barH, barH * 0.5);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
    ctx.fill();
    if (hpRatio > 0.005) {
      ctx.save();
      roundRectPath(ctx, x + pad, row2Y, halfW, barH, barH * 0.5);
      ctx.clip();
      const hpGrad = ctx.createLinearGradient(x + pad, row2Y, x + pad + halfW, row2Y);
      hpGrad.addColorStop(0, '#e63956');
      hpGrad.addColorStop(1, '#ff6b81');
      ctx.fillStyle = hpGrad;
      ctx.fillRect(x + pad, row2Y, Math.max(3, halfW * hpRatio), barH);
      ctx.restore();
    }
    roundRectPath(ctx, x + pad, row2Y, halfW, barH, barH * 0.5);
    ctx.strokeStyle = 'rgba(255, 118, 146, 0.48)';
    ctx.lineWidth = 0.95;
    ctx.stroke();

    drawHeart(ctx, x + pad + 6.5, row2Y + barH * 0.5, isCompact ? 7 : 8, partner.hp > 0);
    ctx.font = `800 ${isCompact ? 8.2 : 9}px ${FONT_DISPLAY}`;
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      `${Math.max(0, Math.ceil(partner.hp))}/${partner.maxHp}`,
      x + pad + halfW - 3.5,
      row2Y + barH * 0.5 + 0.5
    );

    // Partner Shield bar (cyan)
    const shX = x + pad + halfW + colGap;
    const shRatio = clamp(partner.shield / Math.max(1, partner.maxShield), 0, 1);
    roundRectPath(ctx, shX, row2Y, halfW, barH, barH * 0.5);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
    ctx.fill();
    if (shRatio > 0.005) {
      ctx.save();
      roundRectPath(ctx, shX, row2Y, halfW, barH, barH * 0.5);
      ctx.clip();
      const shGrad = ctx.createLinearGradient(shX, row2Y, shX + halfW, row2Y);
      shGrad.addColorStop(0, '#0ea5e9');
      shGrad.addColorStop(1, '#74f2ff');
      ctx.fillStyle = shGrad;
      ctx.fillRect(shX, row2Y, Math.max(3, halfW * shRatio), barH);
      ctx.restore();
    }
    roundRectPath(ctx, shX, row2Y, halfW, barH, barH * 0.5);
    ctx.strokeStyle = 'rgba(116, 242, 255, 0.5)';
    ctx.lineWidth = 0.95;
    ctx.stroke();

    drawShieldIcon(
      ctx,
      shX + 6.5,
      row2Y + barH * 0.5,
      isCompact ? 7 : 8,
      '#74f2ff',
      partner.shield > 0
    );
    ctx.font = `800 ${isCompact ? 8.2 : 9}px ${FONT_DISPLAY}`;
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      `${Math.max(0, Math.ceil(partner.shield))}/${partner.maxShield}`,
      shX + halfW - 3.5,
      row2Y + barH * 0.5 + 0.5
    );
  }

  return y + cardH;
}

function renderCoopWaitingBanner(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  bannerText: string,
  nowSec: number
): void {
  const trimmed = bannerText.trim();
  if (!trimmed) return;

  const isCompact = height < 500 || width < 820;
  const dotCount = (Math.floor(nowSec * 2.6) % 3) + 1;
  const dots = '.'.repeat(dotCount);
  const fullText = `⏳ ${trimmed}${dots}`;
  const pulse = 0.5 + 0.5 * Math.sin(nowSec * 4.5);

  ctx.save();
  ctx.font = `900 ${isCompact ? 12.5 : 14}px ${FONT_SANS}`;
  const measuredW = ctx.measureText(`⏳ ${trimmed}...`).width;
  const pillW = clamp(Math.ceil(measuredW + (isCompact ? 34 : 44)), 176, Math.max(200, width - 32));
  const pillH = isCompact ? 34 : 40;
  const px = (width - pillW) * 0.5;
  const py = clamp(height * 0.2, isCompact ? 68 : 84, 152);

  // Sleek translucent dark glass pill with subtle breathing cyan-gold glow
  ctx.shadowColor = `rgba(72, 245, 255, ${(0.28 + pulse * 0.2).toFixed(3)})`;
  ctx.shadowBlur = 14 + pulse * 6;
  drawPill(
    ctx,
    px,
    py,
    pillW,
    pillH,
    'rgba(12, 8, 28, 0.84)',
    pulse > 0.5 ? '#48f5ff' : '#ffd166',
    1.7
  );
  ctx.shadowBlur = 0;

  // Inner subtle top highlight sheen
  ctx.save();
  roundRectPath(ctx, px, py, pillW, pillH, pillH * 0.5);
  ctx.clip();
  const sheen = ctx.createLinearGradient(px, py, px, py + pillH);
  sheen.addColorStop(0, 'rgba(72, 245, 255, 0.16)');
  sheen.addColorStop(0.5, 'rgba(255, 209, 102, 0.04)');
  sheen.addColorStop(1, 'rgba(12, 8, 28, 0)');
  ctx.fillStyle = sheen;
  ctx.fillRect(px, py, pillW, pillH);
  ctx.restore();

  // Pulsing status orb indicators flanking text
  const orbR = 2.6 + pulse * 0.8;
  ctx.fillStyle = '#48f5ff';
  ctx.globalAlpha = 0.75 + pulse * 0.25;
  ctx.beginPath();
  ctx.arc(px + 14, py + pillH * 0.5, orbR, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#ffd166';
  ctx.beginPath();
  ctx.arc(px + pillW - 14, py + pillH * 0.5, orbR, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;

  ctx.fillStyle = '#f4faff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(fullText, width * 0.5, py + pillH * 0.5 + 0.5, pillW - 40);

  ctx.restore();
}

function renderStyleRankBadge(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  statusRect: { panelX: number; panelY: number; panelW: number; panelH: number },
  rightLimitX: number,
  player: PlayerState,
  nowSec: number
): { rightX: number; bottomY: number } | null {
  const rank = getStyleRank(player.styleEnergy);
  if (rank === 'NONE') return null;

  const isCompact = height < 500 || width < 820;
  const isS = rank === 'S';
  const radius = isCompact ? 20 : 25;
  const gap = isCompact ? 8 : 12;
  const panelRight = statusRect.panelX + statusRect.panelW;
  const cx = panelRight + gap + radius;
  if (cx + radius > rightLimitX + 6) return null;

  const cy = statusRect.panelY + radius + (isCompact ? 6 : 8);
  const progress = getStyleTierProgress(player.styleEnergy);
  const inCruise = Boolean(player.styleInCruise);

  // Elastic pop-in scale animation driven by player.stylePopTimer
  const popTimer = Math.max(0, player.stylePopTimer ?? 0);
  const popDur = isS ? 0.52 : 0.42;
  const popT = clamp(popTimer / popDur, 0, 1);
  const popScale = popT > 0 ? 1 + Math.sin(popT * Math.PI) * 0.28 : 1;

  const pulse = 0.5 + 0.5 * Math.sin(nowSec * (isS ? 7.2 : 4.6));
  const cruisePulse = 0.5 + 0.5 * Math.sin(nowSec * 3.4);

  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(popScale, popScale);

  // Outer aura / S-Rank rotating 4-point starburst glow behind circle
  if (isS) {
    ctx.save();
    const haloR = radius * (1.42 + 0.08 * pulse);
    const haloGrad = ctx.createRadialGradient(0, 0, radius * 0.5, 0, 0, haloR);
    haloGrad.addColorStop(0, `rgba(255, 209, 102, ${0.34 + 0.14 * pulse})`);
    haloGrad.addColorStop(0.6, `rgba(255, 159, 67, ${0.14 + 0.08 * pulse})`);
    haloGrad.addColorStop(1, 'rgba(255, 159, 67, 0)');
    ctx.fillStyle = haloGrad;
    ctx.beginPath();
    ctx.arc(0, 0, haloR, 0, Math.PI * 2);
    ctx.fill();

    // Primary rotating 4-point starburst
    ctx.rotate(nowSec * 0.85);
    const starOuter = radius * (1.36 + 0.07 * pulse);
    const starInner = radius * 0.54;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const r = i % 2 === 0 ? starOuter : starInner;
      const a = (i * Math.PI) / 4;
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = `rgba(255, 214, 112, ${0.24 + 0.12 * pulse})`;
    ctx.fill();

    // Secondary counter-rotating subtle 4-point cross
    ctx.rotate(-nowSec * 1.4 + Math.PI / 4);
    const star2Outer = radius * (1.2 + 0.05 * pulse);
    const star2Inner = radius * 0.48;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const r = i % 2 === 0 ? star2Outer : star2Inner;
      const a = (i * Math.PI) / 4;
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = `rgba(255, 175, 80, ${0.16 + 0.08 * pulse})`;
    ctx.fill();
    ctx.restore();
  } else {
    const auraR = radius * 1.24;
    const auraGrad = ctx.createRadialGradient(0, 0, radius * 0.65, 0, 0, auraR);
    auraGrad.addColorStop(0, `rgba(72, 245, 255, ${0.2 + 0.07 * pulse})`);
    auraGrad.addColorStop(1, 'rgba(72, 245, 255, 0)');
    ctx.fillStyle = auraGrad;
    ctx.beginPath();
    ctx.arc(0, 0, auraR, 0, Math.PI * 2);
    ctx.fill();
  }

  // Dark translucent core circle
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(14, 10, 28, 0.84)';
  ctx.fill();

  const coreGrad = ctx.createRadialGradient(0, -radius * 0.2, 2, 0, 0, radius);
  if (isS) {
    coreGrad.addColorStop(0, 'rgba(255, 209, 102, 0.22)');
    coreGrad.addColorStop(1, 'rgba(255, 159, 67, 0.04)');
  } else {
    coreGrad.addColorStop(0, 'rgba(72, 245, 255, 0.16)');
    coreGrad.addColorStop(1, 'rgba(72, 245, 255, 0.03)');
  }
  ctx.fillStyle = coreGrad;
  ctx.fill();

  // Base ring track
  const ringWidth = isCompact ? 2.8 : 3.4;
  const ringR = radius - 1;
  ctx.beginPath();
  ctx.arc(0, 0, ringR, 0, Math.PI * 2);
  ctx.strokeStyle = isS
    ? 'rgba(255, 209, 102, 0.2)'
    : 'rgba(72, 245, 255, 0.2)';
  ctx.lineWidth = ringWidth;
  ctx.stroke();

  // Outer circular energy progress ring
  const startAngle = -Math.PI / 2;
  const sweep = Math.max(0.08, progress) * Math.PI * 2;
  const endAngle = startAngle + sweep;

  ctx.save();
  const ringGrad = ctx.createLinearGradient(-radius, -radius, radius, radius);
  if (isS) {
    ringGrad.addColorStop(0, '#fff3b0');
    ringGrad.addColorStop(0.45, '#ffd166');
    ringGrad.addColorStop(1, '#ff9f43');
    ctx.shadowColor = '#ffd166';
    ctx.shadowBlur = 7 + pulse * 6;
  } else {
    ringGrad.addColorStop(0, '#48f5ff');
    ringGrad.addColorStop(0.7, '#7cf7ff');
    ringGrad.addColorStop(1, '#ffd166');
    ctx.shadowColor = '#48f5ff';
    ctx.shadowBlur = 6 + pulse * 3;
  }
  ctx.beginPath();
  ctx.arc(0, 0, ringR, startAngle, endAngle);
  ctx.strokeStyle = ringGrad;
  ctx.lineWidth = isS ? ringWidth + 0.4 * pulse : ringWidth;
  ctx.lineCap = 'round';
  ctx.stroke();

  // Glowing golden tip spark at the progress arc head
  const tipX = Math.cos(endAngle) * ringR;
  const tipY = Math.sin(endAngle) * ringR;
  ctx.beginPath();
  ctx.arc(tipX, tipY, isCompact ? 2.1 : 2.5, 0, Math.PI * 2);
  ctx.fillStyle = isS ? '#fff9d6' : '#ffd166';
  ctx.shadowColor = '#ffd166';
  ctx.shadowBlur = 8;
  ctx.fill();
  ctx.restore();

  // Cruise state: gentle steady cyan/gold shimmer gliding around the ring
  if (inCruise) {
    ctx.save();
    const shimmerAngle = nowSec * 1.9;
    ctx.beginPath();
    ctx.arc(0, 0, ringR, shimmerAngle, shimmerAngle + 0.72);
    ctx.strokeStyle = isS
      ? `rgba(255, 249, 214, ${0.55 + 0.35 * cruisePulse})`
      : `rgba(200, 253, 255, ${0.5 + 0.35 * cruisePulse})`;
    ctx.lineWidth = isCompact ? 2.2 : 2.6;
    ctx.lineCap = 'round';
    ctx.shadowColor = isS ? '#ffd166' : '#48f5ff';
    ctx.shadowBlur = 6;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, ringR, shimmerAngle + Math.PI, shimmerAngle + Math.PI + 0.38);
    ctx.strokeStyle = `rgba(255, 209, 102, ${0.35 + 0.25 * cruisePulse})`;
    ctx.lineWidth = isCompact ? 1.6 : 2.0;
    ctx.stroke();
    ctx.restore();
  }

  // Center glowing italic bold rank letter ('A' / 'S') + desktop sub-label
  const showSubLabel = !isCompact;
  const letterY = showSubLabel ? -3.5 : 0.5;
  const letterScale = isS ? 1 + 0.04 * pulse : 1;

  ctx.save();
  ctx.translate(0, letterY);
  ctx.scale(letterScale, letterScale);
  ctx.font = `italic 900 ${isCompact ? 18 : 21}px ${FONT_DISPLAY}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const textGrad = ctx.createLinearGradient(0, -11, 0, 11);
  if (isS) {
    textGrad.addColorStop(0, '#fffdf0');
    textGrad.addColorStop(0.5, '#ffd166');
    textGrad.addColorStop(1, '#ff9f43');
    ctx.shadowColor = '#ff9f43';
    ctx.shadowBlur = 9 + pulse * 5;
  } else {
    textGrad.addColorStop(0, '#ffffff');
    textGrad.addColorStop(0.55, '#8af8ff');
    textGrad.addColorStop(1, '#48f5ff');
    ctx.shadowColor = '#48f5ff';
    ctx.shadowBlur = 8;
  }
  ctx.fillStyle = textGrad;
  ctx.fillText(rank, -0.5, 0);
  ctx.restore();

  if (showSubLabel) {
    ctx.font = `800 8.5px ${FONT_SANS}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = isS ? '#ffe69c' : '#a8f8ff';
    ctx.fillText(isS ? '超新星' : '星流', 0, 12.5, radius * 1.55);
  }

  ctx.restore();

  let bottomY = cy + radius;

  // 0.85s fading source tag directly underneath the badge
  const tagTimer = player.styleTagTimer ?? 0;
  const tagText = player.styleTagText?.trim() ?? '';
  if (tagTimer > 0 && tagText.length > 0) {
    const tagAlpha = clamp(tagTimer / 0.28, 0, 1);
    const enterFrac = clamp((0.85 - tagTimer) / 0.12, 0, 1);
    const slideY = (1 - enterFrac) * 3;
    const tagFontSize = isCompact ? 9.5 : 10.5;
    const tagH = isCompact ? 15 : 17;

    ctx.save();
    ctx.globalAlpha = tagAlpha;
    ctx.font = `800 ${tagFontSize}px ${FONT_SANS}`;
    const rawW = Math.ceil(ctx.measureText(tagText).width + (isCompact ? 10 : 12));
    const maxAvailW = Math.max(36, rightLimitX - (panelRight + 4));
    const tagW = clamp(rawW, 36, Math.min(isCompact ? 86 : 104, maxAvailW));
    let tagX = cx - tagW * 0.5;
    tagX = Math.max(panelRight + 4, tagX);
    if (tagX + tagW > rightLimitX) {
      tagX = Math.max(panelRight + 4, rightLimitX - tagW);
    }
    const tagY = cy + radius + (isCompact ? 4 : 5) + slideY;

    drawPill(
      ctx,
      tagX,
      tagY,
      tagW,
      tagH,
      'rgba(14, 10, 28, 0.84)',
      isS ? 'rgba(255, 209, 102, 0.72)' : 'rgba(72, 245, 255, 0.68)',
      1.1
    );
    ctx.fillStyle = isS ? '#fff3c4' : '#d8fcff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(tagText, tagX + tagW * 0.5, tagY + tagH * 0.5 + 0.5, tagW - 8);
    ctx.restore();

    bottomY = Math.max(bottomY, tagY + tagH);
  }

  return { rightX: cx + radius + 5, bottomY };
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
  player: PlayerState,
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

  // 1B. Active Star Cluster Event Tracker Pill (Bounty Trial OR nearby Shielded Vault)
  if (level.clusterEvents && level.clusterEvents.length > 0) {
    let activeTracker: ClusterEventState | null = null;
    for (const ev of level.clusterEvents) {
      if (ev.kind === 'bounty' && ev.state === 'active') {
        activeTracker = ev;
        break;
      }
    }
    if (!activeTracker) {
      let bestDist = 620;
      for (const ev of level.clusterEvents) {
        if (ev.kind !== 'vault' || ev.state !== 'active') continue;
        const coreP = level.planets.find((p) => p.id === ev.corePlanetId);
        const ex = coreP ? coreP.x : ev.x;
        const ey = coreP ? coreP.y : ev.y;
        const dist = Math.hypot(player.x - ex, player.y - ey);
        if (dist <= bestDist) {
          bestDist = dist;
          activeTracker = ev;
        }
      }
    }

    if (activeTracker) {
      let trackerText = '';
      let borderColor = '#ffd166';
      let textColor = '#fff4c2';
      let urgent = false;

      if (activeTracker.kind === 'bounty') {
        const remEnemies = activeTracker.targetEnemyIds
          ? activeTracker.targetEnemyIds.filter((id) =>
              level.enemies.some((e) => e.id === id && !e.dead)
            ).length
          : 0;
        trackerText = `⚔ 悬赏结界 · 剩余 ${remEnemies} 敌`;
        borderColor = '#ffd166';
        textColor = '#fff4c2';
      } else {
        const total =
          activeTracker.pylonsTotal ?? activeTracker.pylonEnemyIds?.length ?? 3;
        const remPylons = activeTracker.pylonEnemyIds
          ? activeTracker.pylonEnemyIds.filter((id) =>
              level.enemies.some((e) => e.id === id && !e.dead)
            ).length
          : total;
        trackerText = `⚡ 供能宝库 · 晶柱剩余 ${remPylons}/${total}`;
        borderColor = '#5cf2ff';
        textColor = '#d8fcff';
      }

      const tPulse = 0.5 + 0.5 * Math.sin(nowSec * (urgent ? 12 : 6.5));
      const fontSize = isCompact ? 10.5 : 12;
      ctx.font = `900 ${fontSize}px ${FONT_SANS}`;
      const maxPillW =
        availCenterW >= 168
          ? clamp(availCenterW, 168, 360)
          : clamp(width - 20, 180, 320);
      const pillW = clamp(Math.ceil(ctx.measureText(trackerText).width + 24), 148, maxPillW);
      const pillH = isCompact ? 24 : 27;
      const pillX =
        availCenterW >= 168
          ? leftOccupied + 8 + (availCenterW - pillW) * 0.5
          : cx - pillW * 0.5;

      ctx.save();
      ctx.shadowColor = borderColor;
      ctx.shadowBlur = 8 + tPulse * (urgent ? 8 : 5);
      drawPill(
        ctx,
        pillX,
        y,
        pillW,
        pillH,
        'rgba(16, 10, 32, 0.88)',
        borderColor,
        urgent ? 1.9 + tPulse * 0.4 : 1.55
      );
      ctx.restore();

      ctx.font = `900 ${fontSize}px ${FONT_SANS}`;
      ctx.fillStyle = textColor;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(trackerText, pillX + pillW * 0.5, y + pillH * 0.5 + 0.5, pillW - 14);

      y += pillH + 6;
    }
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
  clickRects?: ClickRect[],
  showKeyHint = false
): { x: number; y: number; size: number; bottomY: number; margin: number } {
  const isCompact = height < 500 || width < 820;
  const margin = isCompact ? 8 : 14;
  const btnSize = isCompact ? 38 : 40;
  const btnX = width - margin - btnSize;
  const btnY = isCompact ? 8 : 12;

  // Sleek translucent rounded-square button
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

  // Crisp vector ⏸ icon (shifted slightly up on desktop to accommodate Esc keycap)
  const barW = 4.2;
  const barH = showKeyHint ? 11.5 : 14;
  const gap = 5.2;
  const cx = btnX + btnSize * 0.5;
  const cy = btnY + btnSize * (showKeyHint ? 0.38 : 0.5);

  ctx.save();
  ctx.fillStyle = '#f5effa';
  roundRectPath(ctx, cx - gap * 0.5 - barW, cy - barH * 0.5, barW, barH, 2);
  ctx.fill();
  roundRectPath(ctx, cx + gap * 0.5, cy - barH * 0.5, barW, barH, 2);
  ctx.fill();

  if (showKeyHint) {
    ctx.font = `900 8.5px ${FONT_DISPLAY}`;
    ctx.fillStyle = 'rgba(215, 228, 255, 0.82)';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('ESC', cx, btnY + btnSize - 7.5);
  }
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

export interface ExpandedMinimapView {
  zoom: number;
  focusX: number | null;
  focusY: number | null;
  selectedCpId?: number | null;
  toastText?: string | null;
  hoveredId?: string | null;
}

let lastExpandedMinimapScale = 0.08;
let lastExpandedMinimapBounds = { minX: -2000, maxX: 2000, minY: -2000, maxY: 2000 };

export function getExpandedMinimapMetrics(): {
  scale: number;
  bounds: { minX: number; maxX: number; minY: number; maxY: number };
} {
  return { scale: lastExpandedMinimapScale, bounds: lastExpandedMinimapBounds };
}

function renderStarClusterMinimap(
  ctx: CanvasRenderingContext2D,
  mapRect: { x: number; y: number; w: number; h: number },
  level: LevelState,
  player: PlayerState,
  run: RunState,
  nowSec: number,
  clickRects?: ClickRect[],
  expanded = false,
  expandedView?: ExpandedMinimapView,
  showDesktopHint = false
): void {
  const { x: mapX, y: mapY, w: mapW, h: mapH } = mapRect;

  if (!expanded && clickRects) {
    clickRects.push({
      id: 'hud:minimap_open',
      x: mapX,
      y: mapY,
      w: mapW,
      h: mapH,
    });
  }

  drawPanel(
    ctx,
    mapX,
    mapY,
    mapW,
    mapH,
    expanded ? 14 : 10,
    expanded ? 'rgba(11, 7, 24, 0.94)' : 'rgba(14, 8, 28, 0.78)',
    expanded ? 'rgba(92, 242, 255, 0.48)' : 'rgba(245, 239, 250, 0.28)',
    expanded ? 1.8 : 1.5,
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
      if (
        poi.kind === 'shop' ||
        poi.kind === 'forge' ||
        poi.kind === 'vault' ||
        (poi.kind === 'bounty' && !poi.used) ||
        (poi.kind === 'sacrifice' && !poi.used)
      ) {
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

  const pad = expanded ? 18 : 9;
  const availW = mapW - pad * 2;
  const availH = mapH - pad * 2;
  const fitScale = Math.min(availW / (maxX - minX), availH / (maxY - minY));
  const zoom = expanded ? clamp(expandedView?.zoom ?? 2.5, 0.8, 5.0) : 1;
  const scale = fitScale * zoom;

  if (expanded) {
    lastExpandedMinimapScale = Math.max(0.005, scale);
    lastExpandedMinimapBounds = { minX, maxX, minY, maxY };
  }

  const worldCx =
    expanded && expandedView && expandedView.focusX !== null
      ? expandedView.focusX
      : expanded
        ? player.x
        : (minX + maxX) * 0.5;
  const worldCy =
    expanded && expandedView && expandedView.focusY !== null
      ? expandedView.focusY
      : expanded
        ? player.y
        : (minY + maxY) * 0.5;
  const plotCx = mapX + mapW * 0.5;
  const plotCy = mapY + mapH * 0.5;

  const toX = (wx: number): number => plotCx + (wx - worldCx) * scale;
  const toY = (wy: number): number => plotCy + (wy - worldCy) * scale;
  const iconScale = expanded ? clamp(1.35 + (zoom - 1) * 0.2, 1.35, 2.2) : 1;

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

  // 1A. Pulsing violet/crimson swirl rings for Anomaly Clusters
  if (level.clusterEvents && level.clusterEvents.length > 0) {
    ctx.save();
    for (const ev of level.clusterEvents) {
      if (ev.kind !== 'anomaly_pulse' && ev.kind !== 'anomaly_double_elite') continue;
      const coreP = planetById.get(ev.corePlanetId);
      const ax = toX(coreP ? coreP.x : ev.x);
      const ay = toY(coreP ? coreP.y : ev.y);
      const coreR = coreP
        ? Math.max(
            3.2,
            (coreP.shape === 'rounded_box'
              ? Math.max(coreP.halfW, coreP.halfH)
              : coreP.radius) * scale
          )
        : 4.5;
      const isDouble = ev.kind === 'anomaly_double_elite';
      const primary = isDouble ? '#ff4757' : '#c77dff';
      const secondary = isDouble ? '#e056fd' : '#5cf2ff';
      const aPulse = 0.5 + 0.5 * Math.sin(nowSec * (isDouble ? 7.2 : 5.4) + ev.id);
      const ringR = coreR + 3.2 + aPulse * 1.8;

      ctx.save();
      ctx.translate(ax, ay);
      ctx.rotate(nowSec * (isDouble ? 2.4 : -1.8) + ev.id);

      // Soft pulsing anomaly halo
      ctx.beginPath();
      ctx.arc(0, 0, ringR + 1.2, 0, Math.PI * 2);
      ctx.strokeStyle = primary;
      ctx.globalAlpha = 0.28 + aPulse * 0.25;
      ctx.lineWidth = 2.0;
      ctx.stroke();

      // Twin opposing swirl arcs
      ctx.lineCap = 'round';
      ctx.globalAlpha = 0.85;
      ctx.lineWidth = 1.35;
      ctx.strokeStyle = primary;
      ctx.beginPath();
      ctx.arc(0, 0, ringR, 0, Math.PI * 0.72);
      ctx.stroke();

      ctx.strokeStyle = secondary;
      ctx.beginPath();
      ctx.arc(0, 0, ringR, Math.PI, Math.PI * 1.72);
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }

  // 1B. Crisp red enemy indicators (regular first, elites on top — strictly before POIs & player!)
  if (livingEnemies.length > 0) {
    const minPlotX = mapX + 4;
    const maxPlotX = mapX + mapW - 4;
    const minPlotY = mapY + 4;
    const maxPlotY = mapY + mapH - 4;

    // Regular enemies: crisp bright red dots (#ff4757)
    ctx.save();
    for (const e of livingEnemies) {
      if (e.tier === 'elite') continue;
      const ex = expanded ? toX(e.x) : clamp(toX(e.x), minPlotX, maxPlotX);
      const ey = expanded ? toY(e.y) : clamp(toY(e.y), minPlotY, maxPlotY);

      ctx.beginPath();
      ctx.arc(ex, ey, 1.8 * iconScale, 0, Math.PI * 2);
      ctx.fillStyle = '#ff4757';
      ctx.fill();
    }

    // Elite enemies: glowing crimson (#ff2e4c) with crisp white-pink core
    const elitePulse = 0.5 + 0.5 * Math.sin(nowSec * 7.5);
    for (const e of livingEnemies) {
      if (e.tier !== 'elite') continue;
      const ex = expanded ? toX(e.x) : clamp(toX(e.x), minPlotX, maxPlotX);
      const ey = expanded ? toY(e.y) : clamp(toY(e.y), minPlotY, maxPlotY);

      ctx.beginPath();
      ctx.arc(ex, ey, (4.1 + elitePulse * 1.4) * iconScale, 0, Math.PI * 2);
      ctx.strokeStyle = '#ff2e4c';
      ctx.globalAlpha = 0.35 + 0.45 * (1 - elitePulse);
      ctx.lineWidth = 1.05 * iconScale;
      ctx.stroke();

      ctx.globalAlpha = 1;
      ctx.beginPath();
      ctx.arc(ex, ey, 2.8 * iconScale, 0, Math.PI * 2);
      ctx.fillStyle = '#ff2e4c';
      ctx.fill();

      ctx.beginPath();
      ctx.arc(ex, ey, 1.15 * iconScale, 0, Math.PI * 2);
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
    ctx.arc(mx, my, (5.4 + mPulse * 2.4) * iconScale, 0, Math.PI * 2);
    ctx.strokeStyle = starColor;
    ctx.globalAlpha = 0.35 + 0.55 * (1 - mPulse);
    ctx.lineWidth = 1.25 * iconScale;
    ctx.stroke();
    ctx.restore();

    drawStarIcon(
      ctx,
      mx,
      my,
      (4.3 + mPulse * 0.75) * iconScale,
      (1.95 + mPulse * 0.25) * iconScale,
      5,
      starColor
    );
  };

  if (level.monster.bossFreeFloat || level.monster.planetId === -1) {
    drawMonsterMinimapStar(
      expanded ? toX(level.monster.x) : clamp(toX(level.monster.x), mapX + 6, mapX + mapW - 6),
      expanded ? toY(level.monster.y) : clamp(toY(level.monster.y), mapY + 6, mapY + mapH - 6)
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

  // 2B. Interactive POIs (scaled cleanly with iconScale when expanded!)
  if (level.pois && level.pois.length > 0) {
    for (const poi of level.pois) {
      const mx = toX(poi.x);
      const my = toY(poi.y);
      const pulse = 0.5 + 0.5 * Math.sin(nowSec * 6.5 + poi.id * 1.7);

      ctx.save();
      ctx.translate(mx, my);
      if (iconScale !== 1) ctx.scale(iconScale, iconScale);
      ctx.translate(-mx, -my);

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
      } else if (poi.kind === 'forge') {
        // Glowing fiery-orange anvil/square (#ff9f43) with crisp white core
        ctx.save();
        ctx.translate(mx, my);

        ctx.beginPath();
        ctx.arc(0, 0, 5.2 + pulse * 1.8, 0, Math.PI * 2);
        ctx.strokeStyle = '#ff9f43';
        ctx.globalAlpha = 0.34 + 0.45 * (1 - pulse);
        ctx.lineWidth = 1.15;
        ctx.stroke();

        ctx.globalAlpha = 1;
        roundRectPath(ctx, -3.4, -3.4, 6.8, 6.8, 1.5);
        ctx.fillStyle = '#ff9f43';
        ctx.fill();
        ctx.strokeStyle = '#ffd166';
        ctx.lineWidth = 1.25;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(0, 0, 1.45, 0, Math.PI * 2);
        ctx.fillStyle = '#ffffff';
        ctx.fill();
        ctx.restore();
      } else if (poi.kind === 'vault') {
        // Cyan shielded hexagon (#5cf2ff) with pulsing shield ring (gold once unlocked!)
        const unlocked = poi.used;
        const hexCol = unlocked ? '#ffd166' : '#5cf2ff';
        ctx.save();
        ctx.translate(mx, my);

        if (!unlocked) {
          ctx.beginPath();
          ctx.arc(0, 0, 5.4 + pulse * 2.0, 0, Math.PI * 2);
          ctx.strokeStyle = '#5cf2ff';
          ctx.globalAlpha = 0.36 + 0.48 * (1 - pulse);
          ctx.lineWidth = 1.2;
          ctx.stroke();
        }

        ctx.globalAlpha = 1;
        ctx.beginPath();
        for (let hi = 0; hi < 6; hi++) {
          const ha = Math.PI / 6 + (hi * Math.PI * 2) / 6;
          const hx = Math.cos(ha) * 3.8;
          const hy = Math.sin(ha) * 3.8;
          if (hi === 0) ctx.moveTo(hx, hy);
          else ctx.lineTo(hx, hy);
        }
        ctx.closePath();
        ctx.fillStyle = unlocked ? '#ffd166' : '#10293d';
        ctx.fill();
        ctx.strokeStyle = hexCol;
        ctx.lineWidth = 1.45;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(0, 0, 1.3, 0, Math.PI * 2);
        ctx.fillStyle = unlocked ? '#fff9db' : '#ffffff';
        ctx.fill();
        ctx.restore();
      } else if (poi.kind === 'bounty' && !poi.used) {
        // Golden 4-point trial crest (#ffd166) with pulse
        ctx.save();
        ctx.translate(mx, my);

        ctx.beginPath();
        ctx.arc(0, 0, 5.2 + pulse * 2.0, 0, Math.PI * 2);
        ctx.strokeStyle = '#ffd166';
        ctx.globalAlpha = 0.36 + 0.48 * (1 - pulse);
        ctx.lineWidth = 1.15;
        ctx.stroke();
        ctx.restore();

        drawStarIcon(ctx, mx, my, 4.7 + pulse * 0.7, 1.85, 4, '#ffd166');
      }
      ctx.restore();
    }
  }

  // 3. Player dot: crisp white dot with accent ring
  const px = expanded ? toX(player.x) : clamp(toX(player.x), mapX + 6, mapX + mapW - 6);
  const py = expanded ? toY(player.y) : clamp(toY(player.y), mapY + 6, mapY + mapH - 6);
  const char = getCharacter(run.characterId);
  const pPulse = 0.5 + 0.5 * Math.sin(nowSec * 8);

  ctx.save();
  ctx.translate(px, py);
  if (iconScale !== 1) ctx.scale(iconScale, iconScale);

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

  // 4. Co-op Teammate dot: glowing #48f5ff cyan diamond with white border (or flashing SOS ring when downed)
  if (level.coopPartner && !level.coopPartner.player.eaten) {
    const partner = level.coopPartner;
    const tx = expanded ? toX(partner.player.x) : clamp(toX(partner.player.x), mapX + 6, mapX + mapW - 6);
    const ty = expanded ? toY(partner.player.y) : clamp(toY(partner.player.y), mapY + 6, mapY + mapH - 6);
    const isPartnerDowned = Boolean(partner.downed || partner.player.downed);
    const tPulse = 0.5 + 0.5 * Math.sin(nowSec * (isPartnerDowned ? 12 : 7));

    ctx.save();
    ctx.translate(tx, ty);
    if (iconScale !== 1) ctx.scale(iconScale, iconScale);
    if (isPartnerDowned) {
      // Flashing crimson/gold SOS pulsing halo ring
      ctx.beginPath();
      ctx.arc(0, 0, 5.2 + tPulse * 3.0, 0, Math.PI * 2);
      ctx.strokeStyle = tPulse > 0.5 ? '#ff4757' : '#ffd166';
      ctx.globalAlpha = 0.55 + 0.45 * (1 - tPulse);
      ctx.lineWidth = 1.6;
      ctx.stroke();

      ctx.globalAlpha = 1;
      ctx.beginPath();
      ctx.moveTo(0, -4.1);
      ctx.lineTo(4.1, 0);
      ctx.lineTo(0, 4.1);
      ctx.lineTo(-4.1, 0);
      ctx.closePath();
      ctx.fillStyle = tPulse > 0.5 ? '#ffd166' : '#ff4757';
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.3;
      ctx.stroke();
    } else {
      // Distinct glowing cyan diamond with crisp white border
      ctx.beginPath();
      ctx.arc(0, 0, 4.6 + tPulse * 1.8, 0, Math.PI * 2);
      ctx.strokeStyle = '#48f5ff';
      ctx.globalAlpha = 0.38 + 0.44 * (1 - tPulse);
      ctx.lineWidth = 1.3;
      ctx.stroke();

      ctx.globalAlpha = 1;
      ctx.beginPath();
      ctx.moveTo(0, -3.8);
      ctx.lineTo(3.8, 0);
      ctx.lineTo(0, 3.8);
      ctx.lineTo(-3.8, 0);
      ctx.closePath();
      ctx.fillStyle = '#48f5ff';
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.3;
      ctx.stroke();
    }
    ctx.restore();
  }

  // Checkpoint Beacons (星标传送锚点: bright cyan-gold when activated, muted diamond when dormant)
  if (level.checkpoints && level.checkpoints.length > 0) {
    const cpPulse = 0.5 + 0.5 * Math.sin(nowSec * 5.2);
    for (const cp of level.checkpoints) {
      const cx = toX(cp.x);
      const cy = toY(cp.y);
      if (cx < mapX - 24 || cx > mapX + mapW + 24 || cy < mapY - 24 || cy > mapY + mapH + 24) {
        continue;
      }
      const tpId = `hud:minimap_tp:${cp.id}`;
      const isSelected = expanded && expandedView?.selectedCpId === cp.id;
      const isHovered = expanded && expandedView?.hoveredId === tpId;

      if (expanded && clickRects && cx >= mapX + 4 && cx <= mapX + mapW - 4 && cy >= mapY + 4 && cy <= mapY + mapH - 4) {
        const hitR = 20;
        clickRects.push({
          id: tpId,
          x: cx - hitR,
          y: cy - hitR,
          w: hitR * 2,
          h: hitR * 2,
        });
      }

      ctx.save();
      ctx.translate(cx, cy);
      const r = expanded ? (isSelected ? 8.8 : isHovered ? 7.8 : 6.6) : 3.6;

      if (cp.activated) {
        // Pulsing teleport halo ring (golden when selected!)
        ctx.beginPath();
        ctx.arc(
          0,
          0,
          r + (expanded ? (isSelected ? 7.5 : 4.5) + cpPulse * 3.5 : 2.0 + cpPulse * 1.4),
          0,
          Math.PI * 2
        );
        ctx.strokeStyle = isSelected || isHovered ? '#ffd166' : '#5cf2ff';
        ctx.globalAlpha = isSelected ? 0.96 : isHovered ? 0.9 : 0.45 + 0.35 * (1 - cpPulse);
        ctx.lineWidth = expanded ? (isSelected ? 2.6 : isHovered ? 2.1 : 1.6) : 1.1;
        ctx.stroke();

        ctx.globalAlpha = 1;
        ctx.beginPath();
        ctx.moveTo(0, -r);
        ctx.lineTo(r * 0.82, 0);
        ctx.lineTo(0, r);
        ctx.lineTo(-r * 0.82, 0);
        ctx.closePath();
        ctx.fillStyle = isSelected || isHovered ? '#ffd166' : '#5cf2ff';
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = expanded ? (isSelected ? 2.0 : 1.6) : 1.0;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(0, 0, r * 0.34, 0, Math.PI * 2);
        ctx.fillStyle = isSelected || isHovered ? '#ffffff' : '#ffd166';
        ctx.fill();
      } else {
        // Dormant / unactivated checkpoint outline
        ctx.beginPath();
        ctx.moveTo(0, -r * 0.85);
        ctx.lineTo(r * 0.72, 0);
        ctx.lineTo(0, r * 0.85);
        ctx.lineTo(-r * 0.72, 0);
        ctx.closePath();
        ctx.fillStyle = 'rgba(115, 138, 178, 0.55)';
        ctx.fill();
        ctx.strokeStyle = isHovered ? '#cbd5e1' : 'rgba(175, 196, 232, 0.75)';
        ctx.lineWidth = expanded ? 1.35 : 0.9;
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  // Restore outer card clip
  ctx.restore();

  // In expanded fullscreen mode, draw crisp readable labels next to POIs, Checkpoints & Start/End markers
  if (expanded) {
    ctx.save();
    roundRectPath(ctx, mapX + 2, mapY + 2, mapW - 4, mapH - 4, 12);
    ctx.clip();
    const labelFont = mapW < 520 ? 10 : 12;
    ctx.font = `800 ${labelFont}px ${FONT_SANS}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';

    const drawMapTag = (tx: number, ty: number, text: string, color: string, borderColor?: string) => {
      if (tx < mapX - 30 || tx > mapX + mapW + 30 || ty < mapY - 20 || ty > mapY + mapH + 20) {
        return;
      }
      ctx.fillStyle = 'rgba(10, 6, 22, 0.88)';
      const tw = ctx.measureText(text).width + 12;
      const th = labelFont + 5;
      roundRectPath(ctx, tx - tw / 2, ty - 1, tw, th, 4);
      ctx.fill();
      if (borderColor) {
        ctx.strokeStyle = borderColor;
        ctx.lineWidth = 1.1;
        ctx.stroke();
      }
      ctx.fillStyle = color;
      ctx.fillText(text, tx, ty + 1.5);
    };

    if (level.pois) {
      for (const poi of level.pois) {
        if (poi.kind === 'sacrifice' && poi.used) continue;
        if (poi.kind === 'bounty' && poi.used) continue;
        const pxPos = toX(poi.x);
        const pyPos = toY(poi.y) + 12;
        if (poi.kind === 'shop') drawMapTag(pxPos, pyPos, '商店', '#00f5d4');
        else if (poi.kind === 'sacrifice') drawMapTag(pxPos, pyPos, '祭坛', '#ff79c6');
        else if (poi.kind === 'forge') drawMapTag(pxPos, pyPos, poi.label || '锻造炉', '#ff9f43');
        else if (poi.kind === 'vault') drawMapTag(pxPos, pyPos, poi.used ? '宝库(已开)' : '供能宝库', '#5cf2ff');
        else if (poi.kind === 'bounty') drawMapTag(pxPos, pyPos, '悬赏试炼', '#ffd166');
      }
    }

    let selectedCpForConfirm: { cp: NonNullable<LevelState['checkpoints']>[number]; cx: number; cy: number } | null = null;
    if (level.checkpoints && level.checkpoints.length > 0) {
      for (const cp of level.checkpoints) {
        const cx = toX(cp.x);
        const cy = toY(cp.y);
        const isSelected = expandedView?.selectedCpId === cp.id && cp.activated;
        if (isSelected) {
          selectedCpForConfirm = { cp, cx, cy };
          continue;
        }
        const tagY = cy - (labelFont + 13);
        const isHovered = expandedView?.hoveredId === `hud:minimap_tp:${cp.id}`;
        if (cp.activated) {
          drawMapTag(
            cx,
            tagY,
            isHovered ? `◈ ${cp.label} · 点选` : `◈ ${cp.label}`,
            isHovered ? '#ffd166' : '#8ef6ff',
            isHovered ? '#ffd166' : 'rgba(92, 242, 255, 0.55)'
          );
        } else {
          drawMapTag(cx, tagY, `◇ ${cp.label}(未激活)`, 'rgba(175, 192, 220, 0.72)');
        }
      }
    }

    drawMapTag(
      toX(level.monster.x),
      toY(level.monster.y) + 14,
      level.monster.isBoss ? 'Boss' : '终点',
      '#e0aaff'
    );
    drawMapTag(px, py + 12, '当前位置', '#ffffff');
    if (level.coopPartner && !level.coopPartner.player.eaten) {
      const ptx = toX(level.coopPartner.player.x);
      const pty = toY(level.coopPartner.player.y);
      drawMapTag(
        ptx,
        pty + 12,
        level.coopPartner.downed ? '队友(倒地)' : level.coopPartner.label,
        level.coopPartner.downed ? '#ff6b81' : '#48f5ff'
      );
    }

    // Floating Teleport Confirm Button right above the selected checkpoint planet (two-step anti-misclick!)
    if (selectedCpForConfirm) {
      const { cp, cx, cy } = selectedCpForConfirm;
      if (cx >= mapX - 20 && cx <= mapX + mapW + 20 && cy >= mapY - 20 && cy <= mapY + mapH + 20) {
        const isHere = player.grounded && player.planetId === cp.planetId;
        const confirmId = `hud:minimap_tp_confirm:${cp.id}`;
        const confirmHovered = expandedView?.hoveredId === confirmId;
        const btnFont = mapW < 520 ? 11 : 13;
        const btnText = isHere ? `✓ 已在 ${cp.label}` : `⚡ 传送至 ${cp.label}`;
        ctx.font = `900 ${btnFont}px ${FONT_SANS}`;
        const btnW = Math.max(mapW < 520 ? 104 : 124, Math.ceil(ctx.measureText(btnText).width + 26));
        const btnH = mapW < 520 ? 28 : 34;
        const placeBelow = cy - 18 - btnH < mapY + 8;
        const btnX = clamp(cx - btnW * 0.5, mapX + 8, mapX + mapW - btnW - 8);
        const btnY = placeBelow
          ? clamp(cy + 18, mapY + 8, mapY + mapH - btnH - 8)
          : clamp(cy - 18 - btnH, mapY + 8, mapY + mapH - btnH - 8);

        // Pointer triangle connecting button to the selected checkpoint planet
        const caretX = clamp(cx, btnX + 14, btnX + btnW - 14);
        ctx.save();
        ctx.beginPath();
        if (placeBelow) {
          ctx.moveTo(caretX - 6, btnY + 1);
          ctx.lineTo(caretX, btnY - 6);
          ctx.lineTo(caretX + 6, btnY + 1);
        } else {
          ctx.moveTo(caretX - 6, btnY + btnH - 1);
          ctx.lineTo(caretX, btnY + btnH + 6);
          ctx.lineTo(caretX + 6, btnY + btnH - 1);
        }
        ctx.closePath();
        ctx.fillStyle = isHere
          ? '#5cf2ff'
          : confirmHovered
            ? '#ffffff'
            : '#ffd166';
        ctx.fill();

        if (!isHere) {
          ctx.shadowColor = confirmHovered ? '#ffffff' : '#ffd166';
          ctx.shadowBlur = confirmHovered ? 16 : 11;
        }
        drawPill(
          ctx,
          btnX,
          btnY,
          btnW,
          btnH,
          isHere
            ? 'rgba(18, 32, 48, 0.94)'
            : confirmHovered
              ? '#ffd166'
              : 'rgba(20, 14, 42, 0.96)',
          isHere ? '#5cf2ff' : confirmHovered ? '#ffffff' : '#ffd166',
          2.0
        );
        ctx.restore();

        ctx.font = `900 ${btnFont}px ${FONT_SANS}`;
        ctx.fillStyle = isHere ? '#b8f7ff' : confirmHovered ? '#140c24' : '#fff5c4';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(btnText, btnX + btnW * 0.5, btnY + btnH * 0.5 + 0.5, btnW - 12);

        if (!isHere && clickRects) {
          clickRects.push({
            id: confirmId,
            x: btnX,
            y: btnY,
            w: btnW,
            h: btnH,
          });
        }
      }
    }
    ctx.restore();
  } else {
    // Subtle corner expand icon hint (⤢) + desktop click/teleport hint on compact minimap
    ctx.save();
    if (showDesktopHint) {
      const hasCp = Boolean(level.checkpoints && level.checkpoints.length > 0);
      const hintTxt = hasCp ? '点击放大 · 传送' : '点击放大';
      ctx.font = `800 9px ${FONT_SANS}`;
      const tw = ctx.measureText(hintTxt).width + 10;
      const hx = mapX + 5;
      const hy = mapY + mapH - 17;
      roundRectPath(ctx, hx, hy, tw, 13, 4);
      ctx.fillStyle = 'rgba(10, 6, 22, 0.76)';
      ctx.fill();
      ctx.fillStyle = 'rgba(195, 228, 255, 0.82)';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(hintTxt, hx + 5, hy + 6.8);
    }
    const ex = mapX + mapW - 10;
    const ey = mapY + mapH - 10;
    ctx.strokeStyle = 'rgba(225, 236, 255, 0.55)';
    ctx.lineWidth = 1.35;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(ex - 2, ey + 4);
    ctx.lineTo(ex + 4, ey + 4);
    ctx.lineTo(ex + 4, ey - 2);
    ctx.moveTo(ex + 1, ey - 2);
    ctx.lineTo(ex + 4, ey - 2);
    ctx.moveTo(ex - 2, ey + 1);
    ctx.lineTo(ex - 2, ey + 4);
    ctx.stroke();
    ctx.restore();
  }
}

function renderExpandedMinimapOverlay(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  level: LevelState,
  player: PlayerState,
  run: RunState,
  nowSec: number,
  clickRects?: ClickRect[],
  expandedView?: ExpandedMinimapView
): void {
  const isCompact = width < 820 || height < 500;
  ctx.save();

  // Dark cosmic scrim across viewport
  ctx.fillStyle = 'rgba(6, 4, 18, 0.86)';
  ctx.fillRect(0, 0, width, height);

  if (clickRects) {
    clickRects.length = 0;
  }

  const padX = isCompact ? 10 : Math.max(24, Math.floor(width * 0.04));
  const padY = isCompact ? 8 : Math.max(18, Math.floor(height * 0.04));
  const frameX = padX;
  const frameY = padY;
  const frameW = Math.max(260, width - padX * 2);
  const frameH = Math.max(200, height - padY * 2);

  drawPanel(
    ctx,
    frameX,
    frameY,
    frameW,
    frameH,
    isCompact ? 14 : 20,
    'rgba(15, 9, 32, 0.96)',
    '#5cf2ff',
    2,
    true
  );

  // Header strip
  const headH = isCompact ? 36 : 48;
  const stageCode = `${level.sectorIndex + 1}-${level.stageIndex + 1}`;
  const aliveCount = level.enemies ? level.enemies.filter((e) => !e.dead).length : 0;
  const curZoom = clamp(expandedView?.zoom ?? 2.5, 0.8, 5.0);

  ctx.font = `900 ${isCompact ? 14 : 20}px ${FONT_SANS}`;
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(
    `✦ 星系全图 · 第 ${stageCode} 关`,
    frameX + (isCompact ? 12 : 20),
    frameY + headH / 2 + 0.5
  );

  // Dedicated Close button — ONLY clicking this button (or Esc) closes the fullscreen map!
  const closeW = isCompact ? 74 : 96;
  const closeH = isCompact ? 26 : 32;
  const closeX = frameX + frameW - (isCompact ? 10 : 18) - closeW;
  const closeY = frameY + (headH - closeH) / 2;
  drawPill(ctx, closeX, closeY, closeW, closeH, 'rgba(255, 71, 87, 0.24)', '#ff6b81', 1.6);
  ctx.font = `900 ${isCompact ? 11.5 : 13.5}px ${FONT_SANS}`;
  ctx.fillStyle = '#ffe5e9';
  ctx.textAlign = 'center';
  ctx.fillText('关闭 ✕', closeX + closeW / 2, closeY + closeH / 2 + 0.5);

  const hasCheckpoints = Boolean(level.checkpoints && level.checkpoints.length > 0);
  ctx.font = `800 ${isCompact ? 10 : 12.5}px ${FONT_SANS}`;
  ctx.fillStyle = '#ffd166';
  ctx.textAlign = 'right';
  ctx.fillText(
    isCompact
      ? hasCheckpoints
        ? `剩余 ${aliveCount} 敌 · 点选 ◈ 锚点传送`
        : `剩余 ${aliveCount} 敌 · 拖动/双指缩放`
      : hasCheckpoints
        ? `剩余敌人 ${aliveCount}  ·  拖动平移 · 滚轮缩放 · 点选 ◈ 锚点传送`
        : `剩余敌人 ${aliveCount}  ·  拖动平移 · 滚轮缩放`,
    closeX - (isCompact ? 10 : 16),
    frameY + headH / 2 + 0.5,
    Math.max(80, closeX - frameX - 180)
  );

  // Bottom legend strip
  const legendH = isCompact ? 24 : 32;
  const legendY = frameY + frameH - legendH - (isCompact ? 4 : 8);
  const innerPad = isCompact ? 8 : 14;
  const bigMapRect = {
    x: frameX + innerPad,
    y: frameY + headH + 2,
    w: frameW - innerPad * 2,
    h: Math.max(100, legendY - (frameY + headH + 6)),
  };

  renderStarClusterMinimap(
    ctx,
    bigMapRect,
    level,
    player,
    run,
    nowSec,
    clickRects,
    true,
    expandedView
  );

  // Push Close button rect AFTER map checkpoint rects so Close always has top hit priority
  if (clickRects) {
    clickRects.push({ id: 'hud:minimap_close', x: closeX, y: closeY, w: closeW, h: closeH });
  }

  // Toast banner inside top of expanded map (e.g. unactivated checkpoint or bounty barrier guard)
  if (expandedView?.toastText) {
    ctx.save();
    ctx.font = `900 ${isCompact ? 11 : 13}px ${FONT_SANS}`;
    const tw = Math.min(bigMapRect.w - 24, ctx.measureText(expandedView.toastText).width + 26);
    const th = isCompact ? 26 : 30;
    const tx = bigMapRect.x + (bigMapRect.w - tw) / 2;
    const ty = bigMapRect.y + (isCompact ? 8 : 12);
    drawPill(ctx, tx, ty, tw, th, 'rgba(26, 12, 42, 0.94)', '#ffd166', 1.6);
    ctx.fillStyle = '#fff3b0';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(expandedView.toastText, tx + tw / 2, ty + th / 2 + 0.5, tw - 16);
    ctx.restore();
  }

  // Floating Zoom & Re-Center Controls inside bottom-right of map viewport
  const btnH = isCompact ? 28 : 34;
  const zoomBtnW = isCompact ? 32 : 38;
  const centerBtnW = isCompact ? 62 : 76;
  const btnGap = isCompact ? 6 : 8;
  const ctrlY = bigMapRect.y + bigMapRect.h - btnH - (isCompact ? 8 : 12);
  const zoomInX = bigMapRect.x + bigMapRect.w - (isCompact ? 8 : 12) - zoomBtnW;
  const zoomOutX = zoomInX - btnGap - zoomBtnW;
  const centerX = zoomOutX - btnGap - centerBtnW;

  const drawCtrlBtn = (id: string, bx: number, bw: number, label: string, accent: string) => {
    if (clickRects) {
      clickRects.push({ id, x: bx, y: ctrlY, w: bw, h: btnH });
    }
    drawPill(ctx, bx, ctrlY, bw, btnH, 'rgba(14, 9, 30, 0.9)', accent, 1.5);
    ctx.font = `900 ${isCompact ? 11.5 : 13.5}px ${FONT_SANS}`;
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, bx + bw / 2, ctrlY + btnH / 2 + 0.5, bw - 6);
  };

  drawCtrlBtn('hud:minimap_center', centerX, centerBtnW, `⌖ ${curZoom.toFixed(1)}×`, '#ffd166');
  drawCtrlBtn('hud:minimap_zoom_out', zoomOutX, zoomBtnW, '－', '#5cf2ff');
  drawCtrlBtn('hud:minimap_zoom_in', zoomInX, zoomBtnW, '＋', '#5cf2ff');

  // Crisp color legend at bottom
  const legendItems: Array<{ color: string; label: string }> = [
    { color: '#ffffff', label: '自己' },
    { color: '#5cf2ff', label: '传送点(可点)' },
    { color: '#c77dff', label: '终点' },
    { color: '#ff4757', label: '敌怪' },
    { color: '#00f5d4', label: '商店' },
    { color: '#ff9f43', label: '锻造炉' },
    { color: '#ffd166', label: '悬赏' },
    { color: '#38ef7d', label: '弹簧' },
  ];
  if (level.coopPartner) {
    legendItems.push({ color: '#48f5ff', label: '队友' });
  }

  ctx.font = `800 ${isCompact ? 9.5 : 12}px ${FONT_SANS}`;
  const itemGap = isCompact ? 10 : 18;
  let totalLegendW = 0;
  const itemWidths = legendItems.map((it) => ctx.measureText(it.label).width + (isCompact ? 12 : 16));
  for (let i = 0; i < itemWidths.length; i++) {
    totalLegendW += itemWidths[i] + (i > 0 ? itemGap : 0);
  }
  let lx = Math.max(frameX + 12, frameX + (frameW - totalLegendW) / 2);
  const ly = legendY + legendH / 2;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  for (let i = 0; i < legendItems.length; i++) {
    const it = legendItems[i];
    if (lx + itemWidths[i] > frameX + frameW - 10) break;
    ctx.beginPath();
    ctx.arc(lx + 4, ly, isCompact ? 3.2 : 4, 0, Math.PI * 2);
    ctx.fillStyle = it.color;
    ctx.fill();
    ctx.fillStyle = '#dfe8ff';
    ctx.fillText(it.label, lx + (isCompact ? 10 : 12), ly + 0.5);
    lx += itemWidths[i] + itemGap;
  }

  ctx.restore();
}

// ============================================================================
// Desktop / Web Tactical Dock (Primary + Off-Hand Weapons & Skill Cooldown)
// ============================================================================

function drawTacticalSkillIcon(
  ctx: CanvasRenderingContext2D,
  skillId: TacticalSkillId,
  cx: number,
  cy: number,
  r: number,
  accent: string,
  nowSec: number
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (skillId === 'phase_evade') {
    // Sweeping twin wind-dash chevrons
    ctx.strokeStyle = '#140c24';
    ctx.lineWidth = 4.6;
    ctx.beginPath();
    ctx.moveTo(-r * 0.62, -r * 0.45);
    ctx.lineTo(-r * 0.05, 0);
    ctx.lineTo(-r * 0.62, r * 0.45);
    ctx.moveTo(-r * 0.05, -r * 0.52);
    ctx.lineTo(r * 0.6, 0);
    ctx.lineTo(-r * 0.05, r * 0.52);
    ctx.stroke();

    ctx.strokeStyle = accent;
    ctx.lineWidth = 2.4;
    ctx.stroke();

    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.46);
    ctx.lineTo(r * 0.54, 0);
    ctx.lineTo(0, r * 0.46);
    ctx.stroke();
  } else if (skillId === 'phantom_slash') {
    // 360-degree twin crescent blade ring
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.68, -2.5, 0.35);
    ctx.strokeStyle = accent;
    ctx.lineWidth = 3.2;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, r * 0.68, 0.65, 3.5);
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 2.6;
    ctx.stroke();

    drawStarIcon(ctx, 0, 0, r * 0.34, r * 0.14, 4, '#ffffff');
  } else if (skillId === 'chrono_field') {
    // Cosmic clock / time-dilation dial
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.72, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 209, 102, 0.16)';
    ctx.fill();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2.2;
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, -r * 0.48);
    ctx.lineTo(0, 0);
    ctx.lineTo(r * 0.38, r * 0.22);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.2;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, 1.8, 0, Math.PI * 2);
    ctx.fillStyle = '#ffd166';
    ctx.fill();
  } else if (skillId === 'aegis_overdrive') {
    // Layered hexagonal energy shield + spark
    drawShieldIcon(ctx, 0, 0, r * 1.45, accent, true);
    ctx.beginPath();
    ctx.moveTo(r * 0.12, -r * 0.36);
    ctx.lineTo(-r * 0.18, r * 0.04);
    ctx.lineTo(r * 0.08, r * 0.04);
    ctx.lineTo(-r * 0.12, r * 0.4);
    ctx.strokeStyle = '#fff9db';
    ctx.lineWidth = 1.8;
    ctx.stroke();
  } else if (skillId === 'singularity_beacon') {
    // Gravity vortex beacon + orbital rings
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 0.82, r * 0.34, -0.4, 0, Math.PI * 2);
    ctx.strokeStyle = '#5cf2ff';
    ctx.lineWidth = 1.8;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, r * 0.4, 0, Math.PI * 2);
    ctx.fillStyle = accent;
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.3;
    ctx.stroke();
  } else if (skillId === 'wingman_salvo') {
    // Twin angled drone wingmen + salvo rays
    for (const dir of [-1, 1]) {
      const dx = dir * r * 0.38;
      ctx.beginPath();
      ctx.moveTo(dx, -r * 0.56);
      ctx.lineTo(dx + dir * r * 0.32, r * 0.32);
      ctx.lineTo(dx - dir * r * 0.18, r * 0.12);
      ctx.closePath();
      ctx.fillStyle = accent;
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(0, r * 0.42, 2.2, 0, Math.PI * 2);
    ctx.fillStyle = '#ffd166';
    ctx.fill();
  } else {
    // Supernova blast (8-point cosmic burst)
    ctx.rotate(nowSec * 0.45);
    drawStarIcon(ctx, 0, 0, r * 0.82, r * 0.34, 8, accent);
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.28, 0, Math.PI * 2);
    ctx.fillStyle = '#fff9db';
    ctx.fill();
  }

  ctx.restore();
}

function renderDesktopTacticalDock(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  level: LevelState,
  player: PlayerState,
  run: RunState,
  nowSec: number
): number {
  const isCompact = width < 920 || height < 560;
  const marginX = isCompact ? 10 : 14;
  const marginY = isCompact ? 10 : 14;
  const gap = isCompact ? 7 : 9;
  const dockH = isCompact ? 62 : 70;

  let primaryW = isCompact ? 164 : 192;
  let offhandW = isCompact ? 144 : 168;
  let skillW = isCompact ? 156 : 182;

  const maxTotalW = Math.max(320, width - marginX * 2);
  const rawTotalW = primaryW + offhandW + skillW + gap * 2;
  if (rawTotalW > maxTotalW) {
    const shrink = (maxTotalW - gap * 2) / (primaryW + offhandW + skillW);
    primaryW = Math.floor(primaryW * shrink);
    offhandW = Math.floor(offhandW * shrink);
    skillW = Math.floor(skillW * shrink);
  }

  const baseY = height - dockH - marginY;
  const primaryX = marginX;
  const offhandX = primaryX + primaryW + gap;
  const skillX = offhandX + offhandW + gap;

  const activeIdx = run.activeWeaponIdx === 1 && run.weapons.length > 1 ? 1 : 0;
  const primaryWeapon = run.weapons[activeIdx] ?? run.weapons[0];
  const offhandWeapon =
    run.weapons.length > 1 ? run.weapons[activeIdx === 0 ? 1 : 0] : null;
  const mpFlashing = level.mpFlashTimer > 0;

  // =========================================================================
  // 1. Primary Active Weapon Slot (主武器)
  // =========================================================================
  if (primaryWeapon) {
    const def = getWeaponDef(primaryWeapon.weaponId);
    const rarity = RARITY_META[primaryWeapon.rarity] ?? RARITY_META[def.rarity];

    // Glowing rarity-bordered glass card
    ctx.save();
    if (primaryWeapon.rarity === 'epic' || primaryWeapon.rarity === 'legendary') {
      ctx.shadowColor = rarity.color;
      ctx.shadowBlur = primaryWeapon.rarity === 'legendary' ? 14 : 9;
    }
    roundRectPath(ctx, primaryX, baseY, primaryW, dockH, 11);
    ctx.fillStyle = 'rgba(14, 9, 28, 0.88)';
    ctx.fill();
    ctx.restore();

    // Subtle rarity top sheen clipped inside card
    ctx.save();
    roundRectPath(ctx, primaryX, baseY, primaryW, dockH, 11);
    ctx.clip();
    const sheen = ctx.createLinearGradient(primaryX, baseY, primaryX, baseY + dockH);
    sheen.addColorStop(0, `${rarity.color}30`);
    sheen.addColorStop(0.55, `${rarity.color}0a`);
    sheen.addColorStop(1, 'rgba(14, 9, 28, 0)');
    ctx.fillStyle = sheen;
    ctx.fillRect(primaryX, baseY, primaryW, dockH);
    ctx.restore();

    // Crisp rarity border + active accent left bar
    roundRectPath(ctx, primaryX, baseY, primaryW, dockH, 11);
    ctx.strokeStyle = rarity.color;
    ctx.lineWidth = 2.0;
    ctx.stroke();

    // Icon well on left
    const wellSize = isCompact ? 42 : 48;
    const wellX = primaryX + (isCompact ? 8 : 10);
    const wellY = baseY + (dockH - wellSize) * 0.5;
    roundRectPath(ctx, wellX, wellY, wellSize, wellSize, 9);
    ctx.fillStyle = 'rgba(10, 6, 22, 0.84)';
    ctx.fill();
    ctx.strokeStyle = `${rarity.color}88`;
    ctx.lineWidth = 1.25;
    ctx.stroke();

    drawWeaponIcon(
      ctx,
      primaryWeapon.weaponId,
      primaryWeapon.rarity,
      wellX + wellSize * 0.5,
      wellY + wellSize * 0.5,
      isCompact ? 34 : 40,
      nowSec
    );

    // Right info column
    const infoX = wellX + wellSize + (isCompact ? 8 : 10);
    const infoW = primaryX + primaryW - infoX - 8;

    // Top row: [1]/[2] slot keycap + 左键射击 hint + MP cost pill
    const topY = baseY + (isCompact ? 7 : 8);
    const tagH = isCompact ? 14 : 15;
    const slotKeyLabel = `${activeIdx + 1}`;
    const slotKw = drawKeycap(ctx, slotKeyLabel, infoX, topY, tagH);
    const fireKw = drawKeycap(ctx, '左键', infoX + slotKw + 3, topY, tagH);
    void fireKw;

    // MP cost pill right-aligned
    const mpLabel = def.mpCost <= 0 ? '0 MP' : `${def.mpCost} MP`;
    ctx.font = `900 ${isCompact ? 8.5 : 9.5}px ${FONT_DISPLAY}`;
    const mpPillW = Math.max(32, ctx.measureText(mpLabel).width + 10);
    const mpPillX = primaryX + primaryW - 8 - mpPillW;
    const mpPillFill = mpFlashing
      ? 'rgba(255, 71, 87, 0.35)'
      : def.mpCost <= 0
        ? 'rgba(46, 213, 115, 0.22)'
        : 'rgba(92, 242, 255, 0.18)';
    const mpPillStroke = mpFlashing
      ? '#ff4757'
      : def.mpCost <= 0
        ? '#55efc4'
        : '#5cf2ff';
    drawPill(ctx, mpPillX, topY, mpPillW, tagH, mpPillFill, mpPillStroke, 1.0);
    ctx.fillStyle = mpFlashing ? '#ffd6dc' : def.mpCost <= 0 ? '#a8ffdf' : '#d8fcff';
    ctx.fillText(mpLabel, mpPillX + mpPillW * 0.5, topY + tagH * 0.5 + 0.5);

    // Middle row: Weapon Name
    const nameY = baseY + (isCompact ? 33 : 37);
    ctx.font = `900 ${isCompact ? 11.5 : 13}px ${FONT_SANS}`;
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(def.name, infoX, nameY, infoW);

    // Bottom row: Rarity · Category + installed Star Core mod dots
    const subY = baseY + dockH - (isCompact ? 11 : 12.5);
    ctx.font = `800 ${isCompact ? 9 : 10}px ${FONT_SANS}`;
    ctx.fillStyle = rarity.color;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${rarity.label} · ${CATEGORY_LABEL[def.category]}`, infoX, subY, infoW - 22);

    if (primaryWeapon.mods.length > 0) {
      for (let i = 0; i < primaryWeapon.mods.length; i++) {
        const dx = primaryX + primaryW - 12 - i * 8;
        ctx.beginPath();
        ctx.arc(dx, subY, 2.7, 0, Math.PI * 2);
        ctx.fillStyle = '#ffd166';
        ctx.fill();
        ctx.strokeStyle = '#140c24';
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    }
  }

  // =========================================================================
  // 2. Off-Hand Weapon Slot (副武器)
  // =========================================================================
  if (offhandWeapon) {
    const def = getWeaponDef(offhandWeapon.weaponId);
    const rarity = RARITY_META[offhandWeapon.rarity] ?? RARITY_META[def.rarity];

    drawPanel(
      ctx,
      offhandX,
      baseY,
      offhandW,
      dockH,
      11,
      'rgba(14, 9, 28, 0.78)',
      `${rarity.color}b8`,
      1.5,
      false
    );

    const wellSize = isCompact ? 38 : 44;
    const wellX = offhandX + (isCompact ? 7 : 9);
    const wellY = baseY + (dockH - wellSize) * 0.5;
    roundRectPath(ctx, wellX, wellY, wellSize, wellSize, 8);
    ctx.fillStyle = 'rgba(10, 6, 22, 0.76)';
    ctx.fill();
    ctx.strokeStyle = `${rarity.color}66`;
    ctx.lineWidth = 1.1;
    ctx.stroke();

    drawWeaponIcon(
      ctx,
      offhandWeapon.weaponId,
      offhandWeapon.rarity,
      wellX + wellSize * 0.5,
      wellY + wellSize * 0.5,
      isCompact ? 30 : 35,
      nowSec
    );

    const infoX = wellX + wellSize + (isCompact ? 7 : 9);
    const infoW = offhandX + offhandW - infoX - 7;
    const topY = baseY + (isCompact ? 7 : 8);

    const offSlotKey = `${activeIdx === 0 ? 2 : 1}`;
    const offKw = drawKeycap(ctx, offSlotKey, infoX, topY, isCompact ? 13 : 14);
    ctx.font = `800 ${isCompact ? 9 : 9.5}px ${FONT_SANS}`;
    ctx.fillStyle = 'rgba(218, 212, 240, 0.8)';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('副武器', infoX + offKw + 4, topY + 7);

    // Off-hand weapon name
    const nameY = baseY + (isCompact ? 32 : 36);
    ctx.font = `800 ${isCompact ? 11 : 12}px ${FONT_SANS}`;
    ctx.fillStyle = '#f2eeff';
    ctx.fillText(def.name, infoX, nameY, infoW);

    // Keycap hint: Q / Shift 切换
    const hintY = baseY + dockH - (isCompact ? 17 : 19);
    const kw = drawKeycap(ctx, 'Q/Shift', infoX, hintY, isCompact ? 13 : 14);
    ctx.font = `700 ${isCompact ? 8.5 : 9.5}px ${FONT_SANS}`;
    ctx.fillStyle = 'rgba(215, 228, 255, 0.78)';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('切换', infoX + kw + 4, hintY + (isCompact ? 6.8 : 7.3));
  } else {
    // Clean subtle hollow slot when player only has 1 weapon
    ctx.save();
    roundRectPath(ctx, offhandX, baseY, offhandW, dockH, 11);
    ctx.fillStyle = 'rgba(14, 9, 28, 0.52)';
    ctx.fill();
    ctx.setLineDash([5, 4]);
    ctx.strokeStyle = 'rgba(210, 218, 245, 0.28)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.setLineDash([]);

    const cx = offhandX + offhandW * 0.5;
    ctx.font = `800 ${isCompact ? 10.5 : 11.5}px ${FONT_SANS}`;
    ctx.fillStyle = 'rgba(210, 214, 240, 0.58)';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('副武器位 (空)', cx, baseY + dockH * 0.38);

    ctx.font = `700 ${isCompact ? 8.5 : 9.5}px ${FONT_SANS}`;
    ctx.fillStyle = 'rgba(180, 192, 232, 0.48)';
    ctx.fillText('Q / Shift / 1·2 切换', cx, baseY + dockH * 0.68);
    ctx.restore();
  }

  // =========================================================================
  // 3. Tactical Skill Cooldown Slot (技能)
  // =========================================================================
  const char = getCharacter(run.characterId);
  const accent = char.accentColor || '#5cf2ff';
  const cd = Math.max(0, player.tacticalCooldown);
  const maxCd = Math.max(0.1, player.tacticalMaxCooldown || char.tacticalSkillCooldown || 1);
  const onCooldown = cd > 0.05;
  const cdRatio = clamp(cd / maxCd, 0, 1);
  const readyPulse = onCooldown ? 0 : 0.5 + 0.5 * Math.sin(nowSec * 5.6);

  // Skill card backdrop with pulsing ready glow
  ctx.save();
  if (!onCooldown) {
    ctx.shadowColor = accent;
    ctx.shadowBlur = 9 + readyPulse * 7;
  }
  roundRectPath(ctx, skillX, baseY, skillW, dockH, 11);
  ctx.fillStyle = onCooldown ? 'rgba(14, 9, 28, 0.8)' : 'rgba(16, 10, 32, 0.9)';
  ctx.fill();
  ctx.restore();

  if (!onCooldown) {
    ctx.save();
    roundRectPath(ctx, skillX, baseY, skillW, dockH, 11);
    ctx.clip();
    const skillSheen = ctx.createLinearGradient(skillX, baseY, skillX, baseY + dockH);
    skillSheen.addColorStop(0, `${accent}34`);
    skillSheen.addColorStop(0.6, `${accent}0c`);
    skillSheen.addColorStop(1, 'rgba(14, 9, 28, 0)');
    ctx.fillStyle = skillSheen;
    ctx.fillRect(skillX, baseY, skillW, dockH);
    ctx.restore();
  }

  roundRectPath(ctx, skillX, baseY, skillW, dockH, 11);
  ctx.strokeStyle = onCooldown ? 'rgba(180, 186, 220, 0.34)' : accent;
  ctx.lineWidth = onCooldown ? 1.4 : 1.85 + readyPulse * 0.45;
  ctx.stroke();

  // Circular skill icon socket on left
  const sockR = isCompact ? 19 : 22;
  const sockCx = skillX + (isCompact ? 9 : 11) + sockR;
  const sockCy = baseY + dockH * 0.5;

  ctx.save();
  ctx.beginPath();
  ctx.arc(sockCx, sockCy, sockR, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(10, 6, 22, 0.88)';
  ctx.fill();

  if (!onCooldown) {
    const innerGlow = ctx.createRadialGradient(sockCx, sockCy, 2, sockCx, sockCy, sockR);
    innerGlow.addColorStop(0, `${accent}44`);
    innerGlow.addColorStop(1, `${accent}00`);
    ctx.fillStyle = innerGlow;
    ctx.fill();
  }

  // Skill vector icon (dimmed while cooling down)
  ctx.save();
  if (onCooldown) ctx.globalAlpha = 0.42;
  drawTacticalSkillIcon(ctx, char.tacticalSkillId, sockCx, sockCy, sockR * 0.82, accent, nowSec);
  ctx.restore();

  // Live radial cooldown sweep + bold countdown digits over socket
  if (onCooldown) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(sockCx, sockCy, sockR, 0, Math.PI * 2);
    ctx.clip();

    ctx.beginPath();
    ctx.moveTo(sockCx, sockCy);
    ctx.arc(
      sockCx,
      sockCy,
      sockR + 2,
      -Math.PI / 2,
      -Math.PI / 2 + cdRatio * Math.PI * 2,
      false
    );
    ctx.closePath();
    ctx.fillStyle = 'rgba(8, 4, 20, 0.72)';
    ctx.fill();
    ctx.restore();

    // Active sweep edge arc
    ctx.beginPath();
    ctx.arc(
      sockCx,
      sockCy,
      sockR,
      -Math.PI / 2,
      -Math.PI / 2 + (1 - cdRatio) * Math.PI * 2
    );
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2.2;
    ctx.stroke();

    // Crisp countdown seconds inside socket
    const cdText = cd >= 10 ? `${Math.ceil(cd)}` : cd.toFixed(1);
    ctx.font = `900 ${isCompact ? 12 : 13.5}px ${FONT_DISPLAY}`;
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(cdText, sockCx, sockCy + 0.5);
  } else {
    // Pulsing ready ring around socket
    ctx.beginPath();
    ctx.arc(sockCx, sockCy, sockR, 0, Math.PI * 2);
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1.9 + readyPulse * 0.5;
    ctx.stroke();
  }
  ctx.restore();

  // Skill right column: Header + Name + Ready/CD bar
  const sInfoX = sockCx + sockR + (isCompact ? 8 : 10);
  const sInfoW = skillX + skillW - sInfoX - 8;
  const sTopY = baseY + (isCompact ? 7 : 8);

  // Keycap hint: 右键 / K
  const kw = drawKeycap(ctx, '右键/K', sInfoX, sTopY, isCompact ? 14 : 15);
  ctx.font = `800 ${isCompact ? 8.5 : 9.5}px ${FONT_SANS}`;
  ctx.fillStyle = 'rgba(220, 218, 245, 0.78)';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('技能', sInfoX + kw + 5, sTopY + (isCompact ? 7.3 : 7.8));

  // Hero Tactical Skill Name
  const sNameY = baseY + (isCompact ? 33 : 37);
  ctx.font = `900 ${isCompact ? 11.5 : 12.5}px ${FONT_SANS}`;
  ctx.fillStyle = onCooldown ? 'rgba(230, 228, 248, 0.75)' : '#ffffff';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(char.tacticalSkillName, sInfoX, sNameY, sInfoW);

  // Bottom status: Ready glowing pill OR live cooldown fill bar
  const sBotY = baseY + dockH - (isCompact ? 15 : 17);
  if (onCooldown) {
    const barH = 6.5;
    const barW = Math.max(36, sInfoW - 28);
    roundRectPath(ctx, sInfoX, sBotY + 2, barW, barH, barH * 0.5);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.fill();

    const readyFrac = 1 - cdRatio;
    if (readyFrac > 0.01) {
      ctx.save();
      roundRectPath(ctx, sInfoX, sBotY + 2, barW, barH, barH * 0.5);
      ctx.clip();
      ctx.fillStyle = accent;
      ctx.fillRect(sInfoX, sBotY + 2, Math.max(3, barW * readyFrac), barH);
      ctx.restore();
    }

    ctx.font = `800 ${isCompact ? 9 : 10}px ${FONT_DISPLAY}`;
    ctx.fillStyle = '#dbe4ff';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${cd.toFixed(1)}s`, skillX + skillW - 8, sBotY + 5.5);
  } else {
    const readyW = isCompact ? 42 : 48;
    const readyH = isCompact ? 13 : 14;
    drawPill(
      ctx,
      sInfoX,
      sBotY - 1,
      readyW,
      readyH,
      `${accent}${readyPulse > 0.5 ? '42' : '2c'}`,
      accent,
      1.15
    );
    ctx.font = `900 ${isCompact ? 9 : 9.5}px ${FONT_SANS}`;
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('就绪', sInfoX + readyW * 0.5, sBotY - 1 + readyH * 0.5 + 0.5);
  }

  // Active Dual-Weapon Synergy Pill neatly above Primary/Off-Hand dock cards
  if (run.weapons.length >= 2) {
    const synergy = getActiveWeaponSynergy(run.weapons);
    if (synergy.kind !== 'none') {
      const swapCd = Math.max(0, player.swapStrikeCooldown ?? 0);
      const isCrossCooling = synergy.kind === 'cross' && swapCd > 0.05;
      const synPulse = 0.5 + 0.5 * Math.sin(nowSec * 6.8);

      const synLabel =
        synergy.kind === 'resonance'
          ? `✦ 共鸣 · ${synergy.name}`
          : isCrossCooling
            ? `✦ ${synergy.name || '拔刀连携'} ${swapCd.toFixed(1)}s`
            : `✦ ${synergy.name || '拔刀连携'} · 就绪`;

      const synColor =
        synergy.kind === 'resonance'
          ? synergy.color || '#5cf2ff'
          : isCrossCooling
            ? 'rgba(255, 209, 102, 0.52)'
            : '#ffd166';
      const synTextColor =
        synergy.kind === 'resonance'
          ? '#ffffff'
          : isCrossCooling
            ? 'rgba(240, 224, 178, 0.82)'
            : '#fff5c4';

      const bh = isCompact ? 18 : 20;
      const by = baseY - bh - 5;
      const maxSynW = primaryW + gap + offhandW;
      ctx.font = `900 ${isCompact ? 9.5 : 10.5}px ${FONT_SANS}`;
      const bw = clamp(Math.ceil(ctx.measureText(synLabel).width + 18), 88, maxSynW);

      ctx.save();
      if (!isCrossCooling) {
        ctx.shadowColor = synColor;
        ctx.shadowBlur = 8 + synPulse * 5;
      }
      drawPill(
        ctx,
        primaryX,
        by,
        bw,
        bh,
        isCrossCooling ? 'rgba(14, 9, 28, 0.82)' : 'rgba(20, 12, 36, 0.92)',
        synColor,
        isCrossCooling ? 1.2 : 1.55
      );
      ctx.restore();

      ctx.font = `900 ${isCompact ? 9.5 : 10.5}px ${FONT_SANS}`;
      ctx.fillStyle = synTextColor;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(synLabel, primaryX + bw * 0.5, by + bh * 0.5 + 0.5, bw - 12);
    }
  }

  // Zephyr Empowered Crit Shots Golden Badge (强化 xN)
  const empoweredShots = player.evadeEmpoweredShots ?? 0;
  if (empoweredShots > 0) {
    const empPulse = 0.5 + 0.5 * Math.sin(nowSec * 10);
    const badgeText = `强化 x${empoweredShots}`;
    ctx.font = `900 ${isCompact ? 10 : 11}px ${FONT_SANS}`;
    const bw = Math.max(54, ctx.measureText(badgeText).width + 16);
    const bh = isCompact ? 18 : 20;
    const bx = skillX + skillW - bw - 4;
    const by = baseY - bh - 5;

    ctx.save();
    ctx.shadowColor = '#ffd166';
    ctx.shadowBlur = 8 + empPulse * 6;
    drawPill(ctx, bx, by, bw, bh, 'rgba(34, 20, 6, 0.92)', '#ffd166', 1.6);
    ctx.restore();

    ctx.fillStyle = '#fff3b0';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(badgeText, bx + bw * 0.5, by + bh * 0.5 + 0.5);
  }

  return skillX + skillW;
}

function renderDesktopKeybindBar(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  level: LevelState,
  leftDockRightX: number
): void {
  const isCompact = width < 920 || height < 560;
  const marginX = isCompact ? 10 : 14;
  const marginY = isCompact ? 10 : 14;
  const availW = width - marginX - (leftDockRightX + 12);
  if (availW < 230) return;

  const fullHints: Array<{ key: string; label: string }> = [
    { key: 'A/D', label: '移动' },
    { key: '空格/W', label: '跳跃' },
    { key: '左键', label: '射击' },
    { key: '右键/K', label: '技能' },
    { key: 'Q/Shift', label: '换枪' },
    { key: 'E', label: '交互' },
    { key: 'M', label: '静音' },
    { key: 'Esc', label: '暂停' },
  ];
  const compactHints: Array<{ key: string; label: string }> = [
    { key: 'A/D', label: '移动' },
    { key: '空格', label: '跳' },
    { key: '左键', label: '射' },
    { key: '右键', label: '技' },
    { key: 'E', label: '交互' },
  ];

  const keyH = isCompact ? 15 : 17;
  const labelFontSize = isCompact ? 9.5 : 10.5;
  const itemGap = isCompact ? 8 : 10;
  const padX = isCompact ? 8 : 10;

  const measureHintList = (hints: Array<{ key: string; label: string }>): number => {
    let total = padX * 2;
    for (let i = 0; i < hints.length; i++) {
      ctx.font = `900 ${Math.max(8, keyH - 6)}px ${FONT_DISPLAY}`;
      const kw = Math.max(keyH + 4, ctx.measureText(hints[i].key).width + 10);
      ctx.font = `800 ${labelFontSize}px ${FONT_SANS}`;
      const lw = ctx.measureText(hints[i].label).width;
      total += kw + 4 + lw + (i > 0 ? itemGap : 0);
    }
    return total;
  };

  let chosen = fullHints;
  let barW = measureHintList(fullHints);
  if (barW > availW) {
    chosen = compactHints;
    barW = measureHintList(compactHints);
    if (barW > availW) return;
  }

  const barH = isCompact ? 26 : 30;
  const bx = width - marginX - barW;
  const by = height - marginY - barH;
  const isTutorial = Boolean(level.isTutorial);

  ctx.save();
  drawPanel(
    ctx,
    bx,
    by,
    barW,
    barH,
    10,
    isTutorial ? 'rgba(14, 14, 38, 0.86)' : 'rgba(14, 9, 28, 0.72)',
    isTutorial ? 'rgba(92, 242, 255, 0.65)' : 'rgba(215, 224, 255, 0.24)',
    isTutorial ? 1.5 : 1.15,
    false
  );

  let curX = bx + padX;
  const keyY = by + (barH - keyH) * 0.5;
  const textY = by + barH * 0.5 + 0.5;

  for (let i = 0; i < chosen.length; i++) {
    const it = chosen[i];
    const kw = drawKeycap(ctx, it.key, curX, keyY, keyH);
    curX += kw + 4;
    ctx.font = `800 ${labelFontSize}px ${FONT_SANS}`;
    ctx.fillStyle = isTutorial ? '#e8f6ff' : 'rgba(225, 232, 255, 0.86)';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(it.label, curX, textY);
    curX += ctx.measureText(it.label).width + itemGap;
  }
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
  clickRects?: ClickRect[],
  isTouchUi?: boolean,
  minimapExpanded = false,
  expandedMinimapView?: ExpandedMinimapView
): void {
  void muted;
  ctx.save();
  const nowSec = performance.now() / 1000;
  const effectiveTouchUi =
    isTouchUi ??
    getTouchUiForCtx(ctx) ??
    (typeof document !== 'undefined' &&
      document.body?.classList?.contains('has-touch-controls') === true);

  if (minimapExpanded) {
    renderExpandedMinimapOverlay(
      ctx,
      width,
      height,
      level,
      player,
      run,
      nowSec,
      clickRects,
      expandedMinimapView
    );
    ctx.restore();
    return;
  }

  const leftLayout = renderTopLeftHud(ctx, width, height, level, player, run, nowSec);
  const leftBottomY = renderCoopPartnerCard(ctx, width, height, leftLayout, level, nowSec);
  const pauseLayout = renderPauseButton(ctx, width, height, clickRects, !effectiveTouchUi);
  const mapRect = computeHudMinimapRect(width, height);
  renderStarClusterMinimap(
    ctx,
    mapRect,
    level,
    player,
    run,
    nowSec,
    clickRects,
    false,
    undefined,
    !effectiveTouchUi
  );

  const rightEdgeX = Math.min(pauseLayout.x, mapRect.x);
  const styleLayout = renderStyleRankBadge(
    ctx,
    width,
    height,
    leftLayout,
    rightEdgeX - 8,
    player,
    nowSec
  );
  const leftOccupied = styleLayout
    ? Math.max(leftLayout.rightX, styleLayout.rightX)
    : leftLayout.rightX;
  const rightOccupied = width - rightEdgeX;
  const safeDropY =
    Math.max(
      leftBottomY,
      styleLayout ? styleLayout.bottomY : 0,
      mapRect.y + mapRect.h
    ) + 8;
  renderTopCenterHud(
    ctx,
    width,
    height,
    leftOccupied,
    rightOccupied,
    safeDropY,
    level,
    player,
    run,
    nowSec
  );

  // Desktop / Web Tactical Dock: Primary & Off-Hand Weapons + Skill Cooldown + Keybind Reference Strip
  if (!effectiveTouchUi) {
    const dockRightX = renderDesktopTacticalDock(ctx, width, height, level, player, run, nowSec);
    renderDesktopKeybindBar(ctx, width, height, level, dockRightX);
  }

  // 2P Co-op Waiting-for-Host translucent top-middle glass banner (Guest overlay)
  if (level.coopWaitingBanner) {
    renderCoopWaitingBanner(ctx, width, height, level.coopWaitingBanner, nowSec);
  }

  ctx.restore();
}
