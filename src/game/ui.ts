import {
  CHARACTERS,
  SHARED_DASH_COOLDOWN,
  SHARED_DASH_NAME,
  WEAPON_INFO,
  getCharacter,
} from './data/characters';
import { getPalette } from './data/palettes';
import { getRelicById } from './data/relics';
import { getSelectableNodeIds } from './mapGen';
import type {
  CharacterDef,
  GameScreen,
  LevelState,
  MapNode,
  MapNodeKind,
  PlayerState,
  RelicDef,
  RelicRarity,
  RunState,
  ShopOffer,
  WorldPalette,
} from './types';

export interface UiState {
  selectedIndex: number;
  hoveredIndex: number;
  rewardChoices: RelicDef[];
  shopOffers: ShopOffer[];
  lastStageSummary: {
    diamondsEarned: number;
    flavorCollected: number;
    flavorBonus: number;
    kills: number;
  } | null;
  muted: boolean;
  bestSector: number;
  bestStages: number;
}

const FONT_SANS =
  '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Segoe UI", system-ui, -apple-system, sans-serif';
const FONT_DISPLAY =
  '"Trebuchet MS", "Arial Black", "PingFang SC", "Microsoft YaHei", sans-serif';

const RARITY_STYLE: Record<
  RelicRarity,
  { label: string; border: string; bg: string; text: string }
> = {
  common: {
    label: '普通',
    border: '#d6dce5',
    bg: 'rgba(214, 220, 229, 0.16)',
    text: '#eef2f7',
  },
  rare: {
    label: '稀有',
    border: '#5cf2ff',
    bg: 'rgba(92, 242, 255, 0.2)',
    text: '#7df6ff',
  },
  epic: {
    label: '史诗',
    border: '#ffbe55',
    bg: 'rgba(255, 190, 85, 0.24)',
    text: '#ffd98a',
  },
};

const NODE_META: Record<
  MapNodeKind,
  { name: string; short: string; color: string; desc: string }
> = {
  normal: {
    name: '普通星系',
    short: '普通',
    color: '#5cf2ff',
    desc: '经典绕星跳跃与常规守卫，喂食终点巨兽后可获得 1 项星际进化与钻石奖励。',
  },
  elite: {
    name: '高危星系',
    short: '高危',
    color: '#ff5e7e',
    desc: '危险敌群与密集陷阱拦截！成功喂食巨兽将大幅提升稀有/史诗进化掉率与高额钻石。',
  },
  treasure: {
    name: '补给星群',
    short: '补给',
    color: '#ffd166',
    desc: '富含钻石与调味果的富饶星群，风险较低且附带丰厚进化选择。',
  },
  shop: {
    name: '星际商店',
    short: '商店',
    color: '#55efc4',
    desc: '星际补给站：消耗钻石购买强力遗物、回复生命、提升生命上限或更换主武器。',
  },
  boss: {
    name: '星域巨兽',
    short: '巨兽',
    color: '#f368e0',
    desc: '星域终极首领！先击毁环绕的寄生核心破除护盾，再跳进巨兽嘴里完成喂食！',
  },
};

// ============================================================================
// Drawing & Layout Helpers
// ============================================================================

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function roundRectPath(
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

function drawPanel(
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
    ctx.shadowColor = 'rgba(10, 5, 20, 0.45)';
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

function drawPill(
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
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }
}

function wrapText(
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
      // Keep ASCII alphanumeric/punctuation runs together when possible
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

function drawWrappedText(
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
    ctx.fillText(lines[i], x, y + i * lineHeight);
  }
  return lines.length * lineHeight;
}

function drawHeart(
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
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Small crisp shine
    ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.beginPath();
    ctx.ellipse(-s * 0.44, -s * 0.34, s * 0.22, s * 0.13, -0.5, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.32)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }
  ctx.restore();
}

function drawDiamondIcon(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  color = '#5cf2ff'
): void {
  ctx.save();
  ctx.translate(cx, cy);
  const r = size * 0.55;
  ctx.beginPath();
  ctx.moveTo(0, -r * 1.15);
  ctx.lineTo(r * 0.88, 0);
  ctx.lineTo(0, r * 1.15);
  ctx.lineTo(-r * 0.88, 0);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // Inner facet highlight
  ctx.beginPath();
  ctx.moveTo(0, -r * 0.85);
  ctx.lineTo(r * 0.42, 0);
  ctx.lineTo(0, 0);
  ctx.lineTo(-r * 0.42, 0);
  ctx.closePath();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
  ctx.fill();
  ctx.restore();
}

function drawStarIcon(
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

function drawShieldIcon(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  color: string
): void {
  ctx.save();
  ctx.translate(cx, cy);
  const s = size * 0.55;
  ctx.beginPath();
  ctx.moveTo(0, -s * 1.05);
  ctx.lineTo(s * 0.92, -s * 0.55);
  ctx.lineTo(s * 0.78, s * 0.35);
  ctx.lineTo(0, s * 1.1);
  ctx.lineTo(-s * 0.78, s * 0.35);
  ctx.lineTo(-s * 0.92, -s * 0.55);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.restore();
}

function drawKeycap(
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
  const w = Math.max(h + 6, tw + 14);
  roundRectPath(ctx, x, y, w, h, 6);
  ctx.fillStyle = accent ? accent : 'rgba(255, 255, 255, 0.14)';
  ctx.fill();
  ctx.strokeStyle = accent ? '#ffffff' : 'rgba(255, 255, 255, 0.45)';
  ctx.lineWidth = 1.3;
  ctx.stroke();

  ctx.fillStyle = accent ? '#160e24' : '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x + w / 2, y + h / 2 + 0.5);
  ctx.restore();
  return w;
}

function drawMenuBackdrop(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  palette: WorldPalette,
  time: number,
  mood: 'normal' | 'victory' | 'gameover' = 'normal'
): void {
  ctx.save();
  const grad = ctx.createLinearGradient(0, 0, 0, height);
  if (mood === 'gameover') {
    grad.addColorStop(0, '#241138');
    grad.addColorStop(0.55, '#461b3e');
    grad.addColorStop(1, '#190c24');
  } else if (mood === 'victory') {
    grad.addColorStop(0, '#ff6b6b');
    grad.addColorStop(0.5, '#ffbe55');
    grad.addColorStop(1, '#482673');
  } else {
    grad.addColorStop(0, palette.skyTop);
    grad.addColorStop(1, palette.skyBottom);
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // Subtle diagonal TNTBF-style flat light bands
  ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
  for (let i = -2; i < 6; i++) {
    const offset = ((time * 18) % 240) + i * 240;
    ctx.beginPath();
    ctx.moveTo(offset, 0);
    ctx.lineTo(offset + 76, 0);
    ctx.lineTo(offset - 140, height);
    ctx.lineTo(offset - 216, height);
    ctx.closePath();
    ctx.fill();
  }

  // Decorative floating geometric rings & silhouettes
  const ringCount = 5;
  for (let i = 0; i < ringCount; i++) {
    const px =
      ((width * (0.14 + i * 0.21) + Math.sin(time * 0.35 + i * 1.9) * 28) %
        (width + 120)) -
      60;
    const py =
      height * (0.18 + ((i * 0.37) % 0.7)) + Math.cos(time * 0.45 + i * 1.3) * 18;
    const r = 32 + (i % 3) * 26;

    ctx.strokeStyle = palette.bgShape;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
    ctx.beginPath();
    ctx.arc(px, py, r * 0.56, 0, Math.PI * 2);
    ctx.fill();
  }

  // Twinkling geometric 4-point diamonds
  for (let i = 0; i < 16; i++) {
    const sx = ((i * 197.3) % 1000) / 1000 * width;
    const sy = ((i * 311.7) % 1000) / 1000 * height;
    const pulse = 0.35 + 0.65 * Math.abs(Math.sin(time * 1.8 + i * 0.9));
    const sr = 2.5 + (i % 3) * 1.6;
    ctx.fillStyle = `rgba(255, 255, 255, ${0.18 * pulse})`;
    ctx.beginPath();
    ctx.moveTo(sx, sy - sr * 1.6);
    ctx.lineTo(sx + sr, sy);
    ctx.lineTo(sx, sy + sr * 1.6);
    ctx.lineTo(sx - sr, sy);
    ctx.closePath();
    ctx.fill();
  }

  // Subtle vignette at top & bottom for high-contrast text legibility
  const vig = ctx.createRadialGradient(
    width * 0.5,
    height * 0.48,
    Math.min(width, height) * 0.25,
    width * 0.5,
    height * 0.5,
    Math.max(width, height) * 0.78
  );
  vig.addColorStop(0, 'rgba(18, 10, 30, 0)');
  vig.addColorStop(1, 'rgba(14, 8, 24, 0.38)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, width, height);

  ctx.restore();
}

function drawFooterHint(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  text: string
): void {
  ctx.save();
  const fontSize = width < 1050 ? 12 : 13;
  ctx.font = `700 ${fontSize}px ${FONT_SANS}`;
  const tw = ctx.measureText(text).width;
  const pillW = Math.min(width - 36, tw + 44);
  const pillH = 32;
  const px = (width - pillW) / 2;
  const py = height - pillH - 14;

  drawPill(
    ctx,
    px,
    py,
    pillW,
    pillH,
    'rgba(16, 10, 28, 0.84)',
    'rgba(255, 255, 255, 0.22)',
    1.5
  );
  ctx.fillStyle = '#f5effa';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, width / 2, py + pillH / 2 + 0.5, pillW - 22);
  ctx.restore();
}

function drawCharacterPortrait(
  ctx: CanvasRenderingContext2D,
  charDef: CharacterDef,
  cx: number,
  cy: number,
  scale: number,
  time: number,
  highlighted: boolean
): void {
  ctx.save();
  ctx.translate(cx, cy);
  const bob = Math.sin(time * 3.4 + (highlighted ? 0 : 1.2)) * 2.5 * scale;
  ctx.translate(0, bob);

  // Orbit aura ring
  ctx.save();
  ctx.rotate(time * (highlighted ? 1.2 : 0.45));
  ctx.strokeStyle = charDef.accentColor;
  ctx.globalAlpha = highlighted ? 0.85 : 0.42;
  ctx.lineWidth = 2 * scale;
  ctx.setLineDash([7 * scale, 5 * scale]);
  ctx.beginPath();
  ctx.arc(0, 0, 29 * scale, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Character-specific background accent geometry
  if (charDef.id === 'chrono') {
    // Clockwork golden ring & hands behind head
    ctx.save();
    ctx.strokeStyle = charDef.accentColor;
    ctx.lineWidth = 2.2 * scale;
    ctx.beginPath();
    ctx.arc(0, -4 * scale, 22 * scale, 0, Math.PI * 2);
    ctx.stroke();
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 18 * scale, -4 * scale + Math.sin(a) * 18 * scale);
      ctx.lineTo(Math.cos(a) * 22 * scale, -4 * scale + Math.sin(a) * 22 * scale);
      ctx.stroke();
    }
    ctx.restore();
  } else if (charDef.id === 'volt') {
    // Hexagonal energy barrier
    ctx.save();
    ctx.strokeStyle = charDef.accentColor;
    ctx.fillStyle = 'rgba(162, 155, 254, 0.16)';
    ctx.lineWidth = 2 * scale;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3 - Math.PI / 6;
      const px = Math.cos(a) * 25 * scale;
      const py = Math.sin(a) * 25 * scale;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Flowing scarf tail
  const wave = Math.sin(time * 6.5) * 4 * scale;
  ctx.fillStyle = charDef.accentColor;
  ctx.beginPath();
  ctx.moveTo(-8 * scale, 5 * scale);
  ctx.quadraticCurveTo(-22 * scale, 2 * scale + wave, -30 * scale, 10 * scale - wave * 0.6);
  ctx.lineTo(-26 * scale, 16 * scale - wave * 0.5);
  ctx.quadraticCurveTo(-18 * scale, 10 * scale + wave * 0.5, -6 * scale, 11 * scale);
  ctx.closePath();
  ctx.fill();

  // Iconic bold dark silhouette body (TNTBF style)
  ctx.fillStyle = '#150e21';
  ctx.strokeStyle = charDef.accentColor;
  ctx.lineWidth = 2.2 * scale;

  if (charDef.id === 'pulse') {
    // Sleek rounded capsule ranger with tiny antennae
    roundRectPath(ctx, -13 * scale, -15 * scale, 26 * scale, 30 * scale, 12 * scale);
    ctx.fill();
    ctx.stroke();
    // Visor headband
    ctx.fillStyle = charDef.accentColor;
    roundRectPath(ctx, -12 * scale, -12 * scale, 24 * scale, 4.5 * scale, 2 * scale);
    ctx.fill();
    // Tiny legs
    ctx.fillStyle = '#150e21';
    roundRectPath(ctx, -8 * scale, 13 * scale, 5.5 * scale, 8 * scale, 2.5 * scale);
    ctx.fill();
    roundRectPath(ctx, 2.5 * scale, 13 * scale, 5.5 * scale, 8 * scale, 2.5 * scale);
    ctx.fill();
  } else if (charDef.id === 'blade') {
    // Agile ninja cowl with twin swept horns + crescent glaive
    ctx.beginPath();
    ctx.moveTo(-12 * scale, -10 * scale);
    ctx.lineTo(-17 * scale, -22 * scale);
    ctx.lineTo(-4 * scale, -14 * scale);
    ctx.lineTo(5 * scale, -14 * scale);
    ctx.lineTo(15 * scale, -21 * scale);
    ctx.lineTo(12 * scale, -8 * scale);
    ctx.lineTo(13 * scale, 13 * scale);
    ctx.lineTo(-13 * scale, 13 * scale);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Floating orbiting mini glaive
    ctx.save();
    ctx.translate(21 * scale, -4 * scale);
    ctx.rotate(time * 5);
    ctx.strokeStyle = charDef.accentColor;
    ctx.lineWidth = 2.8 * scale;
    ctx.beginPath();
    ctx.arc(0, 0, 7 * scale, -0.7, Math.PI * 0.85);
    ctx.stroke();
    ctx.restore();
  } else if (charDef.id === 'chrono') {
    // Rounded mystic scholar hood with pointed cap tip
    ctx.beginPath();
    ctx.moveTo(0, -24 * scale);
    ctx.quadraticCurveTo(16 * scale, -12 * scale, 14 * scale, 14 * scale);
    ctx.lineTo(-14 * scale, 14 * scale);
    ctx.quadraticCurveTo(-16 * scale, -12 * scale, 0, -24 * scale);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Golden scarf collar
    ctx.fillStyle = charDef.accentColor;
    roundRectPath(ctx, -12 * scale, 5 * scale, 24 * scale, 5 * scale, 2.5 * scale);
    ctx.fill();
  } else {
    // Volt: broad-shouldered chunky armored core with lightning horns
    roundRectPath(ctx, -16 * scale, -14 * scale, 32 * scale, 28 * scale, 7 * scale);
    ctx.fill();
    ctx.stroke();
    // Shoulder pauldrons
    ctx.fillStyle = charDef.accentColor;
    ctx.beginPath();
    ctx.moveTo(-16 * scale, -8 * scale);
    ctx.lineTo(-22 * scale, -16 * scale);
    ctx.lineTo(-11 * scale, -14 * scale);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(16 * scale, -8 * scale);
    ctx.lineTo(22 * scale, -16 * scale);
    ctx.lineTo(11 * scale, -14 * scale);
    ctx.closePath();
    ctx.fill();
    // Chest energy core
    ctx.fillStyle = '#74f2ff';
    ctx.beginPath();
    ctx.arc(0, 6 * scale, 4 * scale, 0, Math.PI * 2);
    ctx.fill();
  }

  // Expressive TNTBF Eyes
  const eyeY = charDef.id === 'chrono' ? -3 * scale : -4 * scale;
  const eyeGap = charDef.id === 'volt' ? 6.5 * scale : 5.2 * scale;
  ctx.fillStyle = charDef.eyeColor;
  if (charDef.id === 'blade') {
    // Sharp determined slanted eyes
    ctx.beginPath();
    ctx.moveTo(-eyeGap - 4 * scale, eyeY - 2.5 * scale);
    ctx.lineTo(-eyeGap + 3.5 * scale, eyeY + 0.5 * scale);
    ctx.lineTo(-eyeGap - 2.5 * scale, eyeY + 3 * scale);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(eyeGap + 4 * scale, eyeY - 2.5 * scale);
    ctx.lineTo(eyeGap - 3.5 * scale, eyeY + 0.5 * scale);
    ctx.lineTo(eyeGap + 2.5 * scale, eyeY + 3 * scale);
    ctx.closePath();
    ctx.fill();
  } else {
    // Big bright expressive eyes with tiny pupils
    const rx = 3.5 * scale;
    const ry = 4.6 * scale;
    ctx.beginPath();
    ctx.ellipse(-eyeGap, eyeY, rx, ry, 0, 0, Math.PI * 2);
    ctx.ellipse(eyeGap, eyeY, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#150e21';
    ctx.beginPath();
    ctx.arc(-eyeGap + 1 * scale, eyeY, 1.5 * scale, 0, Math.PI * 2);
    ctx.arc(eyeGap + 1 * scale, eyeY, 1.5 * scale, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawMiniTitleDiorama(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  palette: WorldPalette,
  time: number
): void {
  ctx.save();
  ctx.translate(cx, cy);

  // Outer dashed gravity field ring
  ctx.save();
  ctx.rotate(time * 0.2);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
  ctx.lineWidth = 2;
  ctx.setLineDash([8, 8]);
  ctx.beginPath();
  ctx.arc(0, 0, radius * 1.58, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Floating decorative orbiting collectibles
  for (let i = 0; i < 3; i++) {
    const a = time * 0.7 + i * ((Math.PI * 2) / 3);
    const ox = Math.cos(a) * radius * 1.44;
    const oy = Math.sin(a) * radius * 1.44;
    if (i === 0) {
      drawStarIcon(ctx, ox, oy, 8, 3.8, 5, palette.flavorColor);
    } else {
      drawDiamondIcon(ctx, ox, oy, 11, palette.diamondColor);
    }
  }

  // Planet silhouette body
  ctx.shadowColor = 'rgba(15, 8, 28, 0.45)';
  ctx.shadowBlur = 22;
  ctx.fillStyle = palette.planetFill;
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;

  // Bold planet rim trim
  ctx.strokeStyle = palette.planetRim;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(0, 0, radius - 2.5, 0, Math.PI * 2);
  ctx.stroke();

  // Decorative craters/dots inside planet
  ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
  ctx.beginPath();
  ctx.arc(-radius * 0.34, radius * 0.22, radius * 0.19, 0, Math.PI * 2);
  ctx.arc(radius * 0.24, radius * 0.34, radius * 0.12, 0, Math.PI * 2);
  ctx.arc(-radius * 0.18, -radius * 0.36, radius * 0.1, 0, Math.PI * 2);
  ctx.fill();

  // Hungry Monster perched on top-right of planet
  const mAngle = -Math.PI * 0.24;
  ctx.save();
  ctx.translate(Math.cos(mAngle) * (radius + 6), Math.sin(mAngle) * (radius + 6));
  ctx.rotate(mAngle + Math.PI / 2);

  const chomp = 0.28 + 0.72 * (0.5 + 0.5 * Math.sin(time * 5.2));
  const mr = radius * 0.46;

  // Monster silhouette body
  ctx.fillStyle = palette.monsterBody;
  ctx.strokeStyle = palette.monsterBelly;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(0, -mr * 0.55, mr, Math.PI * 0.9, Math.PI * 2.1);
  ctx.lineTo(mr * 0.92, 5);
  ctx.lineTo(-mr * 0.92, 5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Little monster horns
  ctx.fillStyle = palette.monsterBody;
  ctx.beginPath();
  ctx.moveTo(-mr * 0.65, -mr * 1.32);
  ctx.lineTo(-mr * 0.95, -mr * 1.75);
  ctx.lineTo(-mr * 0.25, -mr * 1.48);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(mr * 0.65, -mr * 1.32);
  ctx.lineTo(mr * 0.95, -mr * 1.75);
  ctx.lineTo(mr * 0.25, -mr * 1.48);
  ctx.closePath();
  ctx.fill();

  // Wide chomping mouth
  const mouthH = mr * (0.28 + chomp * 0.52);
  ctx.fillStyle = palette.monsterBelly;
  roundRectPath(ctx, -mr * 0.68, -mr * 0.52 - mouthH * 0.35, mr * 1.36, mouthH, 8);
  ctx.fill();

  // Crisp white teeth
  ctx.fillStyle = '#fff5e1';
  const teethCount = 4;
  const mouthLeft = -mr * 0.56;
  const mouthTop = -mr * 0.52 - mouthH * 0.35;
  const toothW = (mr * 1.12) / teethCount;
  for (let i = 0; i < teethCount; i++) {
    const tx = mouthLeft + i * toothW;
    ctx.beginPath();
    ctx.moveTo(tx + 1, mouthTop);
    ctx.lineTo(tx + toothW * 0.5, mouthTop + Math.min(8, mouthH * 0.38));
    ctx.lineTo(tx + toothW - 1, mouthTop);
    ctx.closePath();
    ctx.fill();
  }

  // Expressive hungry googly eyes
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(-mr * 0.34, -mr * 1.05, mr * 0.24, 0, Math.PI * 2);
  ctx.arc(mr * 0.34, -mr * 1.05, mr * 0.24, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#150e21';
  const lookX = Math.sin(time * 2.1) * 2.5;
  ctx.beginPath();
  ctx.arc(-mr * 0.34 + lookX, -mr * 1.03, mr * 0.1, 0, Math.PI * 2);
  ctx.arc(mr * 0.34 + lookX, -mr * 1.03, mr * 0.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Orbiting Runner Silhouette sprinting around planet
  const runAngle = time * 1.35;
  const jumpArc = Math.max(0, Math.sin(time * 3.1)) * 18;
  const rx = Math.cos(runAngle) * (radius + 14 + jumpArc);
  const ry = Math.sin(runAngle) * (radius + 14 + jumpArc);

  ctx.save();
  ctx.translate(rx, ry);
  ctx.rotate(runAngle + Math.PI / 2);

  // Flowing cyan scarf
  ctx.strokeStyle = '#5cf2ff';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-4, 0);
  ctx.quadraticCurveTo(-15, -4 + Math.sin(time * 12) * 3, -24, 2);
  ctx.stroke();

  // Runner body
  ctx.fillStyle = '#140c1f';
  ctx.strokeStyle = '#5cf2ff';
  ctx.lineWidth = 2;
  roundRectPath(ctx, -9, -12, 18, 22, 8);
  ctx.fill();
  ctx.stroke();

  // Runner eyes
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(3, -4, 2.3, 0, Math.PI * 2);
  ctx.arc(7.5, -4, 2.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.restore();
}

// ============================================================================
// 1. In-Game HUD
// ============================================================================

export function renderHud(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  level: LevelState,
  player: PlayerState,
  run: RunState,
  muted: boolean
): void {
  ctx.save();
  const palette = getPalette(run.sectorIndex);
  const charDef = getCharacter(run.characterId);
  const now = level.timeElapsed;

  // --------------------------------------------------------------------------
  // Top-Left Panel: Hearts + Shield, Diamonds / Flavor / Sector, Relic Strip
  // --------------------------------------------------------------------------
  const tlX = 16;
  const tlY = 14;
  const maxPanelW = Math.min(420, width * 0.4);
  const shieldReserve = player.shieldActive ? (player.shieldTimer > 0 ? 72 : 44) : 16;
  const idealHeartSpacing = run.maxHp > 7 ? 20 : 24;
  const panelW = clamp(
    Math.max(265, run.maxHp * idealHeartSpacing + shieldReserve + 28),
    265,
    maxPanelW
  );
  const heartSpacing = Math.min(
    idealHeartSpacing,
    Math.max(14, (panelW - shieldReserve - 28) / Math.max(1, run.maxHp))
  );
  const panelH = 74;

  drawPanel(
    ctx,
    tlX,
    tlY,
    panelW,
    panelH,
    14,
    'rgba(17, 11, 28, 0.84)',
    palette.planetRim,
    2
  );

  // Row 1: Hearts + Shield badge
  const heartY = tlY + 23;
  for (let i = 0; i < run.maxHp; i++) {
    drawHeart(ctx, tlX + 22 + i * heartSpacing, heartY, 17, i < run.hp);
  }

  if (player.shieldActive) {
    const shieldX = tlX + 22 + run.maxHp * heartSpacing + 4;
    const shieldColor = player.aegisActive ? '#a29bfe' : '#5cf2ff';
    const hasTimer = player.shieldTimer > 0;
    const badgeW = hasTimer ? 58 : 30;
    drawPill(
      ctx,
      shieldX - 4,
      heartY - 12,
      badgeW,
      24,
      'rgba(92, 242, 255, 0.16)',
      shieldColor,
      1.6
    );
    drawShieldIcon(ctx, shieldX + 10, heartY, 15, shieldColor);
    if (hasTimer) {
      ctx.font = `800 11px ${FONT_SANS}`;
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${player.shieldTimer.toFixed(1)}s`, shieldX + 21, heartY + 0.5);
    }
  }

  // Row 2: Diamonds, Flavor, Sector badge
  const row2Y = tlY + 53;
  let cursorX = tlX + 16;

  // Diamonds
  drawDiamondIcon(ctx, cursorX + 6, row2Y, 14, palette.diamondColor);
  ctx.font = `800 14px ${FONT_SANS}`;
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  const diamondText = `${run.diamonds}`;
  ctx.fillText(diamondText, cursorX + 18, row2Y + 0.5);
  cursorX += 28 + ctx.measureText(diamondText).width;

  // Flavor badge (only when flavorTotal > 0)
  if (level.flavorTotal > 0) {
    const allFlavor = level.flavorCollected >= level.flavorTotal;
    const flavorText = `${level.flavorCollected}/${level.flavorTotal}`;
    ctx.font = `800 13px ${FONT_SANS}`;
    const fw = ctx.measureText(flavorText).width + 28;
    drawPill(
      ctx,
      cursorX,
      row2Y - 11,
      fw,
      22,
      allFlavor ? 'rgba(255, 221, 89, 0.25)' : 'rgba(255, 255, 255, 0.08)',
      allFlavor ? palette.flavorColor : 'rgba(255, 221, 89, 0.5)',
      1.3
    );
    drawStarIcon(ctx, cursorX + 12, row2Y, 6.5, 3, 5, palette.flavorColor);
    ctx.fillStyle = allFlavor ? '#ffeaa7' : '#fff5e1';
    ctx.fillText(flavorText, cursorX + 22, row2Y + 0.5);
    cursorX += fw + 8;
  }

  // Sector & node badge
  const nodeShort = NODE_META[level.nodeKind].short;
  const sectorLabel = `星域 ${run.sectorIndex + 1}/${run.totalSectors} · ${nodeShort}`;
  ctx.font = `700 12px ${FONT_SANS}`;
  const sw = ctx.measureText(sectorLabel).width + 16;
  const maxRem = tlX + panelW - 10 - cursorX;
  const drawSw = Math.min(sw, Math.max(70, maxRem));
  drawPill(
    ctx,
    cursorX,
    row2Y - 11,
    drawSw,
    22,
    'rgba(255, 255, 255, 0.1)',
    'rgba(255, 255, 255, 0.24)',
    1
  );
  ctx.fillStyle = palette.accent;
  ctx.textAlign = 'center';
  ctx.fillText(sectorLabel, cursorX + drawSw / 2, row2Y + 0.5, drawSw - 10);

  // Compact Relic Icon Strip below Top-Left Panel
  const ownedEntries = Object.entries(run.relicCounts).filter(([, c]) => c > 0);
  if (ownedEntries.length > 0) {
    const tile = 28;
    const gap = 6;
    const maxPerRow = Math.max(6, Math.floor(panelW / (tile + gap)));
    const stripY = tlY + panelH + 8;

    for (let i = 0; i < ownedEntries.length; i++) {
      const [relicId, count] = ownedEntries[i];
      const relic = getRelicById(relicId);
      if (!relic) continue;
      const col = i % maxPerRow;
      const row = Math.floor(i / maxPerRow);
      const rx = tlX + col * (tile + gap);
      const ry = stripY + row * (tile + gap);

      drawPanel(
        ctx,
        rx,
        ry,
        tile,
        tile,
        7,
        'rgba(18, 12, 30, 0.86)',
        relic.color,
        1.6,
        false
      );
      ctx.font = `700 14px ${FONT_SANS}`;
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(relic.icon, rx + tile / 2, ry + tile / 2 + 1);

      if (count > 1) {
        const bx = rx + tile - 10;
        const by = ry + tile - 10;
        drawPill(ctx, bx, by, 13, 12, relic.color);
        ctx.font = `900 9px ${FONT_SANS}`;
        ctx.fillStyle = '#140c1f';
        ctx.fillText(`${count}`, bx + 6.5, by + 6.5);
      }
    }
  }

  // --------------------------------------------------------------------------
  // Top-Center: Boss Status Bar & Stage Intro Banner
  // --------------------------------------------------------------------------
  let topCenterOffsetY = 14;

  if (level.monster.isBoss) {
    const bossBarW = clamp(width * 0.38, 300, 480);
    const bossBarH = 62;
    const bx = (width - bossBarW) / 2;
    const by = topCenterOffsetY;
    topCenterOffsetY += bossBarH + 10;

    if (level.monster.vulnerable) {
      // Pulsing golden feed-now banner!
      const pulse = 0.5 + 0.5 * Math.sin(now * 9);
      const glowColor = pulse > 0.5 ? '#ffeaa7' : '#ffbe55';
      drawPanel(
        ctx,
        bx,
        by,
        bossBarW,
        bossBarH,
        14,
        'rgba(40, 22, 10, 0.9)',
        glowColor,
        3
      );

      // Subtle animated golden sheen
      ctx.save();
      roundRectPath(ctx, bx + 2, by + 2, bossBarW - 4, bossBarH - 4, 12);
      ctx.clip();
      const sheenX = bx + ((now * 260) % (bossBarW + 180)) - 90;
      const sheenGrad = ctx.createLinearGradient(sheenX - 40, by, sheenX + 40, by);
      sheenGrad.addColorStop(0, 'rgba(255, 221, 89, 0)');
      sheenGrad.addColorStop(0.5, 'rgba(255, 221, 89, 0.25)');
      sheenGrad.addColorStop(1, 'rgba(255, 221, 89, 0)');
      ctx.fillStyle = sheenGrad;
      ctx.fillRect(bx, by, bossBarW, bossBarH);
      ctx.restore();

      ctx.font = `800 12px ${FONT_SANS}`;
      ctx.fillStyle = '#ffd166';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`★ ${level.monster.bossName || '星域巨兽'} ★`, width / 2, by + 18);

      ctx.font = `900 ${15 + Math.round(pulse)}px ${FONT_SANS}`;
      ctx.fillStyle = '#fff9db';
      ctx.fillText('护盾已破 · 跳进巨兽嘴里喂食!', width / 2, by + 42);
    } else {
      // Boss Parasitic Cores HP Bar
      const cores = level.monster.cores;
      let totalHp = 0;
      let totalMaxHp = 0;
      let aliveCores = 0;
      for (const c of cores) {
        totalMaxHp += c.maxHp;
        if (!c.dead) {
          totalHp += Math.max(0, c.hp);
          aliveCores++;
        }
      }
      const ratio = totalMaxHp > 0 ? clamp(totalHp / totalMaxHp, 0, 1) : 0;

      drawPanel(
        ctx,
        bx,
        by,
        bossBarW,
        bossBarH,
        14,
        'rgba(22, 11, 34, 0.88)',
        '#f368e0',
        2.2
      );

      // Header row: Boss Name + Core counter
      ctx.font = `900 14px ${FONT_SANS}`;
      ctx.fillStyle = '#ffeaf8';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(`☠ ${level.monster.bossName || '星域巨兽'}`, bx + 16, by + 20);

      ctx.font = `700 12px ${FONT_SANS}`;
      ctx.fillStyle = '#ff9ff3';
      ctx.textAlign = 'right';
      ctx.fillText(
        `寄生核心剩余 ${aliveCores}/${cores.length}`,
        bx + bossBarW - 16,
        by + 20
      );

      // Segmented HP Bar
      const barX = bx + 16;
      const barY = by + 36;
      const barW = bossBarW - 32;
      const barH = 14;
      roundRectPath(ctx, barX, barY, barW, barH, 7);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
      ctx.fill();

      if (ratio > 0) {
        const fillW = Math.max(10, barW * ratio);
        const fillGrad = ctx.createLinearGradient(barX, barY, barX + barW, barY);
        fillGrad.addColorStop(0, '#ff4d6d');
        fillGrad.addColorStop(1, '#f368e0');
        roundRectPath(ctx, barX, barY, fillW, barH, 7);
        ctx.fillStyle = fillGrad;
        ctx.fill();
      }

      // Core dividers
      if (cores.length > 1) {
        ctx.strokeStyle = 'rgba(18, 10, 28, 0.85)';
        ctx.lineWidth = 2;
        for (let i = 1; i < cores.length; i++) {
          const sx = barX + (barW * i) / cores.length;
          ctx.beginPath();
          ctx.moveTo(sx, barY);
          ctx.lineTo(sx, barY + barH);
          ctx.stroke();
        }
      }

      roundRectPath(ctx, barX, barY, barW, barH, 7);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
  }

  if (level.stageBannerTimer > 0 && level.stageTitle) {
    const fadeIn = clamp((2.6 - level.stageBannerTimer) * 3.5, 0, 1);
    const fadeOut = clamp(level.stageBannerTimer / 0.65, 0, 1);
    const alpha = Math.min(fadeIn, fadeOut);

    ctx.save();
    ctx.globalAlpha = alpha;
    const bannerW = clamp(width * 0.36, 260, 420);
    const bannerH = 54;
    const bx = (width - bannerW) / 2;
    const by = topCenterOffsetY + (1 - alpha) * -10;

    drawPanel(
      ctx,
      bx,
      by,
      bannerW,
      bannerH,
      14,
      'rgba(18, 11, 30, 0.88)',
      palette.accent,
      2
    );

    ctx.font = `900 18px ${FONT_SANS}`;
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(level.stageTitle, width / 2, by + 22, bannerW - 24);

    ctx.font = `700 11px ${FONT_SANS}`;
    ctx.fillStyle = palette.planetRim;
    ctx.fillText(palette.name, width / 2, by + 42);
    ctx.restore();
  }

  // --------------------------------------------------------------------------
  // Top-Right: Audio Badge + Concise Control Hint
  // --------------------------------------------------------------------------
  const trPad = 16;
  const audioText = muted ? '[M] 音效: 关' : '[M] 音效: 开';
  ctx.font = `800 12px ${FONT_SANS}`;
  const audioW = ctx.measureText(audioText).width + 30;
  const audioX = width - trPad - audioW;
  const audioY = 14;

  drawPill(
    ctx,
    audioX,
    audioY,
    audioW,
    28,
    'rgba(17, 11, 28, 0.82)',
    muted ? 'rgba(255, 255, 255, 0.25)' : '#55efc4',
    1.5
  );
  // Status dot
  ctx.fillStyle = muted ? '#8a8298' : '#55efc4';
  ctx.beginPath();
  ctx.arc(audioX + 13, audioY + 14, 4, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = muted ? '#b2a8c2' : '#ffffff';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(audioText, audioX + 22, audioY + 14.5);

  const hintText = 'A/D 跑 · Space 跳 · J/Z 锁敌射';
  ctx.font = `700 11.5px ${FONT_SANS}`;
  const hintW = ctx.measureText(hintText).width + 24;
  const hintX = width - trPad - hintW;
  const hintY = audioY + 34;

  drawPill(
    ctx,
    hintX,
    hintY,
    hintW,
    24,
    'rgba(17, 11, 28, 0.72)',
    'rgba(255, 255, 255, 0.18)',
    1
  );
  ctx.fillStyle = 'rgba(245, 239, 250, 0.88)';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(hintText, hintX + hintW / 2, hintY + 12.5);

  // --------------------------------------------------------------------------
  // Bottom-Center: Cooldown Skill Bar (3 crisp slots)
  // --------------------------------------------------------------------------
  const slotW = width < 1000 ? 156 : 178;
  const slotH = 66;
  const slotGap = 12;
  const dockPad = 10;
  const dockW = slotW * 3 + slotGap * 2 + dockPad * 2;
  const dockH = slotH + dockPad * 2;
  const dockX = (width - dockW) / 2;
  const dockY = height - dockH - 14;

  drawPanel(
    ctx,
    dockX,
    dockY,
    dockW,
    dockH,
    18,
    'rgba(14, 9, 24, 0.84)',
    'rgba(255, 255, 255, 0.2)',
    1.8
  );

  // Slot 1: Auto-Lock Primary Weapon
  const s1X = dockX + dockPad;
  const sY = dockY + dockPad;
  const weaponMeta = WEAPON_INFO[player.weaponId];
  const hasLock = level.lockTarget !== null;

  drawSkillSlot(ctx, {
    x: s1X,
    y: sY,
    w: slotW,
    h: slotH,
    keyText: 'J/Z',
    title: weaponMeta.name,
    accent: weaponMeta.color,
    ready: true,
    progress: player.fireCooldown > 0 ? clamp(1 - player.fireCooldown / 0.35, 0.25, 1) : 1,
    statusText: hasLock ? '锁定开火' : '自动锁敌',
    statusHighlight: hasLock,
    activePulse: hasLock ? 0.5 + 0.5 * Math.sin(now * 10) : 0,
  });

  // Slot 2: Shared Mobility Skill (Phase Dash)
  const s2X = s1X + slotW + slotGap;
  const dashReady = player.dashCooldown <= 0;
  const dashProgress =
    player.dashMaxCooldown > 0
      ? clamp(1 - player.dashCooldown / player.dashMaxCooldown, 0, 1)
      : 1;
  const dashActive = player.dashTimer > 0;

  drawSkillSlot(ctx, {
    x: s2X,
    y: sY,
    w: slotW,
    h: slotH,
    keyText: 'K/Shift',
    title: SHARED_DASH_NAME,
    accent: '#5cf2ff',
    ready: dashReady,
    progress: dashActive ? 1 : dashProgress,
    statusText: dashActive
      ? '冲刺中!'
      : dashReady
        ? '就绪'
        : `${player.dashCooldown.toFixed(1)}s`,
    statusHighlight: dashReady || dashActive,
    activePulse: dashActive ? 1 : dashReady ? 0.4 + 0.4 * Math.sin(now * 5) : 0,
  });

  // Slot 3: Character Unique Tactical Skill
  const s3X = s2X + slotW + slotGap;
  const tacReady = player.tacticalCooldown <= 0;
  const tacProgress =
    player.tacticalMaxCooldown > 0
      ? clamp(1 - player.tacticalCooldown / player.tacticalMaxCooldown, 0, 1)
      : 1;

  let tacActiveText: string | null = null;
  if (level.chronoTimer > 0) {
    tacActiveText = `缓滞 ${level.chronoTimer.toFixed(1)}s`;
  } else if (player.aegisActive && player.shieldTimer > 0) {
    tacActiveText = `护盾 ${player.shieldTimer.toFixed(1)}s`;
  } else if (player.aegisActive) {
    tacActiveText = '护盾生效';
  }

  drawSkillSlot(ctx, {
    x: s3X,
    y: sY,
    w: slotW,
    h: slotH,
    keyText: 'L/E',
    title: charDef.tacticalSkillName,
    accent: charDef.accentColor,
    ready: tacReady,
    progress: tacActiveText ? 1 : tacProgress,
    statusText: tacActiveText
      ? tacActiveText
      : tacReady
        ? '就绪'
        : `${player.tacticalCooldown.toFixed(1)}s`,
    statusHighlight: tacReady || tacActiveText !== null,
    activePulse:
      tacActiveText !== null
        ? 0.65 + 0.35 * Math.sin(now * 10)
        : tacReady
          ? 0.35 + 0.35 * Math.sin(now * 4.6)
          : 0,
  });

  ctx.restore();
}

interface SkillSlotParams {
  x: number;
  y: number;
  w: number;
  h: number;
  keyText: string;
  title: string;
  accent: string;
  ready: boolean;
  progress: number;
  statusText: string;
  statusHighlight: boolean;
  activePulse: number;
}

function drawSkillSlot(ctx: CanvasRenderingContext2D, p: SkillSlotParams): void {
  ctx.save();

  // Base card fill
  roundRectPath(ctx, p.x, p.y, p.w, p.h, 12);
  ctx.fillStyle = p.ready
    ? 'rgba(30, 21, 48, 0.94)'
    : 'rgba(18, 13, 28, 0.92)';
  ctx.fill();

  // Cooldown / Active Fill Sweep inside clip
  ctx.save();
  roundRectPath(ctx, p.x + 1, p.y + 1, p.w - 2, p.h - 2, 11);
  ctx.clip();

  if (!p.ready) {
    // Rising progress bar fill
    const fillH = (p.h - 2) * p.progress;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.fillRect(p.x + 1, p.y + p.h - 1 - fillH, p.w - 2, fillH);
    // Crisp progress edge line
    ctx.fillStyle = p.accent;
    ctx.globalAlpha = 0.7;
    ctx.fillRect(p.x + 1, p.y + p.h - 3, (p.w - 2) * p.progress, 3);
  } else {
    // Ready subtle glow band along bottom
    ctx.fillStyle = p.accent;
    ctx.globalAlpha = 0.14 + p.activePulse * 0.14;
    ctx.fillRect(p.x + 1, p.y + 1, p.w - 2, p.h - 2);
    ctx.globalAlpha = 0.95;
    ctx.fillRect(p.x + 1, p.y + p.h - 3.5, p.w - 2, 3.5);
  }
  ctx.restore();

  // Border (bright glowing when ready/active)
  if (p.statusHighlight && p.activePulse > 0) {
    ctx.shadowColor = p.accent;
    ctx.shadowBlur = 10 * p.activePulse;
  }
  roundRectPath(ctx, p.x, p.y, p.w, p.h, 12);
  ctx.strokeStyle = p.statusHighlight ? p.accent : 'rgba(255, 255, 255, 0.22)';
  ctx.lineWidth = p.statusHighlight ? 2.2 : 1.4;
  ctx.stroke();
  ctx.shadowBlur = 0;

  // Top row: Keycap on left + Status pill on right
  drawKeycap(ctx, p.keyText, p.x + 9, p.y + 8, 20, p.statusHighlight ? p.accent : undefined);

  ctx.font = `800 11.5px ${FONT_SANS}`;
  const stW = ctx.measureText(p.statusText).width + 14;
  const stX = p.x + p.w - stW - 8;
  const stY = p.y + 8;
  drawPill(
    ctx,
    stX,
    stY,
    stW,
    20,
    p.statusHighlight ? 'rgba(255, 255, 255, 0.16)' : 'rgba(0, 0, 0, 0.45)',
    p.statusHighlight ? p.accent : 'rgba(255, 255, 255, 0.18)',
    1
  );
  ctx.fillStyle = p.statusHighlight ? '#ffffff' : '#c6bdd4';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(p.statusText, stX + stW / 2, stY + 10.5);

  // Bottom row: Skill Name
  ctx.font = `800 14px ${FONT_SANS}`;
  ctx.fillStyle = p.statusHighlight ? '#ffffff' : 'rgba(255, 255, 255, 0.68)';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(p.title, p.x + 10, p.y + p.h - 19, p.w - 20);

  ctx.restore();
}

// ============================================================================
// 2. Menu Screens
// ============================================================================

export function renderMenuScreen(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  screen: GameScreen,
  run: RunState | null,
  ui: UiState,
  time: number
): void {
  ctx.save();
  switch (screen) {
    case 'TITLE':
      renderTitleScreen(ctx, width, height, ui, time);
      break;
    case 'CHAR_SELECT':
      renderCharSelectScreen(ctx, width, height, ui, time);
      break;
    case 'MAP':
      if (run) renderMapScreen(ctx, width, height, run, ui, time);
      break;
    case 'REWARD':
      if (run) renderRewardScreen(ctx, width, height, run, ui, time);
      break;
    case 'SHOP':
      if (run) renderShopScreen(ctx, width, height, run, ui, time);
      break;
    case 'VICTORY':
      renderEndScreen(ctx, width, height, run, ui, time, true);
      break;
    case 'GAME_OVER':
      renderEndScreen(ctx, width, height, run, ui, time, false);
      break;
    case 'PLAYING':
      break;
  }
  ctx.restore();
}

// ----------------------------------------------------------------------------
// TITLE SCREEN
// ----------------------------------------------------------------------------

function renderTitleScreen(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  ui: UiState,
  time: number
): void {
  const palette = getPalette(0);
  drawMenuBackdrop(ctx, width, height, palette, time, 'normal');

  const compact = height < 680;
  const titleSize = clamp(Math.floor(width * 0.058), 40, 74);
  const titleY = compact ? height * 0.14 : height * 0.155;

  // Big Punchy Title with iconic chunky drop-shadow
  ctx.save();
  ctx.font = `900 ${titleSize}px ${FONT_DISPLAY}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const titleText = 'THEY NEED TO BE FED';

  ctx.fillStyle = '#1d1626';
  ctx.fillText(titleText, width / 2 + 5, titleY + 6, width - 60);
  ctx.lineWidth = 8;
  ctx.strokeStyle = '#1d1626';
  ctx.lineJoin = 'round';
  ctx.strokeText(titleText, width / 2, titleY, width - 60);

  ctx.fillStyle = '#fff5e1';
  ctx.fillText(titleText, width / 2, titleY, width - 60);

  // Tilted "ROGUE EDITION" accent badge
  const badgeW = 196;
  const badgeH = 32;
  ctx.save();
  ctx.translate(width / 2, titleY + titleSize * 0.62);
  ctx.rotate(-0.028);
  drawPill(ctx, -badgeW / 2, -badgeH / 2, badgeW, badgeH, '#1d1626', '#ffdd59', 2.5);
  ctx.font = `900 15px ${FONT_DISPLAY}`;
  ctx.fillStyle = '#ffdd59';
  ctx.fillText('★ ROGUE EDITION ★', 0, 1);
  ctx.restore();
  ctx.restore();

  // Center Animated Mini Planet with Chomping Monster & Orbiting Runner
  const dioramaR = clamp(Math.min(width, height) * 0.125, 58, 94);
  const dioramaY = height * (compact ? 0.49 : 0.495);
  drawMiniTitleDiorama(ctx, width / 2, dioramaY, dioramaR, palette, time);

  // Best Record Badge (if player has cleared >= 1 stage)
  let ctaY = height * (compact ? 0.77 : 0.765);
  if (ui.bestStages > 0) {
    const recY = dioramaY + dioramaR * 1.62 + 8;
    const displaySector = Math.max(1, ui.bestSector);
    const recText = `最佳纪录 · 星域 ${displaySector} · 累计喂食 ${ui.bestStages} 关`;
    ctx.font = `800 13px ${FONT_SANS}`;
    const rw = ctx.measureText(recText).width + 36;
    drawPill(
      ctx,
      (width - rw) / 2,
      recY - 14,
      rw,
      28,
      'rgba(22, 13, 36, 0.82)',
      '#ffdd59',
      1.6
    );
    ctx.fillStyle = '#ffdd59';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(recText, width / 2, recY + 0.5);
    ctaY = Math.max(ctaY, recY + 40);
  }

  // Pulsing Primary CTA Button
  const pulse = 0.5 + 0.5 * Math.sin(time * 4.8);
  const ctaW = clamp(width * 0.36, 320, 420);
  const ctaH = 52;
  const scaleBump = 1 + pulse * 0.025;

  ctx.save();
  ctx.translate(width / 2, ctaY);
  ctx.scale(scaleBump, scaleBump);
  ctx.shadowColor = 'rgba(255, 221, 89, 0.55)';
  ctx.shadowBlur = 12 + pulse * 14;
  drawPill(ctx, -ctaW / 2, -ctaH / 2, ctaW, ctaH, '#1d1626', '#fff5e1', 3);
  ctx.shadowBlur = 0;

  ctx.font = `900 18px ${FONT_SANS}`;
  ctx.fillStyle = '#fff5e1';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('▶  按 Space / Enter 选择角色开局  ◀', 0, 1);
  ctx.restore();

  // Full-Keyboard Control Reference Strip
  drawFooterHint(
    ctx,
    width,
    height,
    '←/→ 或 A/D 绕星跑  |  Space/W 跳跃  |  J/Z 自动锁敌攻击  |  K/Shift 相位冲刺  |  L/E 角色战术技'
  );
}

// ----------------------------------------------------------------------------
// CHARACTER SELECT SCREEN
// ----------------------------------------------------------------------------

function renderCharSelectScreen(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  ui: UiState,
  time: number
): void {
  const palette = getPalette(0);
  drawMenuBackdrop(ctx, width, height, palette, time, 'normal');

  const compact = height < 680;
  const headerY = compact ? 30 : 42;

  ctx.font = `900 ${clamp(Math.floor(width * 0.03), 26, 38)}px ${FONT_SANS}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#1d1626';
  ctx.fillText('选择你的星际献祭者', width / 2 + 2, headerY + 3);
  ctx.fillStyle = '#fff5e1';
  ctx.fillText('选择你的星际献祭者', width / 2, headerY);

  const subText = `全角色共有位移技 [K/Shift] ${SHARED_DASH_NAME} · 各自拥有专属主武器与 [L/E] 战术技`;
  ctx.font = `700 13px ${FONT_SANS}`;
  const subW = Math.min(width - 48, ctx.measureText(subText).width + 36);
  drawPill(
    ctx,
    (width - subW) / 2,
    headerY + 24,
    subW,
    26,
    'rgba(18, 11, 30, 0.75)',
    'rgba(255, 255, 255, 0.22)',
    1.2
  );
  ctx.fillStyle = '#ffecc7';
  ctx.fillText(subText, width / 2, headerY + 37.5, subW - 18);

  // 4 Character Cards Row
  const marginX = clamp(width * 0.04, 24, 60);
  const gap = clamp(width * 0.018, 12, 22);
  const maxRowW = Math.min(width - marginX * 2, 1240);
  const cardW = (maxRowW - gap * 3) / 4;
  const startX = (width - maxRowW) / 2;
  const topY = headerY + (compact ? 64 : 76);
  const cardH = clamp(height - topY - 68, 360, 480);

  for (let i = 0; i < CHARACTERS.length; i++) {
    const char = CHARACTERS[i];
    const selected = i === ui.selectedIndex;
    const hovered = i === ui.hoveredIndex && !selected;
    const cx = startX + i * (cardW + gap);
    const lift = selected ? -10 : hovered ? -4 : 0;
    const cy = topY + lift;

    ctx.save();
    if (selected) {
      ctx.shadowColor = char.accentColor;
      ctx.shadowBlur = 24;
    }
    drawPanel(
      ctx,
      cx,
      cy,
      cardW,
      cardH,
      18,
      selected ? 'rgba(21, 14, 36, 0.95)' : 'rgba(17, 11, 28, 0.86)',
      selected ? char.accentColor : hovered ? 'rgba(255,255,255,0.45)' : 'rgba(255, 255, 255, 0.18)',
      selected ? 3.2 : 1.6,
      !selected
    );
    ctx.shadowBlur = 0;

    // Selected badge at top edge
    if (selected) {
      const tagW = 82;
      drawPill(ctx, cx + (cardW - tagW) / 2, cy - 12, tagW, 22, char.accentColor);
      ctx.font = `900 11px ${FONT_SANS}`;
      ctx.fillStyle = '#150e21';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('★ 已选中 ★', cx + cardW / 2, cy - 0.5);
    }

    // Portrait Stage
    const stageR = compact ? 36 : 44;
    const stageCY = cy + (compact ? 52 : 64);
    const radial = ctx.createRadialGradient(
      cx + cardW / 2,
      stageCY,
      4,
      cx + cardW / 2,
      stageCY,
      stageR
    );
    radial.addColorStop(0, selected ? 'rgba(255, 255, 255, 0.22)' : 'rgba(255, 255, 255, 0.08)');
    radial.addColorStop(1, 'rgba(15, 10, 26, 0.5)');
    ctx.fillStyle = radial;
    ctx.beginPath();
    ctx.arc(cx + cardW / 2, stageCY, stageR, 0, Math.PI * 2);
    ctx.fill();

    drawCharacterPortrait(
      ctx,
      char,
      cx + cardW / 2,
      stageCY,
      compact ? 0.92 : 1.08,
      time,
      selected
    );

    // Name & Title
    let yCursor = stageCY + stageR + (compact ? 14 : 18);
    ctx.font = `900 ${compact ? 18 : 21}px ${FONT_SANS}`;
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(char.name, cx + cardW / 2, yCursor);

    yCursor += compact ? 20 : 23;
    ctx.font = `800 12px ${FONT_SANS}`;
    ctx.fillStyle = char.accentColor;
    ctx.fillText(char.title, cx + cardW / 2, yCursor);

    // HP & Speed pills
    yCursor += compact ? 16 : 20;
    const statW = (cardW - 30) / 2;
    drawPill(
      ctx,
      cx + 12,
      yCursor,
      statW,
      22,
      'rgba(255, 77, 109, 0.16)',
      'rgba(255, 77, 109, 0.5)',
      1
    );
    ctx.font = `800 11.5px ${FONT_SANS}`;
    ctx.fillStyle = '#ffd1dc';
    ctx.fillText(`♥ 生命 ${char.maxHp}`, cx + 12 + statW / 2, yCursor + 11.5);

    drawPill(
      ctx,
      cx + 18 + statW,
      yCursor,
      statW,
      22,
      'rgba(92, 242, 255, 0.14)',
      'rgba(92, 242, 255, 0.45)',
      1
    );
    ctx.fillStyle = '#baf7ff';
    ctx.fillText(`⚡ 移速 ${char.moveSpeed}`, cx + 18 + statW * 1.5, yCursor + 11.5);

    const innerX = cx + 12;
    const innerW = cardW - 24;
    yCursor += 30;

    // Starter Weapon Box
    const wepH = compact ? 64 : 74;
    drawPanel(
      ctx,
      innerX,
      yCursor,
      innerW,
      wepH,
      10,
      'rgba(255, 255, 255, 0.06)',
      'rgba(255, 255, 255, 0.14)',
      1,
      false
    );
    ctx.font = `800 12px ${FONT_SANS}`;
    ctx.fillStyle = char.accentColor;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(`[J/Z] ${char.weaponName}`, innerX + 9, yCursor + 7, innerW - 18);

    ctx.font = `500 ${compact ? 11 : 11.5}px ${FONT_SANS}`;
    ctx.fillStyle = 'rgba(242, 236, 250, 0.85)';
    drawWrappedText(
      ctx,
      char.weaponDesc,
      innerX + 9,
      yCursor + 25,
      innerW - 18,
      compact ? 14 : 15.5,
      'left',
      3
    );

    yCursor += wepH + 7;

    // Shared Mobility Skill Pill
    const dashPillH = 24;
    drawPill(
      ctx,
      innerX,
      yCursor,
      innerW,
      dashPillH,
      'rgba(92, 242, 255, 0.12)',
      'rgba(92, 242, 255, 0.38)',
      1
    );
    ctx.font = `700 11px ${FONT_SANS}`;
    ctx.fillStyle = '#9ff7ff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      `[K/Shift] ${SHARED_DASH_NAME} · CD ${SHARED_DASH_COOLDOWN.toFixed(1)}s`,
      innerX + innerW / 2,
      yCursor + dashPillH / 2 + 0.5,
      innerW - 12
    );

    yCursor += dashPillH + 7;

    // Unique Tactical Skill Box (fills remaining height cleanly)
    const tacH = Math.max(66, cy + cardH - yCursor - 12);
    drawPanel(
      ctx,
      innerX,
      yCursor,
      innerW,
      tacH,
      10,
      selected ? 'rgba(255, 255, 255, 0.1)' : 'rgba(255, 255, 255, 0.05)',
      selected ? char.accentColor : 'rgba(255, 255, 255, 0.18)',
      1.3,
      false
    );

    ctx.font = `800 12px ${FONT_SANS}`;
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(`[L/E] ${char.tacticalSkillName}`, innerX + 9, yCursor + 7, innerW - 60);

    // CD Pill
    const cdText = `${char.tacticalSkillCooldown.toFixed(1)}s`;
    ctx.font = `800 10.5px ${FONT_SANS}`;
    const cdW = ctx.measureText(cdText).width + 12;
    drawPill(
      ctx,
      innerX + innerW - cdW - 7,
      yCursor + 6,
      cdW,
      17,
      char.accentColor
    );
    ctx.fillStyle = '#150e21';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(cdText, innerX + innerW - cdW / 2 - 7, yCursor + 15);

    ctx.font = `500 ${compact ? 11 : 11.5}px ${FONT_SANS}`;
    ctx.fillStyle = 'rgba(245, 240, 252, 0.9)';
    drawWrappedText(
      ctx,
      char.tacticalSkillDesc,
      innerX + 9,
      yCursor + 26,
      innerW - 18,
      compact ? 14 : 15.5,
      'left',
      4
    );

    ctx.restore();
  }

  drawFooterHint(
    ctx,
    width,
    height,
    '←/→ 或 A/D 切换角色  ·  Space / Enter 确认开局  ·  Esc 返回标题'
  );
}

// ----------------------------------------------------------------------------
// SECTOR MAP SCREEN
// ----------------------------------------------------------------------------

function renderMapScreen(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  run: RunState,
  ui: UiState,
  time: number
): void {
  const palette = getPalette(run.sectorIndex);
  const charDef = getCharacter(run.characterId);
  drawMenuBackdrop(ctx, width, height, palette, time, 'normal');

  // Top Header + Run Status Strip
  const padX = clamp(width * 0.04, 20, 56);
  const topY = 18;
  const headerH = 62;
  drawPanel(
    ctx,
    padX,
    topY,
    width - padX * 2,
    headerH,
    16,
    'rgba(17, 11, 28, 0.86)',
    palette.planetRim,
    2
  );

  // Left: Sector Name
  ctx.font = `900 20px ${FONT_SANS}`;
  ctx.fillStyle = '#fff5e1';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(
    `星域 ${run.sectorIndex + 1}/${run.totalSectors} · ${palette.name}`,
    padX + 20,
    topY + 24
  );

  ctx.font = `700 12px ${FONT_SANS}`;
  ctx.fillStyle = palette.planetRim;
  ctx.fillText('星图导航 · 选择下一个跃迁节点', padX + 20, topY + 46);

  // Right: Run Status Info
  const totalRelics = Object.values(run.relicCounts).reduce((a, b) => a + b, 0);
  const rightEnd = width - padX - 18;

  ctx.textAlign = 'right';
  ctx.font = `800 13.5px ${FONT_SANS}`;
  ctx.fillStyle = '#ffffff';
  const statusLine1 = `${charDef.name}  ·  ${WEAPON_INFO[run.weaponId].name}`;
  ctx.fillText(statusLine1, rightEnd, topY + 21);

  ctx.font = `800 13px ${FONT_SANS}`;
  const hpStr = `♥ ${run.hp}/${run.maxHp}`;
  const diaStr = `◆ ${run.diamonds}`;
  const relStr = `✦ 遗物 ${totalRelics}`;
  const sep = '   ·   ';
  const relW = ctx.measureText(relStr).width;
  const sepW = ctx.measureText(sep).width;
  const diaW = ctx.measureText(diaStr).width;

  ctx.fillStyle = '#f3b8ff';
  ctx.fillText(relStr, rightEnd, topY + 44);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.fillText(sep, rightEnd - relW, topY + 44);
  ctx.fillStyle = palette.diamondColor;
  ctx.fillText(diaStr, rightEnd - relW - sepW, topY + 44);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.fillText(sep, rightEnd - relW - sepW - diaW, topY + 44);
  ctx.fillStyle = '#ff8fa3';
  ctx.fillText(hpStr, rightEnd - relW - sepW * 2 - diaW, topY + 44);

  // Constellation Graph Container
  const mapTop = topY + headerH + 16;
  const tooltipH = 82;
  const mapH = Math.max(240, height - mapTop - tooltipH - 64);
  const mapW = width - padX * 2;
  drawPanel(
    ctx,
    padX,
    mapTop,
    mapW,
    mapH,
    20,
    'rgba(13, 8, 24, 0.84)',
    'rgba(255, 255, 255, 0.18)',
    1.8
  );

  // Subtle decorative star grid rings inside chart
  ctx.save();
  roundRectPath(ctx, padX + 2, mapTop + 2, mapW - 4, mapH - 4, 18);
  ctx.clip();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.045)';
  ctx.lineWidth = 1.5;
  for (let r = 1; r <= 4; r++) {
    ctx.beginPath();
    ctx.arc(padX + mapW * 0.5, mapTop + mapH * 0.5, r * Math.min(mapW, mapH) * 0.24, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();

  // Compute Node Screen Positions (5 layers left-to-right)
  const nodes = run.sectorMap.nodes;
  const maxLayer = nodes.reduce((m, n) => Math.max(m, n.layer), 4);
  const layerGroups = new Map<number, MapNode[]>();
  for (const node of nodes) {
    const arr = layerGroups.get(node.layer) ?? [];
    arr.push(node);
    layerGroups.set(node.layer, arr);
  }
  for (const arr of layerGroups.values()) {
    arr.sort((a, b) => a.lane - b.lane);
  }

  const posMap = new Map<string, { x: number; y: number }>();
  const graphPadX = clamp(mapW * 0.1, 64, 120);
  const graphPadY = clamp(mapH * 0.18, 46, 80);
  const usableW = mapW - graphPadX * 2;
  const usableH = mapH - graphPadY * 2;

  for (let layer = 0; layer <= maxLayer; layer++) {
    const group = layerGroups.get(layer) ?? [];
    const lx = padX + graphPadX + (usableW * layer) / Math.max(1, maxLayer);

    // Subtle layer label along top of star chart
    ctx.font = `700 11px ${FONT_SANS}`;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.34)';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(layer === maxLayer ? '终局 BOSS' : `第 ${layer + 1} 层`, lx, mapTop + 20);

    for (let idx = 0; idx < group.length; idx++) {
      const node = group[idx];
      const frac = group.length === 1 ? 0.5 : idx / (group.length - 1);
      const ly = mapTop + graphPadY + usableH * frac;
      posMap.set(node.id, { x: lx, y: ly });
    }
  }

  const selectableIds = getSelectableNodeIds(run.sectorMap);
  const selectedId =
    selectableIds.length > 0
      ? selectableIds[clamp(ui.selectedIndex, 0, selectableIds.length - 1)]
      : null;

  // Draw Glowing Connecting Paths
  for (const node of nodes) {
    const from = posMap.get(node.id);
    if (!from) continue;

    for (const nextId of node.nextIds) {
      const to = posMap.get(nextId);
      if (!to) continue;

      const isFromCurrent = node.id === run.sectorMap.currentNodeId;
      const isSelectableEdge = isFromCurrent && selectableIds.includes(nextId);
      const isSelectedEdge = isFromCurrent && nextId === selectedId;
      const targetNode = nodes.find((n) => n.id === nextId);
      const isTraversed = node.cleared && (targetNode?.cleared || targetNode?.id === run.sectorMap.currentNodeId);

      ctx.save();
      ctx.beginPath();
      const ctrlX = (from.x + to.x) / 2;
      ctx.moveTo(from.x, from.y);
      ctx.bezierCurveTo(ctrlX, from.y, ctrlX, to.y, to.x, to.y);

      if (isSelectedEdge) {
        ctx.shadowColor = '#ffd166';
        ctx.shadowBlur = 12;
        ctx.strokeStyle = '#ffd166';
        ctx.lineWidth = 4;
        ctx.setLineDash([10, 6]);
        ctx.lineDashOffset = -time * 36;
      } else if (isSelectableEdge) {
        ctx.strokeStyle = 'rgba(92, 242, 255, 0.72)';
        ctx.lineWidth = 2.6;
        ctx.setLineDash([7, 6]);
        ctx.lineDashOffset = -time * 24;
      } else if (isTraversed) {
        ctx.strokeStyle = 'rgba(85, 239, 196, 0.65)';
        ctx.lineWidth = 3;
      } else {
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
        ctx.lineWidth = 1.8;
      }
      ctx.stroke();
      ctx.restore();
    }
  }

  // Draw Star Nodes
  for (const node of nodes) {
    const pos = posMap.get(node.id);
    if (!pos) continue;
    const meta = NODE_META[node.kind];
    const isCurrent = node.id === run.sectorMap.currentNodeId;
    const isSelectable = selectableIds.includes(node.id);
    const isSelected = node.id === selectedId;
    const baseR = node.kind === 'boss' ? 30 : 22;

    ctx.save();
    ctx.translate(pos.x, pos.y);

    // Selection reticle & pulsing halo
    if (isSelected) {
      const pulse = 0.5 + 0.5 * Math.sin(time * 6.5);
      ctx.save();
      ctx.rotate(time * 1.4);
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = 2.6;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.arc(0, 0, baseR + 11 + pulse * 3, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      ctx.shadowColor = '#ffd166';
      ctx.shadowBlur = 22;
    } else if (isSelectable) {
      const pulse = 0.5 + 0.5 * Math.sin(time * 4 + node.lane);
      ctx.strokeStyle = meta.color;
      ctx.globalAlpha = 0.45 + pulse * 0.35;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, baseR + 7 + pulse * 2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    // Node circle body
    ctx.beginPath();
    ctx.arc(0, 0, baseR, 0, Math.PI * 2);
    ctx.fillStyle = node.cleared
      ? 'rgba(25, 36, 38, 0.92)'
      : isSelected
        ? '#261740'
        : isSelectable
          ? '#1e1433'
          : 'rgba(18, 13, 28, 0.85)';
    ctx.fill();
    ctx.shadowBlur = 0;

    ctx.strokeStyle = isSelected
      ? '#ffd166'
      : isCurrent
        ? '#55efc4'
        : node.cleared
          ? 'rgba(85, 239, 196, 0.65)'
          : isSelectable
            ? meta.color
            : 'rgba(255, 255, 255, 0.25)';
    ctx.lineWidth = isSelected ? 3.5 : isSelectable || isCurrent ? 2.6 : 1.6;
    ctx.stroke();

    // Node Geometric Icon
    drawMapNodeIcon(ctx, node.kind, baseR * 0.56, node.cleared ? '#74b8a6' : meta.color);

    // Cleared Checkmark Badge
    if (node.cleared) {
      ctx.fillStyle = '#55efc4';
      ctx.beginPath();
      ctx.arc(baseR * 0.72, -baseR * 0.72, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = `900 11px ${FONT_SANS}`;
      ctx.fillStyle = '#12211e';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('✓', baseR * 0.72, -baseR * 0.72 + 0.5);
    }

    // Current Marker
    if (isCurrent) {
      drawPill(ctx, -22, -baseR - 22, 44, 17, '#55efc4');
      ctx.font = `900 10px ${FONT_SANS}`;
      ctx.fillStyle = '#10212b';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('当前', 0, -baseR - 13);
    }

    // Label below node
    ctx.font = `${isSelected ? '900' : '700'} 11.5px ${FONT_SANS}`;
    ctx.fillStyle = isSelected
      ? '#ffeaa7'
      : isSelectable
        ? '#ffffff'
        : 'rgba(255, 255, 255, 0.55)';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(meta.name, 0, baseR + 8);

    ctx.restore();
  }

  // Bottom Tooltip Card for Highlighted Selectable Node
  const tipY = mapTop + mapH + 12;
  const selectedNode = nodes.find((n) => n.id === selectedId) ?? null;
  const tipMeta = selectedNode ? NODE_META[selectedNode.kind] : null;

  drawPanel(
    ctx,
    padX,
    tipY,
    mapW,
    tooltipH,
    16,
    'rgba(18, 11, 30, 0.88)',
    tipMeta ? tipMeta.color : 'rgba(255, 255, 255, 0.2)',
    2
  );

  if (selectedNode && tipMeta) {
    ctx.save();
    ctx.translate(padX + 42, tipY + tooltipH / 2);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.beginPath();
    ctx.arc(0, 0, 24, 0, Math.PI * 2);
    ctx.fill();
    drawMapNodeIcon(ctx, selectedNode.kind, 15, tipMeta.color);
    ctx.restore();

    ctx.font = `900 16px ${FONT_SANS}`;
    ctx.fillStyle = tipMeta.color;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(
      `目标星系：${tipMeta.name}（第 ${selectedNode.layer + 1} 层）`,
      padX + 80,
      tipY + 14
    );

    ctx.font = `500 13px ${FONT_SANS}`;
    ctx.fillStyle = '#eef2fa';
    drawWrappedText(
      ctx,
      tipMeta.desc,
      padX + 80,
      tipY + 38,
      mapW - 260,
      18,
      'left',
      2
    );

    // Action Pill on Right
    const btnW = 148;
    const btnH = 38;
    const btnX = padX + mapW - btnW - 18;
    const btnY = tipY + (tooltipH - btnH) / 2;
    drawPill(ctx, btnX, btnY, btnW, btnH, tipMeta.color);
    ctx.font = `900 13.5px ${FONT_SANS}`;
    ctx.fillStyle = '#140c1f';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Space 跃迁进入 ▶', btnX + btnW / 2, btnY + btnH / 2 + 0.5);
  } else {
    ctx.font = `700 14px ${FONT_SANS}`;
    ctx.fillStyle = '#d8d0e5';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('本星域航线已全部完成！', width / 2, tipY + tooltipH / 2);
  }

  drawFooterHint(
    ctx,
    width,
    height,
    '↑/↓ 或 ←/→ 选择下一跃迁星系  ·  Space / Enter 确认进入'
  );
}

function drawMapNodeIcon(
  ctx: CanvasRenderingContext2D,
  kind: MapNodeKind,
  r: number,
  color: string
): void {
  ctx.save();
  if (kind === 'normal') {
    // Ringed mini planet
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.65, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.05, r * 0.36, -0.35, 0, Math.PI * 2);
    ctx.stroke();
  } else if (kind === 'elite') {
    // Spiky hazard star
    drawStarIcon(ctx, 0, 0, r * 1.05, r * 0.48, 6, color);
    ctx.fillStyle = '#180d24';
    ctx.beginPath();
    ctx.arc(-r * 0.22, -r * 0.06, r * 0.14, 0, Math.PI * 2);
    ctx.arc(r * 0.22, -r * 0.06, r * 0.14, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'treasure') {
    // Bright faceted diamond + sparkles
    drawDiamondIcon(ctx, 0, 0, r * 1.55, color);
  } else if (kind === 'shop') {
    // Crisp hexagonal merchant coin
    ctx.fillStyle = color;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3 - Math.PI / 6;
      const px = Math.cos(a) * r * 0.92;
      const py = Math.sin(a) * r * 0.92;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.font = `900 ${Math.round(r * 1.05)}px ${FONT_SANS}`;
    ctx.fillStyle = '#10212b';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('商', 0, 1);
  } else {
    // Boss chomping monster silhouette with crown
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(0, 1, r * 0.92, 0, Math.PI * 2);
    ctx.fill();
    // Mouth
    ctx.fillStyle = '#180c24';
    roundRectPath(ctx, -r * 0.56, r * 0.08, r * 1.12, r * 0.46, 4);
    ctx.fill();
    // Teeth
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(-r * 0.36, r * 0.08);
    ctx.lineTo(-r * 0.22, r * 0.32);
    ctx.lineTo(-r * 0.08, r * 0.08);
    ctx.moveTo(r * 0.08, r * 0.08);
    ctx.lineTo(r * 0.22, r * 0.32);
    ctx.lineTo(r * 0.36, r * 0.08);
    ctx.fill();
    // Glowing eyes
    ctx.beginPath();
    ctx.arc(-r * 0.3, -r * 0.28, r * 0.2, 0, Math.PI * 2);
    ctx.arc(r * 0.3, -r * 0.28, r * 0.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// ----------------------------------------------------------------------------
// REWARD SCREEN
// ----------------------------------------------------------------------------

function renderRewardScreen(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  run: RunState,
  ui: UiState,
  time: number
): void {
  const palette = getPalette(run.sectorIndex);
  drawMenuBackdrop(ctx, width, height, palette, time, 'normal');

  const compact = height < 680;
  const headerY = compact ? 38 : 54;

  // Celebratory Header
  ctx.font = `900 ${clamp(Math.floor(width * 0.03), 24, 38)}px ${FONT_SANS}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#1d1626';
  ctx.fillText('巨兽吃饱了！选择 1 项星际进化', width / 2 + 2, headerY + 3);
  ctx.fillStyle = '#fff5e1';
  ctx.fillText('巨兽吃饱了！选择 1 项星际进化', width / 2, headerY);

  // Stage Summary Pill
  let cardsTopY = headerY + (compact ? 62 : 76);
  if (ui.lastStageSummary) {
    const s = ui.lastStageSummary;
    const parts = [`◆ 获得钻石 +${s.diamondsEarned}`];
    if (s.flavorCollected > 0) {
      parts.push(`★ 调味果 ${s.flavorCollected}（奖励 +${s.flavorBonus}）`);
    }
    parts.push(`☠ 击杀 ${s.kills}`);
    const sumText = parts.join('   ·   ');

    ctx.font = `800 13.5px ${FONT_SANS}`;
    const sw = Math.min(width - 48, ctx.measureText(sumText).width + 44);
    const sy = headerY + 34;
    drawPill(
      ctx,
      (width - sw) / 2,
      sy - 15,
      sw,
      30,
      'rgba(18, 11, 30, 0.84)',
      '#ffdd59',
      1.6
    );
    ctx.fillStyle = '#ffeaa7';
    ctx.fillText(sumText, width / 2, sy + 0.5, sw - 20);
    cardsTopY = sy + (compact ? 38 : 48);
  }

  const choices = ui.rewardChoices;
  if (choices.length === 0) {
    const fw = 420;
    const fh = 140;
    drawPanel(
      ctx,
      (width - fw) / 2,
      (height - fh) / 2,
      fw,
      fh,
      18,
      'rgba(18, 11, 30, 0.9)',
      '#ffd166',
      2.5
    );
    ctx.font = `800 18px ${FONT_SANS}`;
    ctx.fillStyle = '#fff5e1';
    ctx.fillText('星际进化已全部满级！', width / 2, height / 2 - 14);
    ctx.font = `700 13px ${FONT_SANS}`;
    ctx.fillStyle = '#ffd166';
    ctx.fillText('按 Space / Enter 返回星图继续冒险', width / 2, height / 2 + 22);
    drawFooterHint(ctx, width, height, 'Space / Enter 继续');
    return;
  }

  const count = choices.length;
  const gap = clamp(width * 0.025, 16, 30);
  const maxRowW = Math.min(width - 64, 980);
  const cardW = clamp((maxRowW - gap * (count - 1)) / count, 220, 310);
  const totalW = cardW * count + gap * (count - 1);
  const startX = (width - totalW) / 2;
  const cardH = clamp(height - cardsTopY - 76, 300, 390);

  for (let i = 0; i < count; i++) {
    const relic = choices[i];
    const rStyle = RARITY_STYLE[relic.rarity];
    const selected = i === ui.selectedIndex;
    const hovered = i === ui.hoveredIndex && !selected;
    const cx = startX + i * (cardW + gap);
    const cy = cardsTopY + (selected ? -12 : hovered ? -4 : 0);

    ctx.save();
    if (selected) {
      ctx.shadowColor = rStyle.border;
      ctx.shadowBlur = 26;
    }
    drawPanel(
      ctx,
      cx,
      cy,
      cardW,
      cardH,
      18,
      selected ? 'rgba(23, 15, 38, 0.96)' : 'rgba(17, 11, 28, 0.88)',
      selected ? rStyle.border : hovered ? 'rgba(255,255,255,0.45)' : 'rgba(255,255,255,0.2)',
      selected ? 3.2 : 1.8,
      !selected
    );
    ctx.shadowBlur = 0;

    // Top row: Rarity badge + Tag badge
    drawPill(ctx, cx + 14, cy + 14, 58, 22, rStyle.bg, rStyle.border, 1.3);
    ctx.font = `800 11.5px ${FONT_SANS}`;
    ctx.fillStyle = rStyle.text;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(rStyle.label, cx + 43, cy + 25.5);

    ctx.font = `700 11.5px ${FONT_SANS}`;
    const tagW = ctx.measureText(relic.tag).width + 20;
    drawPill(
      ctx,
      cx + cardW - tagW - 14,
      cy + 14,
      tagW,
      22,
      'rgba(255, 255, 255, 0.1)',
      'rgba(255, 255, 255, 0.25)',
      1
    );
    ctx.fillStyle = '#eef2fa';
    ctx.fillText(relic.tag, cx + cardW - tagW / 2 - 14, cy + 25.5);

    // Center Icon Medallion
    const medY = cy + (compact ? 84 : 100);
    const medR = compact ? 34 : 40;
    const pulse = selected ? 0.5 + 0.5 * Math.sin(time * 5.5) : 0;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
    ctx.beginPath();
    ctx.arc(cx + cardW / 2, medY, medR + pulse * 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = relic.color;
    ctx.lineWidth = selected ? 3 : 2;
    ctx.stroke();

    ctx.font = `700 ${compact ? 30 : 36}px ${FONT_SANS}`;
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(relic.icon, cx + cardW / 2, medY + 2);

    // Relic Name
    const nameY = medY + medR + (compact ? 22 : 28);
    ctx.font = `900 ${compact ? 18 : 20}px ${FONT_SANS}`;
    ctx.fillStyle = '#ffffff';
    ctx.fillText(relic.name, cx + cardW / 2, nameY, cardW - 28);

    // Relic Description (clean wrapped)
    ctx.font = `500 ${compact ? 12.5 : 13.5}px ${FONT_SANS}`;
    ctx.fillStyle = 'rgba(242, 236, 250, 0.9)';
    drawWrappedText(
      ctx,
      relic.desc,
      cx + cardW / 2,
      nameY + 22,
      cardW - 32,
      compact ? 18 : 21,
      'center',
      4
    );

    // Bottom Stack Status & Selection Button
    const owned = run.relicCounts[relic.id] ?? 0;
    const stackText =
      owned > 0
        ? `已持有 ${owned}${relic.maxStacks ? `/${relic.maxStacks}` : ''} → 叠加至 ${owned + 1}`
        : relic.maxStacks
          ? `未持有 · 上限 ${relic.maxStacks} 层`
          : '新进化';

    ctx.font = `700 11.5px ${FONT_SANS}`;
    ctx.fillStyle = owned > 0 ? '#55efc4' : 'rgba(255, 255, 255, 0.56)';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(stackText, cx + cardW / 2, cy + cardH - (selected ? 52 : 26));

    if (selected) {
      const btnW = cardW - 36;
      drawPill(ctx, cx + 18, cy + cardH - 38, btnW, 26, rStyle.border);
      ctx.font = `900 12.5px ${FONT_SANS}`;
      ctx.fillStyle = '#150e21';
      ctx.fillText('Space 装备此进化', cx + cardW / 2, cy + cardH - 24.5);
    }

    ctx.restore();
  }

  drawFooterHint(
    ctx,
    width,
    height,
    '←/→ 或 A/D 切换星际进化  ·  Space / Enter 确认装备'
  );
}

// ----------------------------------------------------------------------------
// SHOP SCREEN
// ----------------------------------------------------------------------------

function renderShopScreen(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  run: RunState,
  ui: UiState,
  time: number
): void {
  const palette = getPalette(run.sectorIndex);
  drawMenuBackdrop(ctx, width, height, palette, time, 'normal');

  const compact = height < 680;
  const headerY = compact ? 34 : 46;

  // Header
  ctx.font = `900 ${clamp(Math.floor(width * 0.03), 26, 38)}px ${FONT_SANS}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#1d1626';
  ctx.fillText('星际补给站', width / 2 + 2, headerY + 3);
  ctx.fillStyle = '#fff5e1';
  ctx.fillText('星际补给站', width / 2, headerY);

  // Diamonds + HP Balance Bar
  const balY = headerY + 36;
  const balW = 290;
  drawPill(
    ctx,
    (width - balW) / 2,
    balY - 16,
    balW,
    32,
    'rgba(17, 11, 28, 0.86)',
    '#55efc4',
    1.8
  );
  drawDiamondIcon(ctx, width / 2 - 96, balY, 15, palette.diamondColor);
  ctx.font = `900 15px ${FONT_SANS}`;
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'left';
  ctx.fillText(`持有钻石 ${run.diamonds}`, width / 2 - 80, balY + 0.5);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#ff9bb0';
  ctx.fillText(`♥ ${run.hp}/${run.maxHp}`, width / 2 + 124, balY + 0.5);

  // 4 Offer Cards
  const offers = ui.shopOffers;
  const count = Math.max(1, offers.length);
  const padX = clamp(width * 0.04, 24, 60);
  const gap = clamp(width * 0.018, 12, 22);
  const maxRowW = Math.min(width - padX * 2, 1180);
  const cardW = (maxRowW - gap * (count - 1)) / count;
  const startX = (width - maxRowW) / 2;
  const cardsY = balY + (compact ? 32 : 44);
  const leaveBtnH = 44;
  const cardH = clamp(height - cardsY - leaveBtnH - 86, 260, 350);

  for (let i = 0; i < offers.length; i++) {
    const offer = offers[i];
    const selected = i === ui.selectedIndex;
    const hovered = i === ui.hoveredIndex && !selected;
    const affordable = run.diamonds >= offer.price;
    const cx = startX + i * (cardW + gap);
    const cy = cardsY + (selected ? -10 : hovered ? -4 : 0);

    ctx.save();
    if (selected) {
      ctx.shadowColor = offer.sold ? '#8a8298' : offer.color;
      ctx.shadowBlur = 22;
    }
    drawPanel(
      ctx,
      cx,
      cy,
      cardW,
      cardH,
      16,
      offer.sold
        ? 'rgba(18, 14, 26, 0.72)'
        : selected
          ? 'rgba(24, 16, 40, 0.96)'
          : 'rgba(17, 11, 28, 0.88)',
      selected
        ? offer.sold
          ? '#a69eb5'
          : offer.color
        : hovered
          ? 'rgba(255,255,255,0.42)'
          : 'rgba(255, 255, 255, 0.18)',
      selected ? 3 : 1.6,
      !selected
    );
    ctx.shadowBlur = 0;

    ctx.save();
    if (offer.sold) {
      ctx.globalAlpha = 0.42;
    }

    // Tag pill
    ctx.font = `800 11px ${FONT_SANS}`;
    const tagW = ctx.measureText(offer.tag).width + 20;
    drawPill(
      ctx,
      cx + 12,
      cy + 12,
      tagW,
      20,
      'rgba(255, 255, 255, 0.1)',
      offer.color,
      1.2
    );
    ctx.fillStyle = offer.color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(offer.tag, cx + 12 + tagW / 2, cy + 22.5);

    // Icon Circle
    const iconY = cy + (compact ? 68 : 80);
    const iconR = compact ? 28 : 34;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
    ctx.beginPath();
    ctx.arc(cx + cardW / 2, iconY, iconR, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = offer.color;
    ctx.lineWidth = 2;
    ctx.stroke();

    drawShopOfferIcon(ctx, offer, cx + cardW / 2, iconY, compact ? 24 : 28);

    // Offer Name
    const nameY = iconY + iconR + 18;
    ctx.font = `900 ${compact ? 16 : 18}px ${FONT_SANS}`;
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(offer.name, cx + cardW / 2, nameY, cardW - 22);

    // Offer Description
    ctx.font = `500 ${compact ? 11.5 : 12.5}px ${FONT_SANS}`;
    ctx.fillStyle = 'rgba(240, 234, 248, 0.88)';
    drawWrappedText(
      ctx,
      offer.desc,
      cx + cardW / 2,
      nameY + 18,
      cardW - 24,
      compact ? 16 : 18,
      'center',
      4
    );

    // Price Pill at Bottom
    const priceW = cardW - 28;
    const priceH = 32;
    const priceY = cy + cardH - priceH - 14;
    drawPill(
      ctx,
      cx + 14,
      priceY,
      priceW,
      priceH,
      affordable
        ? selected
          ? offer.color
          : 'rgba(92, 242, 255, 0.16)'
        : 'rgba(255, 77, 109, 0.14)',
      affordable ? offer.color : 'rgba(255, 107, 129, 0.45)',
      1.6
    );

    ctx.font = `900 13.5px ${FONT_SANS}`;
    ctx.fillStyle = affordable
      ? selected
        ? '#150e21'
        : '#ffffff'
      : 'rgba(255, 165, 180, 0.72)';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const priceLabel = affordable
      ? `◆ ${offer.price}${selected ? ' · 购买' : ''}`
      : `◆ ${offer.price} (不足)`;
    ctx.fillText(priceLabel, cx + cardW / 2, priceY + priceH / 2 + 0.5);
    ctx.restore();

    // Sold-Out Stamp Overlay
    if (offer.sold) {
      ctx.save();
      ctx.translate(cx + cardW / 2, cy + cardH / 2);
      ctx.rotate(-0.18);
      drawPill(ctx, -64, -18, 128, 36, 'rgba(20, 12, 32, 0.94)', '#ff7675', 2.4);
      ctx.font = `900 16px ${FONT_SANS}`;
      ctx.fillStyle = '#ff9bb0';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('已售罄', 0, 1);
      ctx.restore();
    }

    ctx.restore();
  }

  // 5th Selectable Button: Leave Shop (index === offers.length)
  const leaveIndex = offers.length;
  const leaveSelected = ui.selectedIndex === leaveIndex;
  const leaveHovered = ui.hoveredIndex === leaveIndex && !leaveSelected;
  const leaveW = clamp(width * 0.3, 280, 360);
  const leaveX = (width - leaveW) / 2;
  const leaveY = cardsY + cardH + 18;

  ctx.save();
  if (leaveSelected) {
    ctx.shadowColor = '#55efc4';
    ctx.shadowBlur = 18;
  }
  const leavePulse = leaveSelected ? 1 + 0.02 * Math.sin(time * 6) : 1;
  ctx.translate(leaveX + leaveW / 2, leaveY + leaveBtnH / 2);
  ctx.scale(leavePulse, leavePulse);
  drawPill(
    ctx,
    -leaveW / 2,
    -leaveBtnH / 2,
    leaveW,
    leaveBtnH,
    leaveSelected ? '#55efc4' : 'rgba(18, 11, 30, 0.88)',
    leaveSelected ? '#ffffff' : leaveHovered ? '#55efc4' : 'rgba(255, 255, 255, 0.3)',
    leaveSelected ? 2.5 : 1.6
  );
  ctx.shadowBlur = 0;

  ctx.font = `900 15px ${FONT_SANS}`;
  ctx.fillStyle = leaveSelected ? '#10212b' : '#eef5f9';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(
    leaveSelected ? '▶  离开商店 · 返回星图  ◀' : '离开商店 · 返回星图',
    0,
    1
  );
  ctx.restore();

  drawFooterHint(
    ctx,
    width,
    height,
    '←/→/↑/↓ 选择补给或离开  ·  Space / Enter 购买 / 确认  ·  Esc 直接返回星图'
  );
}

function drawShopOfferIcon(
  ctx: CanvasRenderingContext2D,
  offer: ShopOffer,
  cx: number,
  cy: number,
  size: number
): void {
  if (offer.kind === 'heal') {
    drawHeart(ctx, cx, cy, size * 1.15, true);
    return;
  }
  if (offer.kind === 'max_hp') {
    drawHeart(ctx, cx - 3, cy, size * 1.05, true);
    ctx.font = `900 ${Math.round(size * 0.65)}px ${FONT_SANS}`;
    ctx.fillStyle = '#ffeaa7';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('+', cx + size * 0.45, cy - size * 0.32);
    return;
  }
  if (offer.kind === 'relic' && offer.relicId) {
    const relic = getRelicById(offer.relicId);
    if (relic) {
      ctx.font = `700 ${size}px ${FONT_SANS}`;
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(relic.icon, cx, cy + 1);
      return;
    }
  }
  if (offer.kind === 'weapon_swap') {
    // Crisp weapon reticle emblem
    ctx.save();
    ctx.translate(cx, cy);
    const r = size * 0.55;
    ctx.strokeStyle = offer.color;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-r * 1.35, 0);
    ctx.lineTo(-r * 0.45, 0);
    ctx.moveTo(r * 0.45, 0);
    ctx.lineTo(r * 1.35, 0);
    ctx.moveTo(0, -r * 1.35);
    ctx.lineTo(0, -r * 0.45);
    ctx.moveTo(0, r * 0.45);
    ctx.lineTo(0, r * 1.35);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, 0, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  ctx.font = `700 ${size}px ${FONT_SANS}`;
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('✦', cx, cy + 1);
}

// ----------------------------------------------------------------------------
// VICTORY & GAME OVER SCREEN
// ----------------------------------------------------------------------------

function renderEndScreen(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  run: RunState | null,
  ui: UiState,
  time: number,
  victory: boolean
): void {
  const palette = getPalette(run ? run.sectorIndex : 0);
  drawMenuBackdrop(
    ctx,
    width,
    height,
    palette,
    time,
    victory ? 'victory' : 'gameover'
  );

  // Celebratory rising star confetti on victory
  if (victory) {
    for (let i = 0; i < 18; i++) {
      const sx = ((i * 157.7 + time * 24 * (i % 2 === 0 ? 1 : -1)) % width + width) % width;
      const sy = ((height - ((time * (48 + (i % 4) * 14) + i * 73) % (height + 60))) + height) % height;
      const col = i % 3 === 0 ? '#ffeaa7' : i % 3 === 1 ? '#5cf2ff' : '#ff9ff3';
      drawStarIcon(ctx, sx, sy, 6 + (i % 3) * 2, 2.8, 4, col);
    }
  }

  const compact = height < 680;
  const cardW = clamp(width * 0.56, 480, 680);
  const cardH = clamp(height * 0.72, 428, 510);
  const cardX = (width - cardW) / 2;
  const cardY = (height - cardH) / 2 - 14;
  const accent = victory ? '#ffdd59' : '#ff5e7e';

  drawPanel(
    ctx,
    cardX,
    cardY,
    cardW,
    cardH,
    22,
    'rgba(17, 10, 29, 0.92)',
    accent,
    3
  );

  // Top Header Badge
  const badgeText = victory ? '★ VICTORY · 星域凯旋 ★' : '☠ GAME OVER · 献祭中断 ☠';
  const badgeW = 240;
  drawPill(ctx, (width - badgeW) / 2, cardY - 16, badgeW, 32, accent);
  ctx.font = `900 13.5px ${FONT_DISPLAY}`;
  ctx.fillStyle = '#150e21';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(badgeText, width / 2, cardY + 0.5);

  // Main Headline
  ctx.font = `900 ${clamp(Math.floor(width * 0.028), 24, 32)}px ${FONT_SANS}`;
  ctx.fillStyle = victory ? '#fff5e1' : '#ffd1dc';
  ctx.fillText(
    victory ? '全星域巨兽已喂饱！通关成功！' : '献祭失败 · 星尘归零',
    width / 2,
    cardY + 48,
    cardW - 36
  );

  // Character Identity Row
  const charDef = run ? getCharacter(run.characterId) : CHARACTERS[0];
  const charRowY = cardY + 102;
  drawCharacterPortrait(ctx, charDef, cardX + 76, charRowY, 0.85, time, victory);

  ctx.textAlign = 'left';
  ctx.font = `900 19px ${FONT_SANS}`;
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`${charDef.name} · ${charDef.title}`, cardX + 124, charRowY - 10);

  ctx.font = `700 13px ${FONT_SANS}`;
  ctx.fillStyle = charDef.accentColor;
  const weaponLabel = run ? WEAPON_INFO[run.weaponId].name : charDef.weaponName;
  ctx.fillText(
    `最终武器：${weaponLabel}   |   专属技：${charDef.tacticalSkillName}`,
    cardX + 124,
    charRowY + 14
  );

  // 2x3 Stats Grid
  const totalRelics = run
    ? Object.values(run.relicCounts).reduce((a, b) => a + b, 0)
    : 0;
  const stats = [
    {
      label: '抵达星域',
      value: `星域 ${(run?.sectorIndex ?? 0) + 1}/${run?.totalSectors ?? 3}`,
      color: '#ffbe76',
    },
    {
      label: '通关关卡',
      value: `${run?.stagesCleared ?? 0} 关`,
      color: '#55efc4',
    },
    {
      label: '累计击杀',
      value: `${run?.totalKills ?? 0}`,
      color: '#ff7675',
    },
    {
      label: '结余钻石',
      value: `◆ ${run?.diamonds ?? 0}`,
      color: '#5cf2ff',
    },
    {
      label: '收集遗物',
      value: `${totalRelics} 件`,
      color: '#f368e0',
    },
    {
      label: '历史最佳',
      value:
        ui.bestStages > 0
          ? `星域 ${Math.max(1, ui.bestSector)} · ${ui.bestStages} 关`
          : '首次出征',
      color: '#ffeaa7',
    },
  ];

  const gridX = cardX + 26;
  const gridY = cardY + (compact ? 136 : 146);
  const gridGap = 10;
  const cols = 3;
  const cellW = (cardW - 52 - gridGap * (cols - 1)) / cols;
  const cellH = compact ? 60 : 68;

  for (let i = 0; i < stats.length; i++) {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const sx = gridX + col * (cellW + gridGap);
    const sy = gridY + row * (cellH + gridGap);

    drawPanel(
      ctx,
      sx,
      sy,
      cellW,
      cellH,
      12,
      'rgba(255, 255, 255, 0.06)',
      'rgba(255, 255, 255, 0.14)',
      1.2,
      false
    );
    ctx.font = `700 11.5px ${FONT_SANS}`;
    ctx.fillStyle = 'rgba(235, 228, 245, 0.72)';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(stats[i].label, sx + cellW / 2, sy + 22);

    ctx.font = `900 16px ${FONT_SANS}`;
    ctx.fillStyle = stats[i].color;
    ctx.fillText(stats[i].value, sx + cellW / 2, sy + 46, cellW - 14);
  }

  // Compact Relic Showcase Row (if any owned)
  const ownedRelics = run
    ? Object.entries(run.relicCounts).filter(([, c]) => c > 0)
    : [];
  const relicRowY = gridY + (cellH + gridGap) * 2 + 8;
  if (ownedRelics.length > 0) {
    const iconSize = 28;
    const iconGap = 6;
    const maxShow = Math.min(ownedRelics.length, Math.floor((cardW - 56) / (iconSize + iconGap)));
    const rowW = maxShow * iconSize + (maxShow - 1) * iconGap;
    const startRX = (width - rowW) / 2;

    for (let i = 0; i < maxShow; i++) {
      const [id, count] = ownedRelics[i];
      const relic = getRelicById(id);
      if (!relic) continue;
      const rx = startRX + i * (iconSize + iconGap);
      drawPanel(
        ctx,
        rx,
        relicRowY,
        iconSize,
        iconSize,
        7,
        'rgba(255, 255, 255, 0.08)',
        relic.color,
        1.4,
        false
      );
      ctx.font = `700 14px ${FONT_SANS}`;
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(relic.icon, rx + iconSize / 2, relicRowY + iconSize / 2 + 1);
      if (count > 1) {
        ctx.font = `900 9px ${FONT_SANS}`;
        ctx.fillStyle = relic.color;
        ctx.fillText(`${count}`, rx + iconSize - 5, relicRowY + iconSize - 5);
      }
    }
  }

  // Pulsing Restart CTA Button
  const pulse = 0.5 + 0.5 * Math.sin(time * 5);
  const ctaW = 290;
  const ctaH = 44;
  const ctaY = cardY + cardH - ctaH - 22;

  ctx.save();
  ctx.translate(width / 2, ctaY + ctaH / 2);
  ctx.scale(1 + pulse * 0.022, 1 + pulse * 0.022);
  ctx.shadowColor = accent;
  ctx.shadowBlur = 14 + pulse * 10;
  drawPill(ctx, -ctaW / 2, -ctaH / 2, ctaW, ctaH, accent, '#ffffff', 2);
  ctx.shadowBlur = 0;

  ctx.font = `900 16px ${FONT_SANS}`;
  ctx.fillStyle = '#150e21';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('按 Space / Enter 重新开始', 0, 1);
  ctx.restore();

  drawFooterHint(
    ctx,
    width,
    height,
    '按 Space / Enter 重新选择角色开局  ·  Esc 返回标题界面'
  );
}
