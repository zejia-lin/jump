import {
  evaluateFeedingAlchemy,
  getBiomePalette,
  getSeasoningRecipeHint,
  getSectorDifficulty,
  SEASONINGS,
} from '../data/biomes';
import { getCharacter } from '../data/characters';
import { getRelicById } from '../data/relics';
import {
  getEffectiveMpCost,
  getWeaponCritChance,
  getWeaponDamage,
  getWeaponDef,
  getWeaponFireRate,
  RARITY_META,
  STAR_CORE_MODS,
} from '../data/weapons';
import { clamp } from '../math';
import type {
  LevelState,
  MapNodeKind,
  Planet,
  PlayerState,
  RunState,
  SeasoningKind,
  WeaponCategory,
  WeaponInstance,
} from '../types';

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

const NODE_SHORT_LABEL: Record<MapNodeKind, { label: string; color: string }> = {
  normal: { label: '普通星系', color: '#5cf2ff' },
  elite: { label: '高危精英', color: '#ff5e7e' },
  treasure: { label: '补给星群', color: '#ffd166' },
  shop: { label: '星际商店', color: '#55efc4' },
  boss: { label: '星域巨兽', color: '#ff9ff3' },
};

const DIFFICULTY_TIER_COLOR: Record<number, string> = {
  1: '#55efc4',
  2: '#74f2ff',
  3: '#ff9f43',
  4: '#ff3ea5',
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
    ctx.fillText(lines[i], x, y + i * lineHeight);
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
    ctx.lineWidth = 1.4;
    ctx.stroke();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.beginPath();
    ctx.ellipse(-s * 0.44, -s * 0.34, s * 0.22, s * 0.13, -0.5, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.32)';
    ctx.lineWidth = 1.5;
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
    ctx.lineWidth = 1.3;
    ctx.stroke();
  } else {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(116, 242, 255, 0.38)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }
  ctx.restore();
}

export function drawDiamondIcon(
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
  ctx.lineWidth = 1.1;
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(0, -r * 0.85);
  ctx.lineTo(r * 0.42, 0);
  ctx.lineTo(0, 0);
  ctx.lineTo(-r * 0.42, 0);
  ctx.closePath();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.48)';
  ctx.fill();
  ctx.restore();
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

// ============================================================================
// HUD Internal Sections
// ============================================================================

function summarizeSeasonings(list: SeasoningKind[]): { kind: SeasoningKind; count: number }[] {
  const order: SeasoningKind[] = ['spicy', 'volt_pop', 'frost_mint', 'star_gold'];
  const counts: Record<SeasoningKind, number> = {
    spicy: 0,
    volt_pop: 0,
    frost_mint: 0,
    star_gold: 0,
  };
  for (const s of list) counts[s] += 1;
  return order.filter((k) => counts[k] > 0).map((k) => ({ kind: k, count: counts[k] }));
}

function renderTopLeftHud(
  ctx: CanvasRenderingContext2D,
  level: LevelState,
  player: PlayerState,
  run: RunState,
  nowSec: number
): void {
  const palette = getBiomePalette(run.sectorIndex);
  const diff = getSectorDifficulty(run.sectorIndex);
  const x = 16;
  const y = 14;
  const panelW = 296;

  const hasSeasonings = level.seasonings.length > 0;
  const ownedRelics = Object.entries(run.relicCounts).filter(([, c]) => c > 0);
  const panelH = 114;

  // Main Vitals Panel (HP / Shield / MP / Diamonds / Biome)
  drawPanel(
    ctx,
    x,
    y,
    panelW,
    panelH,
    14,
    'rgba(16, 10, 30, 0.84)',
    level.mpFlashTimer > 0 ? '#ff4757' : 'rgba(255, 255, 255, 0.22)',
    level.mpFlashTimer > 0 ? 2.5 : 1.6,
    true
  );

  // Row 1: HP Hearts + Diamonds + Biome Pill
  const heartCount = Math.min(run.maxHp, 8);
  const heartSpacing = run.maxHp > 6 ? 19 : 22;
  for (let i = 0; i < heartCount; i++) {
    const filled = i < run.hp;
    const pulse =
      run.hp === 1 && filled ? 1 + 0.14 * Math.sin(nowSec * 10) : 1;
    drawHeart(ctx, x + 22 + i * heartSpacing, y + 22, 16 * pulse, filled);
  }
  if (run.maxHp > 8) {
    ctx.font = `800 12px ${FONT_SANS}`;
    ctx.fillStyle = '#ff9eb5';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${run.hp}/${run.maxHp}`, x + 20 + heartCount * heartSpacing, y + 22);
  }

  // Diamonds pill on top-right of panel
  const diaText = `${run.diamonds}`;
  ctx.font = `900 14px ${FONT_DISPLAY}`;
  const diaW = Math.max(58, ctx.measureText(diaText).width + 32);
  drawPill(
    ctx,
    x + panelW - diaW - 10,
    y + 10,
    diaW,
    24,
    'rgba(92, 242, 255, 0.14)',
    'rgba(92, 242, 255, 0.5)',
    1.2
  );
  drawDiamondIcon(ctx, x + panelW - diaW + 4, y + 22, 12, palette.diamondColor);
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.fillText(diaText, x + panelW - 19, y + 22.5);

  // Row 2: Shield Segments + Regen Bar + Blue Shield badge
  const shY = y + 48;
  const maxSegs = Math.max(1, run.maxShield);
  const segAreaW = run.mods.blueShield ? 168 : 224;
  const segGap = 4;
  const segW = Math.min(26, (segAreaW - (maxSegs - 1) * segGap) / maxSegs);

  drawShieldIcon(ctx, x + 20, shY, 13, '#74f2ff', run.shield > 0);
  const segStartX = x + 34;
  for (let i = 0; i < maxSegs; i++) {
    const sx = segStartX + i * (segW + segGap);
    const filled = i < run.shield;
    roundRectPath(ctx, sx, shY - 6, segW, 11, 3);
    ctx.fillStyle = filled ? '#48dbfb' : 'rgba(255, 255, 255, 0.1)';
    ctx.fill();
    ctx.strokeStyle = filled ? '#d8fbff' : 'rgba(116, 242, 255, 0.3)';
    ctx.lineWidth = 1.1;
    ctx.stroke();
  }

  // Bonus Aegis temp shield pips (Volt active skill)
  if (player.aegisShieldHp > 0) {
    const aegisX = segStartX + maxSegs * (segW + segGap) + 3;
    drawPill(
      ctx,
      aegisX,
      shY - 7,
      42,
      14,
      'rgba(162, 155, 254, 0.35)',
      '#a29bfe',
      1.2
    );
    ctx.font = `800 10px ${FONT_SANS}`;
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`+${player.aegisShieldHp}`, aegisX + 21, shY + 0.5);
  }

  // Shield numeric readout or Blue Shield badge
  if (run.mods.blueShield) {
    const bx = x + panelW - 76;
    drawPill(ctx, bx, shY - 9, 66, 18, 'rgba(72, 219, 251, 0.24)', '#48dbfb', 1.3);
    ctx.font = `800 10px ${FONT_SANS}`;
    ctx.fillStyle = '#d8fbff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('🛡️ 蓝盾', bx + 33, shY + 0.5);
  } else {
    ctx.font = `800 11px ${FONT_SANS}`;
    ctx.fillStyle = '#9ceeff';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${run.shield}/${run.maxShield}`, x + panelW - 12, shY + 0.5);
  }

  // Shield regen progress micro-bar right below shield segments
  const regenBarX = segStartX;
  const regenBarY = shY + 8;
  const regenBarW = Math.min(segAreaW, maxSegs * (segW + segGap) - segGap);
  roundRectPath(ctx, regenBarX, regenBarY, Math.max(40, regenBarW), 3.5, 2);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
  ctx.fill();

  if (run.shield < run.maxShield) {
    const baseDelay = run.characterId === 'volt' ? 2.2 : 3.5;
    let fillFrac = 0;
    let barColor = '#74f2ff';
    if (run.shieldRegenDelay > 0) {
      fillFrac = clamp(1 - run.shieldRegenDelay / baseDelay, 0, 1);
      barColor = 'rgba(116, 242, 255, 0.45)';
    } else {
      fillFrac = clamp(run.shieldRegenAccum, 0, 1);
      barColor = '#00f5d4';
    }
    if (fillFrac > 0.01) {
      roundRectPath(
        ctx,
        regenBarX,
        regenBarY,
        Math.max(4, Math.max(40, regenBarW) * fillFrac),
        3.5,
        2
      );
      ctx.fillStyle = barColor;
      ctx.fill();
    }
  } else {
    roundRectPath(ctx, regenBarX, regenBarY, Math.max(40, regenBarW), 3.5, 2);
    ctx.fillStyle = 'rgba(72, 219, 251, 0.45)';
    ctx.fill();
  }

  // Row 3: MP Energy Bar (flashes vivid red when level.mpFlashTimer > 0)
  const mpY = y + 70;
  const mpX = x + 12;
  const mpW = panelW - 24;
  const mpH = 16;
  const mpRatio = clamp(run.mp / Math.max(1, run.maxMp), 0, 1);
  const mpFlashing = level.mpFlashTimer > 0;

  roundRectPath(ctx, mpX, mpY, mpW, mpH, 8);
  ctx.fillStyle = mpFlashing
    ? `rgba(255, 71, 87, ${0.35 + 0.25 * Math.sin(nowSec * 36)})`
    : 'rgba(255, 255, 255, 0.1)';
  ctx.fill();

  if (mpRatio > 0.005) {
    const grad = ctx.createLinearGradient(mpX, mpY, mpX + mpW, mpY);
    if (mpFlashing) {
      grad.addColorStop(0, '#ff4757');
      grad.addColorStop(1, '#ff6b81');
    } else {
      grad.addColorStop(0, '#3b82f6');
      grad.addColorStop(1, '#5cf2ff');
    }
    roundRectPath(ctx, mpX, mpY, Math.max(10, mpW * mpRatio), mpH, 8);
    ctx.fillStyle = grad;
    ctx.fill();
  }

  roundRectPath(ctx, mpX, mpY, mpW, mpH, 8);
  ctx.strokeStyle = mpFlashing ? '#ff4757' : 'rgba(120, 210, 255, 0.5)';
  ctx.lineWidth = mpFlashing ? 1.8 : 1.1;
  ctx.stroke();

  ctx.font = `800 11px ${FONT_SANS}`;
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(mpFlashing ? '💧 蓝量不足!' : '💧 MP', mpX + 8, mpY + mpH / 2 + 0.5);
  ctx.textAlign = 'right';
  ctx.fillText(
    `${Math.floor(run.mp)} / ${run.maxMp}`,
    mpX + mpW - 8,
    mpY + mpH / 2 + 0.5
  );

  // Row 4: Biome + Difficulty Badge Pill & Node Kind Pill
  const tagY = y + 92;
  const nodeMeta = NODE_SHORT_LABEL[level.nodeKind];
  ctx.font = `800 10.5px ${FONT_SANS}`;
  ctx.textBaseline = 'middle';

  const nodeTagW = ctx.measureText(nodeMeta.label).width + 16;
  const diffColor = DIFFICULTY_TIER_COLOR[diff.level] ?? palette.planetRim;
  const biomeDiffLabel = `${palette.name} · ${diff.label}`;
  const maxBiomePillW = panelW - nodeTagW - 30;
  const biomePillW = Math.min(maxBiomePillW, ctx.measureText(biomeDiffLabel).width + 16);

  drawPill(
    ctx,
    x + 12,
    tagY,
    biomePillW,
    17,
    'rgba(255, 255, 255, 0.08)',
    diffColor,
    1.1
  );
  ctx.fillStyle = diffColor;
  ctx.textAlign = 'center';
  ctx.fillText(biomeDiffLabel, x + 12 + biomePillW / 2, tagY + 9, biomePillW - 10);

  drawPill(
    ctx,
    x + panelW - nodeTagW - 12,
    tagY,
    nodeTagW,
    17,
    'rgba(255, 255, 255, 0.1)',
    nodeMeta.color,
    1.1
  );
  ctx.fillStyle = nodeMeta.color;
  ctx.textAlign = 'center';
  ctx.fillText(nodeMeta.label, x + panelW - nodeTagW / 2 - 12, tagY + 9);

  // Compact Seasoning Alchemy Strip (always visible right below biome/diamonds row)
  let nextY = y + panelH + 8;
  const hintText = getSeasoningRecipeHint(level.seasonings);
  if (hasSeasonings) {
    const grouped = summarizeSeasonings(level.seasonings);
    const preview = evaluateFeedingAlchemy(level.seasonings, run.mods.flavorBonusMult);
    const hasRecipe = preview.recipes.length > 0;
    const pulse = hasRecipe ? 0.5 + 0.5 * Math.sin(nowSec * 5.2) : 0;

    ctx.font = `700 10.5px ${FONT_SANS}`;
    const hintLines = wrapText(ctx, hintText, panelW - 20).slice(0, 2);
    const stripH = 29 + Math.max(1, hintLines.length) * 14 + 5;

    ctx.save();
    if (hasRecipe) {
      ctx.shadowColor = `rgba(255, 209, 102, ${0.3 + pulse * 0.25})`;
      ctx.shadowBlur = 12;
    }
    drawPanel(
      ctx,
      x,
      nextY,
      panelW,
      stripH,
      10,
      hasRecipe ? 'rgba(30, 18, 44, 0.9)' : 'rgba(18, 10, 32, 0.84)',
      hasRecipe ? '#ffd166' : 'rgba(255, 230, 160, 0.42)',
      hasRecipe ? 1.8 : 1.3,
      false
    );
    ctx.restore();

    if (hasRecipe) {
      ctx.save();
      roundRectPath(ctx, x + 2, nextY + 2, panelW - 4, stripH - 4, 8);
      ctx.fillStyle = `rgba(255, 209, 102, ${0.06 + pulse * 0.05})`;
      ctx.fill();
      ctx.restore();
    }

    ctx.font = `800 11px ${FONT_SANS}`;
    ctx.fillStyle = hasRecipe ? '#ffd166' : '#ffeaa7';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('调味', x + 10, nextY + 14.5);

    let cx = x + 42;
    for (const entry of grouped) {
      const def = SEASONINGS[entry.kind];
      const txt = entry.count > 1 ? `${def.icon}×${entry.count}` : def.icon;
      ctx.font = `800 12px ${FONT_SANS}`;
      const pillW = Math.max(28, ctx.measureText(txt).width + 12);
      drawPill(
        ctx,
        cx,
        nextY + 4.5,
        pillW,
        20,
        entry.count > 1 ? `${def.color}28` : 'rgba(255, 255, 255, 0.1)',
        def.color,
        entry.count > 1 ? 1.4 : 1.1
      );
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.fillText(txt, cx + pillW / 2, nextY + 15);
      cx += pillW + 5;
    }

    // Grade preview pill on right
    const gradeColor =
      preview.grade === 'S'
        ? '#ffd166'
        : preview.grade === 'A'
          ? '#5cf2ff'
          : preview.grade === 'B'
            ? '#55efc4'
            : '#dfe6e9';
    drawPill(
      ctx,
      x + panelW - 44,
      nextY + 4.5,
      34,
      20,
      'rgba(255, 255, 255, 0.12)',
      gradeColor,
      1.2
    );
    ctx.font = `900 11px ${FONT_DISPLAY}`;
    ctx.fillStyle = gradeColor;
    ctx.textAlign = 'center';
    ctx.fillText(`${preview.grade}级`, x + panelW - 27, nextY + 15);

    // Live Recipe Hint / Synergy Guide right below carried seasoning icons
    ctx.font = hasRecipe ? `800 10.5px ${FONT_SANS}` : `700 10px ${FONT_SANS}`;
    ctx.fillStyle = hasRecipe ? '#ffd166' : '#fff4cc';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    for (let li = 0; li < hintLines.length; li++) {
      ctx.fillText(hintLines[li], x + 10, nextY + 29 + li * 14, panelW - 20);
    }

    nextY += stripH + 6;
  } else {
    const emptyH = 24;
    drawPanel(
      ctx,
      x,
      nextY,
      panelW,
      emptyH,
      9,
      'rgba(16, 10, 30, 0.72)',
      'rgba(255, 255, 255, 0.16)',
      1.1,
      false
    );
    ctx.font = `800 10px ${FONT_SANS}`;
    ctx.fillStyle = '#ffeaa7';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('🌶 调味', x + 9, nextY + emptyH / 2 + 0.5);

    ctx.font = `700 10px ${FONT_SANS}`;
    ctx.fillStyle = 'rgba(255, 244, 204, 0.82)';
    ctx.fillText(hintText, x + 52, nextY + emptyH / 2 + 0.5, panelW - 60);
    nextY += emptyH + 6;
  }

  // Relic Icon Strip
  if (ownedRelics.length > 0) {
    const iconSize = 24;
    const gap = 5;
    const maxPerRow = 10;
    const shown = ownedRelics.slice(0, maxPerRow);
    for (let i = 0; i < shown.length; i++) {
      const [id, count] = shown[i];
      const relic = getRelicById(id);
      if (!relic) continue;
      const rx = x + i * (iconSize + gap);
      drawPanel(
        ctx,
        rx,
        nextY,
        iconSize,
        iconSize,
        7,
        'rgba(16, 10, 30, 0.82)',
        relic.color,
        1.4,
        false
      );
      ctx.font = `700 13px ${FONT_SANS}`;
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(relic.icon, rx + iconSize / 2, nextY + iconSize / 2 + 0.5);

      if (count > 1) {
        ctx.font = `900 9px ${FONT_DISPLAY}`;
        ctx.fillStyle = '#ffd166';
        ctx.textAlign = 'right';
        ctx.fillText(`×${count}`, rx + iconSize - 2, nextY + iconSize - 4);
      }
    }
    if (ownedRelics.length > maxPerRow) {
      const extraX = x + maxPerRow * (iconSize + gap);
      ctx.font = `800 11px ${FONT_SANS}`;
      ctx.fillStyle = '#dfe6e9';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(`+${ownedRelics.length - maxPerRow}`, extraX + 2, nextY + iconSize / 2);
    }
  }
}

function renderTopCenterHud(
  ctx: CanvasRenderingContext2D,
  width: number,
  level: LevelState,
  run: RunState,
  nowSec: number
): void {
  const cx = width / 2;
  let y = 14;

  // Boss HP + Phase Bar
  if (level.monster.isBoss) {
    const m = level.monster;
    const barW = clamp(width * 0.42, 340, 520);
    const barH = m.vulnerable && !m.fed ? 76 : 54;
    const bx = cx - barW / 2;
    const pulse = 0.5 + 0.5 * Math.sin(nowSec * 9);

    drawPanel(
      ctx,
      bx,
      y,
      barW,
      barH,
      14,
      'rgba(18, 8, 30, 0.88)',
      m.vulnerable && !m.fed
        ? '#ffd166'
        : m.bossPhase === 2
          ? '#ff4757'
          : '#ff9ff3',
      m.vulnerable && !m.fed ? 2.6 : 1.8,
      true
    );

    // Boss Name & Phase Badge
    const phaseText = m.bossPhase === 2 ? 'P2 · 狂暴' : 'P1';
    const phaseColor = m.bossPhase === 2 ? '#ff4757' : '#ff9ff3';
    drawPill(ctx, bx + 12, y + 8, m.bossPhase === 2 ? 68 : 38, 19, 'rgba(255, 255, 255, 0.1)', phaseColor, 1.3);
    ctx.font = `900 11px ${FONT_DISPLAY}`;
    ctx.fillStyle = phaseColor;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(phaseText, bx + 12 + (m.bossPhase === 2 ? 34 : 19), y + 18);

    ctx.font = `900 14px ${FONT_SANS}`;
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.fillText(m.bossName || '星域巨兽', cx, y + 18);

    // Cores status on right
    const aliveCores = m.cores.filter((c) => !c.dead).length;
    if (m.cores.length > 0 && !m.vulnerable) {
      ctx.font = `800 11px ${FONT_SANS}`;
      ctx.fillStyle = '#ffd166';
      ctx.textAlign = 'right';
      ctx.fillText(`核心 ${aliveCores}/${m.cores.length}`, bx + barW - 14, y + 18);
    } else if (!m.vulnerable) {
      ctx.font = `800 11px ${FONT_DISPLAY}`;
      ctx.fillStyle = '#ffd1dc';
      ctx.textAlign = 'right';
      ctx.fillText(
        `${Math.max(0, Math.ceil(m.bossHp))} / ${Math.ceil(m.bossMaxHp)}`,
        bx + barW - 14,
        y + 18
      );
    }

    // HP Bar Fill
    const hpX = bx + 14;
    const hpY = y + 32;
    const hpW = barW - 28;
    const hpH = 13;
    const hpRatio = clamp(m.bossHp / Math.max(1, m.bossMaxHp), 0, 1);

    roundRectPath(ctx, hpX, hpY, hpW, hpH, 6.5);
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
      roundRectPath(ctx, hpX, hpY, Math.max(8, hpW * hpRatio), hpH, 6.5);
      ctx.fillStyle = grad;
      ctx.fill();
    }

    // 50% Phase 2 threshold tick
    ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
    ctx.fillRect(hpX + hpW * 0.5 - 1, hpY - 1, 2, hpH + 2);

    // Vulnerable execution prompt
    if (m.vulnerable && !m.fed) {
      const glowAlpha = 0.22 + 0.2 * pulse;
      drawPill(
        ctx,
        bx + 18,
        y + 50,
        barW - 36,
        20,
        `rgba(255, 209, 102, ${glowAlpha})`,
        '#ffd166',
        1.5
      );
      ctx.font = `900 12px ${FONT_DISPLAY}`;
      ctx.fillStyle = '#fff9d6';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('★ FEED ME! 跳进嘴里处决! ★', cx, y + 60.5);
    }

    y += barH + 8;
  }

  // Stage Banner (fade smoothly)
  if (level.stageBannerTimer > 0) {
    const palette = getBiomePalette(run.sectorIndex);
    const diff = getSectorDifficulty(run.sectorIndex);
    const alpha = clamp(level.stageBannerTimer / 0.55, 0, 1);
    ctx.save();
    ctx.globalAlpha = alpha;
    const bannerW = 340;
    const bannerH = 48;
    drawPanel(
      ctx,
      cx - bannerW / 2,
      y,
      bannerW,
      bannerH,
      14,
      'rgba(16, 10, 28, 0.88)',
      palette.planetRim,
      2,
      true
    );
    ctx.font = `900 16px ${FONT_SANS}`;
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(level.stageTitle, cx, y + 18);

    ctx.font = `700 11px ${FONT_SANS}`;
    ctx.fillStyle = palette.planetRim;
    ctx.fillText(`${palette.subtitle} · 难度 ${diff.label}`, cx, y + 36);
    ctx.restore();
    y += bannerH + 8;
  }

  // Chrono Slow Active Bar
  if (level.chronoTimer > 0) {
    const cw = 210;
    const ch = 22;
    drawPill(ctx, cx - cw / 2, y, cw, ch, 'rgba(24, 16, 42, 0.82)', '#ffd166', 1.4);
    const fillW = clamp(level.chronoTimer / 3.6, 0, 1) * (cw - 12);
    roundRectPath(ctx, cx - cw / 2 + 6, y + 4, Math.max(8, fillW), ch - 8, 7);
    ctx.fillStyle = 'rgba(255, 209, 102, 0.35)';
    ctx.fill();
    ctx.font = `800 11px ${FONT_SANS}`;
    ctx.fillStyle = '#fff4cc';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`⏳ 时空缓滞 ${level.chronoTimer.toFixed(1)}s`, cx, y + ch / 2 + 0.5);
  }
}

function renderTopRightHud(
  ctx: CanvasRenderingContext2D,
  width: number,
  muted: boolean
): void {
  const rightX = width - 16;
  const y = 14;

  // Pause [Esc] pill
  const pauseW = 92;
  drawPill(
    ctx,
    rightX - pauseW,
    y,
    pauseW,
    28,
    'rgba(16, 10, 30, 0.82)',
    'rgba(255, 255, 255, 0.26)',
    1.4
  );
  ctx.font = `800 12px ${FONT_SANS}`;
  ctx.fillStyle = '#f5effa';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('⏸ 暂停 [Esc]', rightX - pauseW / 2, y + 14.5);

  // Audio [M] pill
  const audioW = 92;
  const audioX = rightX - pauseW - audioW - 8;
  drawPill(
    ctx,
    audioX,
    y,
    audioW,
    28,
    muted ? 'rgba(255, 71, 87, 0.24)' : 'rgba(16, 10, 30, 0.82)',
    muted ? '#ff6b81' : 'rgba(255, 255, 255, 0.26)',
    1.4
  );
  ctx.fillStyle = muted ? '#ffb8c2' : '#f5effa';
  ctx.fillText(muted ? '🔇 静音 [M]' : '🔊 音效 [M]', audioX + audioW / 2, y + 14.5);

  // Compact Dual-Input Hint Pill below
  const hint1 = 'A/D 移动 · Space 跳跃';
  const hint2 = '左键/J 攻击 · 右键/K 技能 · Shift/Q 切武';
  const hintW = 232;
  const hintH = 38;
  drawPanel(
    ctx,
    rightX - hintW,
    y + 34,
    hintW,
    hintH,
    10,
    'rgba(14, 8, 26, 0.72)',
    'rgba(255, 255, 255, 0.14)',
    1,
    false
  );
  ctx.font = `700 10.5px ${FONT_SANS}`;
  ctx.fillStyle = 'rgba(245, 239, 250, 0.84)';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.fillText(hint1, rightX - 10, y + 46);
  ctx.fillStyle = 'rgba(170, 232, 255, 0.88)';
  ctx.fillText(hint2, rightX - 10, y + 61);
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
    const hw = Math.max(2.6, p.halfW * scale);
    const hh = Math.max(2.6, p.halfH * scale);
    const cr = Math.min(hw, hh, Math.max(1.2, p.cornerR * scale));
    ctx.rotate(p.rotation);
    roundRectPath(ctx, -hw, -hh, hw * 2, hh * 2, cr);
  } else {
    const r = Math.max(2.6, p.radius * scale);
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

function renderStarClusterMinimap(
  ctx: CanvasRenderingContext2D,
  width: number,
  level: LevelState,
  player: PlayerState,
  run: RunState,
  nowSec: number
): void {
  const mapW = 156;
  const mapH = 106;
  const mapX = width - 16 - mapW;
  const mapY = 94; // 8px neatly below top-right controls hint pill (y=48..86)
  const palette = getBiomePalette(run.sectorIndex);

  // Outer bold geometric dark ink card
  drawPanel(
    ctx,
    mapX,
    mapY,
    mapW,
    mapH,
    12,
    'rgba(14, 8, 28, 0.84)',
    'rgba(245, 239, 250, 0.34)',
    2,
    true
  );

  // Clip all radar layers cleanly inside the card
  ctx.save();
  roundRectPath(ctx, mapX + 2, mapY + 2, mapW - 4, mapH - 4, 10);
  ctx.clip();

  // Subtle geometric radar backdrop (crosshair + faint concentric ring)
  const frameCx = mapX + mapW * 0.5;
  const frameCy = mapY + mapH * 0.5;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(mapX + 10, frameCy);
  ctx.lineTo(mapX + mapW - 10, frameCy);
  ctx.moveTo(frameCx, mapY + 10);
  ctx.lineTo(frameCx, mapY + mapH - 10);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(frameCx, frameCy, 34, 0, Math.PI * 2);
  ctx.stroke();

  // Crisp subtle biome-tinted corner brackets
  ctx.save();
  ctx.strokeStyle = palette.planetRim;
  ctx.globalAlpha = 0.5;
  ctx.lineWidth = 1.5;
  const bLen = 7;
  const bi = 5;
  ctx.beginPath();
  // Top-left
  ctx.moveTo(mapX + bi, mapY + bi + bLen);
  ctx.lineTo(mapX + bi, mapY + bi);
  ctx.lineTo(mapX + bi + bLen, mapY + bi);
  // Top-right
  ctx.moveTo(mapX + mapW - bi - bLen, mapY + bi);
  ctx.lineTo(mapX + mapW - bi, mapY + bi);
  ctx.lineTo(mapX + mapW - bi, mapY + bi + bLen);
  // Bottom-left
  ctx.moveTo(mapX + bi, mapY + mapH - bi - bLen);
  ctx.lineTo(mapX + bi, mapY + mapH - bi);
  ctx.lineTo(mapX + bi + bLen, mapY + mapH - bi);
  // Bottom-right
  ctx.moveTo(mapX + mapW - bi - bLen, mapY + mapH - bi);
  ctx.lineTo(mapX + mapW - bi, mapY + mapH - bi);
  ctx.lineTo(mapX + mapW - bi, mapY + mapH - bi - bLen);
  ctx.stroke();
  ctx.restore();

  // Subtle micro-label in top-left corner
  ctx.font = `800 8.5px ${FONT_DISPLAY}`;
  ctx.fillStyle = 'rgba(245, 239, 250, 0.44)';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('星图 RADAR', mapX + 10, mapY + 6);

  if (level.planets.length === 0) {
    ctx.restore();
    return;
  }

  // Build planet lookup & auto-fit bounding box across all planets, orbits, and outer radii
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

  expandBounds(level.monster.x, level.monster.y, level.monster.radius);

  const rawSpanX = Math.max(120, maxX - minX);
  const rawSpanY = Math.max(120, maxY - minY);
  const worldPad = Math.max(60, Math.max(rawSpanX, rawSpanY) * 0.065);
  minX -= worldPad;
  maxX += worldPad;
  minY -= worldPad;
  maxY += worldPad;

  const padLeft = 11;
  const padRight = 11;
  const padTop = 16;
  const padBottom = 10;
  const availW = mapW - padLeft - padRight;
  const availH = mapH - padTop - padBottom;
  const scale = Math.min(availW / (maxX - minX), availH / (maxY - minY));

  const worldCx = (minX + maxX) * 0.5;
  const worldCy = (minY + maxY) * 0.5;
  const plotCx = mapX + padLeft + availW * 0.5;
  const plotCy = mapY + padTop + availH * 0.5;

  const toX = (wx: number): number => plotCx + (wx - worldCx) * scale;
  const toY = (wy: number): number => plotCy + (wy - worldCy) * scale;

  // 1. Subtle dashed orbit circles for orbiting moons
  ctx.save();
  ctx.setLineDash([2.5, 3]);
  ctx.strokeStyle = 'rgba(140, 238, 255, 0.28)';
  ctx.lineWidth = 1;
  for (const p of level.planets) {
    if (p.orbitParentId !== null && p.orbitRadius > 0) {
      const parent = planetById.get(p.orbitParentId);
      if (parent) {
        ctx.beginPath();
        ctx.arc(
          toX(parent.x),
          toY(parent.y),
          Math.max(3, p.orbitRadius * scale),
          0,
          Math.PI * 2
        );
        ctx.stroke();
      }
    }
  }
  ctx.restore();

  // 2. Planets (two-pass: muted solid planets first, then highlighted special planets on top)
  const isSpecialPlanet = (p: Planet): boolean =>
    p.kind === 'start' ||
    p.kind === 'bounce' ||
    p.kind === 'conveyor' ||
    p.kind === 'orbiting' ||
    p.orbitParentId !== null ||
    p.kind === 'crumble' ||
    p.kind === 'monster';

  for (const p of level.planets) {
    if (isSpecialPlanet(p)) continue;
    const px = toX(p.x);
    const py = toY(p.y);
    if (p.kind === 'phase' && p.phaseState === 'ghost') {
      drawMinimapPlanetShape(
        ctx,
        p,
        px,
        py,
        scale,
        'rgba(148, 138, 182, 0.16)',
        'rgba(205, 198, 232, 0.35)',
        0.9,
        [2, 2]
      );
    } else {
      drawMinimapPlanetShape(
        ctx,
        p,
        px,
        py,
        scale,
        'rgba(148, 138, 182, 0.72)',
        'rgba(216, 210, 240, 0.38)',
        0.9
      );
    }
  }

  for (const p of level.planets) {
    if (!isSpecialPlanet(p)) continue;
    const px = toX(p.x);
    const py = toY(p.y);

    if (p.kind === 'monster') {
      const mPulse = 0.5 + 0.5 * Math.sin(nowSec * 6.5);
      const isVuln = level.monster.vulnerable && !level.monster.fed;
      const baseR = Math.max(3.6, p.radius * scale);

      // Base monster planet silhouette
      drawMinimapPlanetShape(
        ctx,
        p,
        px,
        py,
        scale,
        isVuln ? 'rgba(255, 209, 102, 0.34)' : 'rgba(255, 106, 178, 0.34)',
        isVuln ? '#ffd166' : '#ff70c8',
        1.2
      );

      // Pulsing pink/gold outer ring
      ctx.save();
      ctx.beginPath();
      ctx.arc(px, py, baseR + 2.2 + mPulse * 2.8, 0, Math.PI * 2);
      ctx.strokeStyle = isVuln ? '#ffd166' : '#ff70c8';
      ctx.globalAlpha = 0.4 + 0.55 * (1 - mPulse);
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.restore();

      // Crisp pulsing star marker
      drawStarIcon(
        ctx,
        px,
        py,
        4.1 + mPulse * 0.85,
        1.9 + mPulse * 0.3,
        5,
        isVuln ? '#ffd166' : '#ff85d0'
      );
    } else if (p.kind === 'start') {
      ctx.save();
      ctx.beginPath();
      ctx.arc(px, py, Math.max(4.4, p.radius * scale + 1.8), 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
      ctx.fill();
      ctx.restore();
      drawMinimapPlanetShape(
        ctx,
        p,
        px,
        py,
        scale,
        '#f4f6ff',
        'rgba(255, 255, 255, 0.92)',
        1.1
      );
    } else if (p.kind === 'bounce') {
      drawMinimapPlanetShape(ctx, p, px, py, scale, '#38ef7d', '#d3ffe4', 1.1);
    } else if (p.kind === 'conveyor') {
      drawMinimapPlanetShape(ctx, p, px, py, scale, '#1c2a4a', '#00f5d4', 1.2);
    } else if (p.kind === 'crumble') {
      if (p.crumbleState === 'collapsed') {
        drawMinimapPlanetShape(
          ctx,
          p,
          px,
          py,
          scale,
          null,
          '#ffb347',
          1.2,
          [2, 2]
        );
      } else {
        drawMinimapPlanetShape(
          ctx,
          p,
          px,
          py,
          scale,
          p.crumbleState === 'shaking' ? '#ffd166' : '#f59e0b',
          '#ffe6a7',
          1
        );
      }
    } else {
      // Orbiting moon: bright cyan-white dot
      drawMinimapPlanetShape(ctx, p, px, py, scale, '#b8f7ff', '#ffffff', 1.1);
    }
  }

  // 2.5 Faint Paired Wormhole Portals (cyan rings) & Directional Boost Rings on Star Radar
  if (level.portals && level.portals.length > 0) {
    ctx.save();
    const pairMap = new Map<number, { x: number; y: number; color: string }[]>();
    for (const portal of level.portals) {
      const mx = toX(portal.x);
      const my = toY(portal.y);
      const list = pairMap.get(portal.pairId);
      if (list) list.push({ x: mx, y: my, color: portal.color });
      else pairMap.set(portal.pairId, [{ x: mx, y: my, color: portal.color }]);
    }
    ctx.setLineDash([2, 3]);
    ctx.lineWidth = 0.85;
    for (const [, pair] of pairMap) {
      if (pair.length >= 2) {
        ctx.strokeStyle = pair[0].color || '#00f5d4';
        ctx.globalAlpha = 0.28;
        ctx.beginPath();
        ctx.moveTo(pair[0].x, pair[0].y);
        ctx.lineTo(pair[1].x, pair[1].y);
        ctx.stroke();
      }
    }
    ctx.setLineDash([]);
    for (const portal of level.portals) {
      const mx = toX(portal.x);
      const my = toY(portal.y);
      ctx.beginPath();
      ctx.arc(mx, my, 2.7, 0, Math.PI * 2);
      ctx.strokeStyle = portal.color || '#00f5d4';
      ctx.globalAlpha = 0.72;
      ctx.lineWidth = 1.25;
      ctx.stroke();
    }
    ctx.restore();
  }

  if (level.boostRings && level.boostRings.length > 0) {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const ring of level.boostRings) {
      const rx = toX(ring.x);
      const ry = toY(ring.y);
      ctx.save();
      ctx.translate(rx, ry);
      ctx.rotate(ring.angle);
      ctx.strokeStyle = '#ffd166';
      ctx.globalAlpha = 0.62;
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(-2.2, -2.3);
      ctx.lineTo(1.8, 0);
      ctx.lineTo(-2.2, 2.3);
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }

  // 3. Uncollected droppedWeapons: tiny golden sparkle dots
  for (const dw of level.droppedWeapons) {
    const wx = toX(dw.x);
    const wy = toY(dw.y);
    const twinkle = 0.78 + 0.32 * Math.sin(nowSec * 7.5 + dw.id * 1.7);
    const outer = 3.1 * twinkle;
    const inner = 0.95 * twinkle;

    ctx.save();
    ctx.translate(wx, wy);
    ctx.beginPath();
    ctx.arc(0, 0, outer * 0.95, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 209, 102, 0.28)';
    ctx.fill();

    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const r = i % 2 === 0 ? outer : inner;
      const a = (i * Math.PI) / 4;
      const sx = Math.cos(a) * r;
      const sy = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    }
    ctx.closePath();
    ctx.fillStyle = '#ffd166';
    ctx.fill();

    ctx.beginPath();
    ctx.arc(0, 0, 0.95, 0, Math.PI * 2);
    ctx.fillStyle = '#fffdf0';
    ctx.fill();
    ctx.restore();
  }

  // 4. Alive elite enemies: tiny pulsing orange-red warning dots
  for (const e of level.enemies) {
    if (e.dead || e.tier !== 'elite') continue;
    const ex = toX(e.x);
    const ey = toY(e.y);
    const ePulse = 0.5 + 0.5 * Math.sin(nowSec * 9.5 + e.id * 1.3);

    ctx.save();
    ctx.beginPath();
    ctx.arc(ex, ey, 3.2 + ePulse * 2.4, 0, Math.PI * 2);
    ctx.strokeStyle = '#ff5733';
    ctx.globalAlpha = 0.35 + 0.55 * (1 - ePulse);
    ctx.lineWidth = 1.1;
    ctx.stroke();

    ctx.globalAlpha = 1;
    ctx.beginPath();
    ctx.arc(ex, ey, 2.1 + ePulse * 0.35, 0, Math.PI * 2);
    ctx.fillStyle = '#ff5733';
    ctx.fill();
    ctx.strokeStyle = '#ffd6c4';
    ctx.lineWidth = 0.8;
    ctx.stroke();
    ctx.restore();
  }

  // 5. Player position: bright pulsing white/accent dot with tiny facing/up indicator
  const px = clamp(toX(player.x), mapX + 7, mapX + mapW - 7);
  const py = clamp(toY(player.y), mapY + 7, mapY + mapH - 7);
  const char = getCharacter(run.characterId);
  const pPulse = 0.5 + 0.5 * Math.sin(nowSec * 8.2);

  const nLen = Math.hypot(player.nx, player.ny);
  const ux = nLen > 0.01 ? player.nx / nLen : 0;
  const uy = nLen > 0.01 ? player.ny / nLen : -1;
  const facingDir = player.facing >= 0 ? 1 : -1;
  const indicatorAngle = Math.atan2(uy, ux) + facingDir * 0.28;

  ctx.save();
  ctx.translate(px, py);

  // Pulsing outer accent ring
  ctx.beginPath();
  ctx.arc(0, 0, 4.4 + pPulse * 2.3, 0, Math.PI * 2);
  ctx.strokeStyle = char.accentColor;
  ctx.globalAlpha = 0.45 + 0.5 * (1 - pPulse);
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.globalAlpha = 1;

  // Tiny directional facing/up chevron
  ctx.save();
  ctx.rotate(indicatorAngle);
  ctx.beginPath();
  ctx.moveTo(6.4, 0);
  ctx.lineTo(2.4, -2.1);
  ctx.lineTo(2.4, 2.1);
  ctx.closePath();
  ctx.fillStyle = char.accentColor;
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 0.7;
  ctx.stroke();
  ctx.restore();

  // High-contrast ink halo + bright white core with accent rim
  ctx.beginPath();
  ctx.arc(0, 0, 3.3, 0, Math.PI * 2);
  ctx.fillStyle = '#120d1d';
  ctx.fill();

  ctx.beginPath();
  ctx.arc(0, 0, 2.4 + pPulse * 0.25, 0, Math.PI * 2);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.strokeStyle = char.accentColor;
  ctx.lineWidth = 1.1;
  ctx.stroke();

  ctx.restore();

  // Restore outer card clip
  ctx.restore();
}

function drawWeaponSlotCard(
  ctx: CanvasRenderingContext2D,
  inst: WeaponInstance | undefined,
  run: RunState,
  slotIndex: number,
  isActive: boolean,
  x: number,
  y: number,
  w: number,
  h: number
): void {
  if (!inst) {
    // Empty weapon slot
    ctx.save();
    roundRectPath(ctx, x, y, w, h, 12);
    ctx.fillStyle = 'rgba(16, 10, 30, 0.56)';
    ctx.fill();
    ctx.setLineDash([5, 4]);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.restore();

    drawKeycap(ctx, `${slotIndex + 1}`, x + 8, y + 8, 19);
    ctx.font = `700 12px ${FONT_SANS}`;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('空武器槽', x + w / 2, y + h / 2 - 4);
    ctx.font = `600 10px ${FONT_SANS}`;
    ctx.fillText('拾取地面武器自动装备', x + w / 2, y + h / 2 + 14);
    return;
  }

  const def = getWeaponDef(inst.weaponId);
  const rarity = RARITY_META[inst.rarity];
  const dmg = getWeaponDamage(inst);
  const rate = getWeaponFireRate(inst, run);
  const critPct = Math.round(getWeaponCritChance(inst, run) * 100);
  const mpCost = getEffectiveMpCost(inst);

  drawPanel(
    ctx,
    x,
    y,
    w,
    h,
    12,
    isActive ? 'rgba(22, 14, 42, 0.94)' : 'rgba(16, 10, 28, 0.72)',
    isActive ? rarity.color : 'rgba(255, 255, 255, 0.2)',
    isActive ? 2.4 : 1.3,
    isActive
  );

  // Subtle top rarity strip on active weapon
  if (isActive) {
    ctx.save();
    roundRectPath(ctx, x + 2, y + 2, w - 4, 4, 2);
    ctx.fillStyle = rarity.color;
    ctx.fill();
    ctx.restore();
  }

  // Row 1: Slot badge + Weapon Name + MP Cost badge
  const kw = drawKeycap(
    ctx,
    `${slotIndex + 1}`,
    x + 8,
    y + 9,
    18,
    isActive ? rarity.color : undefined
  );

  const mpText =
    mpCost === 0 ? '0 蓝' : def.continuous ? `${mpCost}蓝/s` : `${mpCost} 蓝`;
  ctx.font = `800 10.5px ${FONT_SANS}`;
  const mpBadgeW = Math.max(40, ctx.measureText(mpText).width + 12);
  drawPill(
    ctx,
    x + w - mpBadgeW - 8,
    y + 9,
    mpBadgeW,
    18,
    mpCost === 0 ? 'rgba(46, 213, 115, 0.18)' : 'rgba(84, 160, 255, 0.22)',
    mpCost === 0 ? '#2ed573' : '#54a0ff',
    1.1
  );
  ctx.fillStyle = mpCost === 0 ? '#7bed9f' : '#9ceeff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(mpText, x + w - mpBadgeW / 2 - 8, y + 18.5);

  ctx.font = `900 12.5px ${FONT_SANS}`;
  ctx.fillStyle = isActive ? '#ffffff' : 'rgba(255, 255, 255, 0.74)';
  ctx.textAlign = 'left';
  ctx.fillText(def.name, x + 12 + kw, y + 18.5, w - kw - mpBadgeW - 26);

  // Row 2: 3 Core Stats Strip (攻 / 速 / 暴)
  const statRowY = y + 31;
  roundRectPath(ctx, x + 8, statRowY, w - 16, 17, 5);
  ctx.fillStyle = isActive ? 'rgba(255, 255, 255, 0.08)' : 'rgba(255, 255, 255, 0.04)';
  ctx.fill();

  const statsText = `攻 ${dmg} · 速 ${rate.toFixed(1)}/s · 暴 ${critPct}%`;
  ctx.font = `800 10.5px ${FONT_SANS}`;
  ctx.fillStyle = isActive ? '#f7f9ff' : 'rgba(235, 240, 255, 0.62)';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(statsText, x + w / 2, statRowY + 9, w - 22);

  // Row 3: Rarity + Category + Star Core Mods (max 2)
  const row3Y = y + 52;
  ctx.font = `800 10px ${FONT_SANS}`;
  ctx.fillStyle = rarity.color;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  const metaTxt = `${rarity.label}·${CATEGORY_LABEL[def.category]}`;
  ctx.fillText(metaTxt, x + 10, row3Y + 7);

  // Mod badges right-aligned on row 3
  let modRightX = x + w - 8;
  for (let mIdx = 1; mIdx >= 0; mIdx--) {
    const modId = inst.mods[mIdx];
    if (modId) {
      const mod = STAR_CORE_MODS[modId];
      const shortName = mod.name.slice(0, 2);
      const label = `${mod.icon}${shortName}`;
      ctx.font = `700 9.5px ${FONT_SANS}`;
      const mw = Math.max(38, ctx.measureText(label).width + 10);
      drawPill(
        ctx,
        modRightX - mw,
        row3Y - 1,
        mw,
        15,
        'rgba(255, 255, 255, 0.12)',
        mod.color,
        1.1
      );
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.fillText(label, modRightX - mw / 2, row3Y + 7);
      modRightX -= mw + 4;
    } else {
      const mw = 15;
      drawPill(
        ctx,
        modRightX - mw,
        row3Y - 1,
        mw,
        15,
        'rgba(255, 255, 255, 0.04)',
        'rgba(255, 255, 255, 0.2)',
        1
      );
      ctx.font = `700 9px ${FONT_SANS}`;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
      ctx.textAlign = 'center';
      ctx.fillText('○', modRightX - mw / 2, row3Y + 7);
      modRightX -= mw + 4;
    }
  }

  // Row 4: Jump Synergy Short Cue
  const synY = y + 73;
  ctx.font = `700 9.5px ${FONT_SANS}`;
  ctx.fillStyle = isActive ? '#ffeaa7' : 'rgba(255, 255, 255, 0.46)';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(`跳联: ${def.jumpSynergy}`, x + 10, synY, w - 20);
}

function renderBottomActionBar(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  player: PlayerState,
  run: RunState,
  nowSec: number
): number {
  const char = getCharacter(run.characterId);
  const slotW = width < 960 ? 204 : 236;
  const slotH = 84;
  const swapBadgeW = 62;
  const skillW = width < 960 ? 156 : 180;
  const gap = 10;

  const totalW = slotW * 2 + swapBadgeW + skillW + gap * 3;
  const startX = (width - totalW) / 2;
  const barY = height - slotH - 12;

  // Orbit Flow & Active Buff Indicator Pills floating right above action bar
  const buffPills: { text: string; color: string; ratio?: number }[] = [];
  if (player.landedNewPlanetTimer > 0) {
    buffPills.push({
      text: player.landedFirstHitReady ? '✦ 跨星充能 · 首击强化!' : '✦ 跨星充能!',
      color: '#5cf2ff',
      ratio: clamp(player.landedNewPlanetTimer / 1.6, 0, 1),
    });
  }
  if (player.wingmanTimer > 0) {
    buffPills.push({
      text: `🛸 僚机齐射 ${player.wingmanTimer.toFixed(1)}s`,
      color: '#00f5d4',
      ratio: clamp(player.wingmanTimer / 4, 0, 1),
    });
  }
  if (player.aegisTimer > 0 && player.aegisShieldHp > 0) {
    buffPills.push({
      text: `⚡ 过载护盾 ${player.aegisTimer.toFixed(1)}s`,
      color: '#a29bfe',
      ratio: clamp(player.aegisTimer / 5, 0, 1),
    });
  }
  if (player.pulseBoostTimer > 0) {
    buffPills.push({
      text: `⚡ 脉冲加速`,
      color: '#5cf2ff',
    });
  }
  if (player.gatlingHeat > 0.15) {
    buffPills.push({
      text: `🔥 预热 ${Math.round(player.gatlingHeat * 100)}%`,
      color: '#fdcb6e',
      ratio: clamp(player.gatlingHeat, 0, 1),
    });
  }

  let topBoundY = barY;
  if (buffPills.length > 0) {
    const pillH = 22;
    const pillY = barY - pillH - 8;
    topBoundY = pillY;
    ctx.font = `800 11px ${FONT_SANS}`;
    const widths = buffPills.map((b) => ctx.measureText(b.text).width + 24);
    const sumW = widths.reduce((a, b) => a + b, 0) + (buffPills.length - 1) * 8;
    let bx = (width - sumW) / 2;

    for (let i = 0; i < buffPills.length; i++) {
      const bp = buffPills[i];
      const bw = widths[i];
      drawPill(ctx, bx, pillY, bw, pillH, 'rgba(16, 10, 32, 0.88)', bp.color, 1.5);
      if (bp.ratio !== undefined) {
        roundRectPath(ctx, bx + 3, pillY + 3, Math.max(6, (bw - 6) * bp.ratio), pillH - 6, 8);
        ctx.fillStyle = `${bp.color}33`;
        ctx.fill();
      }
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(bp.text, bx + bw / 2, pillY + pillH / 2 + 0.5);
      bx += bw + 8;
    }
  }

  // Weapon Slot [1]
  drawWeaponSlotCard(
    ctx,
    run.weapons[0],
    run,
    0,
    run.activeWeaponIdx === 0,
    startX,
    barY + (run.activeWeaponIdx === 0 ? -4 : 0),
    slotW,
    slotH
  );

  // Center Swap Badge [Shift / Q / 中键]
  const swapX = startX + slotW + gap;
  const swapY = barY + Math.floor((slotH - 46) / 2);
  drawPanel(
    ctx,
    swapX,
    swapY,
    swapBadgeW,
    46,
    10,
    'rgba(18, 12, 34, 0.84)',
    run.weapons.length > 1 ? 'rgba(255, 255, 255, 0.34)' : 'rgba(255, 255, 255, 0.14)',
    1.2,
    false
  );
  ctx.font = `900 14px ${FONT_SANS}`;
  ctx.fillStyle = run.weapons.length > 1 ? '#ffd166' : 'rgba(255, 255, 255, 0.35)';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('⇄', swapX + swapBadgeW / 2, swapY + 13);
  ctx.font = `800 9px ${FONT_SANS}`;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.fillText('Shift/Q', swapX + swapBadgeW / 2, swapY + 28);
  ctx.fillStyle = 'rgba(180, 220, 255, 0.72)';
  ctx.fillText('中键', swapX + swapBadgeW / 2, swapY + 38);

  // Weapon Slot [2]
  const slot2X = swapX + swapBadgeW + gap;
  drawWeaponSlotCard(
    ctx,
    run.weapons[1],
    run,
    1,
    run.activeWeaponIdx === 1,
    slot2X,
    barY + (run.activeWeaponIdx === 1 ? -4 : 0),
    slotW,
    slotH
  );

  // Character Tactical Skill Slot ([右键 / K])
  const skillX = slot2X + slotW + gap;
  const ready = player.tacticalCooldown <= 0.01;
  const cdFrac =
    player.tacticalMaxCooldown > 0
      ? clamp(player.tacticalCooldown / player.tacticalMaxCooldown, 0, 1)
      : 0;
  const readyPulse = ready ? 0.5 + 0.5 * Math.sin(nowSec * 6.5) : 0;

  drawPanel(
    ctx,
    skillX,
    barY,
    skillW,
    slotH,
    12,
    ready ? 'rgba(24, 14, 44, 0.94)' : 'rgba(16, 10, 28, 0.8)',
    ready ? char.accentColor : 'rgba(255, 255, 255, 0.24)',
    ready ? 2.2 + readyPulse * 0.8 : 1.4,
    ready
  );

  // Cooldown fill overlay (bottom-up charge bar)
  if (!ready) {
    const chargeH = (slotH - 4) * (1 - cdFrac);
    ctx.save();
    roundRectPath(ctx, skillX + 2, barY + slotH - 2 - chargeH, skillW - 4, chargeH, 10);
    ctx.fillStyle = `${char.accentColor}26`;
    ctx.fill();
    ctx.restore();
  } else {
    ctx.save();
    roundRectPath(ctx, skillX + 2, barY + 2, skillW - 4, slotH - 4, 10);
    ctx.fillStyle = `${char.accentColor}${Math.round((0.1 + readyPulse * 0.1) * 255)
      .toString(16)
      .padStart(2, '0')}`;
    ctx.fill();
    ctx.restore();
  }

  // Radial CD Ring on left of skill card
  const ringCx = skillX + 28;
  const ringCy = barY + slotH / 2;
  const ringR = 19;
  ctx.beginPath();
  ctx.arc(ringCx, ringCy, ringR, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(10, 6, 20, 0.72)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(
    ringCx,
    ringCy,
    ringR,
    -Math.PI / 2,
    -Math.PI / 2 + Math.PI * 2 * (1 - cdFrac)
  );
  ctx.strokeStyle = ready ? char.accentColor : '#ffd166';
  ctx.lineWidth = 3.2;
  ctx.stroke();

  ctx.font = `900 ${ready ? 11 : 12}px ${FONT_DISPLAY}`;
  ctx.fillStyle = ready ? char.accentColor : '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(
    ready ? 'READY' : `${player.tacticalCooldown.toFixed(1)}`,
    ringCx,
    ringCy + 0.5
  );

  // Skill Name & Keybind
  const textX = skillX + 56;
  ctx.font = `900 13px ${FONT_SANS}`;
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(char.tacticalSkillName, textX, barY + 23, skillW - 64);

  drawKeycap(
    ctx,
    '右键 / K',
    textX,
    barY + 37,
    18,
    ready ? char.accentColor : undefined
  );

  ctx.font = `700 10px ${FONT_SANS}`;
  ctx.fillStyle = ready ? '#a8ffdb' : 'rgba(255, 255, 255, 0.55)';
  ctx.textAlign = 'left';
  ctx.fillText(ready ? '技能就绪!' : `CD ${char.tacticalSkillCooldown}s`, textX, barY + 67);

  return topBoundY;
}

interface CompareDeltas {
  dmg: number;
  rate: number;
  critPct: number;
  mp: number;
}

function renderWeaponCompareCard(
  ctx: CanvasRenderingContext2D,
  width: number,
  anchorBottomY: number,
  curr: WeaponInstance | undefined,
  ground: WeaponInstance,
  run: RunState,
  hasEmptySlot: boolean
): void {
  const cardW = Math.min(width - 40, 620);
  const cardH = 216;
  const x = (width - cardW) / 2;
  const y = Math.max(88, anchorBottomY - cardH - 12);

  const gDef = getWeaponDef(ground.weaponId);
  const gRarity = RARITY_META[ground.rarity];
  const gDmg = getWeaponDamage(ground);
  const gRate = getWeaponFireRate(ground, run);
  const gCritPct = Math.round(getWeaponCritChance(ground, run) * 100);
  const gMp = getEffectiveMpCost(ground);

  drawPanel(
    ctx,
    x,
    y,
    cardW,
    cardH,
    16,
    'rgba(14, 9, 28, 0.94)',
    gRarity.color,
    2.2,
    true
  );

  const colW = (cardW - 56) / 2;
  const leftX = x + 14;
  const rightX = x + cardW - colW - 14;

  // Helper to render one weapon column with explicit 4-row stat table
  const drawColumn = (
    inst: WeaponInstance | undefined,
    cx: number,
    title: string,
    deltas: CompareDeltas | null
  ) => {
    ctx.font = `800 10.5px ${FONT_SANS}`;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(title, cx, y + 10);

    if (!inst) {
      ctx.font = `700 12px ${FONT_SANS}`;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
      ctx.fillText('无当前武器', cx, y + 36);
      return;
    }

    const def = getWeaponDef(inst.weaponId);
    const rar = RARITY_META[inst.rarity];
    const dmg = getWeaponDamage(inst);
    const rate = getWeaponFireRate(inst, run);
    const critPct = Math.round(getWeaponCritChance(inst, run) * 100);
    const mp = getEffectiveMpCost(inst);

    // Category pill top-right
    ctx.font = `800 10px ${FONT_SANS}`;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.68)';
    ctx.textAlign = 'right';
    ctx.fillText(CATEGORY_LABEL[def.category], cx + colW, y + 10);

    // Weapon name & rarity pill
    ctx.textAlign = 'left';
    ctx.font = `900 14px ${FONT_SANS}`;
    ctx.fillStyle = rar.color;
    ctx.fillText(def.name, cx, y + 26, colW - 60);

    drawPill(ctx, cx + colW - 54, y + 24, 54, 18, 'rgba(255, 255, 255, 0.1)', rar.color, 1.1);
    ctx.font = `800 10px ${FONT_SANS}`;
    ctx.fillStyle = rar.color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(rar.label, cx + colW - 27, y + 33.5);

    // 4 Explicit Stat Rows Box (攻击力 / 攻速 / 暴击率 / 耗蓝)
    const boxY = y + 48;
    const boxH = 70;
    roundRectPath(ctx, cx, boxY, colW, boxH, 8);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
    ctx.lineWidth = 1;
    ctx.stroke();

    const rows: {
      label: string;
      value: string;
      valueColor: string;
      deltaText: string;
      deltaColor: string;
    }[] = [
      {
        label: '攻击力',
        value: `${dmg}`,
        valueColor: '#ffffff',
        deltaText:
          deltas && deltas.dmg !== 0
            ? deltas.dmg > 0
              ? `▲+${deltas.dmg}`
              : `▼${deltas.dmg}`
            : '',
        deltaColor: deltas && deltas.dmg > 0 ? '#2ed573' : '#ff6b81',
      },
      {
        label: '攻速',
        value: `${rate.toFixed(1)}/s`,
        valueColor: '#e8f7ff',
        deltaText:
          deltas && Math.abs(deltas.rate) >= 0.05
            ? deltas.rate > 0
              ? `▲+${deltas.rate.toFixed(1)}`
              : `▼${deltas.rate.toFixed(1)}`
            : '',
        deltaColor: deltas && deltas.rate > 0 ? '#2ed573' : '#ff6b81',
      },
      {
        label: '暴击率',
        value: `${critPct}%`,
        valueColor: '#ffeaa7',
        deltaText:
          deltas && deltas.critPct !== 0
            ? deltas.critPct > 0
              ? `▲+${deltas.critPct}%`
              : `▼${deltas.critPct}%`
            : '',
        deltaColor: deltas && deltas.critPct > 0 ? '#2ed573' : '#ff6b81',
      },
      {
        label: '耗蓝',
        value: mp === 0 ? '0 蓝' : def.continuous ? `${mp} 蓝/s` : `${mp} 蓝`,
        valueColor: mp === 0 ? '#7bed9f' : '#74f2ff',
        deltaText:
          deltas && deltas.mp !== 0
            ? deltas.mp < 0
              ? `▼${deltas.mp}`
              : `▲+${deltas.mp}`
            : '',
        // Lower MP is better -> green!
        deltaColor: deltas && deltas.mp < 0 ? '#2ed573' : '#ff6b81',
      },
    ];

    for (let r = 0; r < rows.length; r++) {
      const row = rows[r];
      const ry = boxY + 11 + r * 16;
      ctx.font = `700 10.5px ${FONT_SANS}`;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.58)';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(row.label, cx + 8, ry);

      if (row.deltaText) {
        ctx.font = `800 10.5px ${FONT_SANS}`;
        ctx.fillStyle = row.deltaColor;
        ctx.textAlign = 'right';
        ctx.fillText(row.deltaText, cx + colW - 8, ry);

        const dw = ctx.measureText(row.deltaText).width;
        ctx.font = `800 11px ${FONT_DISPLAY}`;
        ctx.fillStyle = row.valueColor;
        ctx.fillText(row.value, cx + colW - 14 - dw, ry);
      } else {
        ctx.font = `800 11px ${FONT_DISPLAY}`;
        ctx.fillStyle = row.valueColor;
        ctx.textAlign = 'right';
        ctx.fillText(row.value, cx + colW - 8, ry);
      }
    }

    // Mods line
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.font = `700 10.5px ${FONT_SANS}`;
    if (inst.mods.length > 0) {
      const modText = inst.mods
        .map((m) => `${STAR_CORE_MODS[m].icon}${STAR_CORE_MODS[m].name}`)
        .join('  ');
      ctx.fillStyle = '#a8f9ff';
      ctx.fillText(`芯片: ${modText}`, cx, y + 124, colW);
    } else {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.42)';
      ctx.fillText('芯片: 空 (0/2)', cx, y + 124);
    }

    // Jump Synergy
    ctx.font = `700 10.5px ${FONT_SANS}`;
    ctx.fillStyle = '#ffeaa7';
    drawWrappedText(ctx, `跳联: ${def.jumpSynergy}`, cx, y + 142, colW, 14, 'left', 2);
  };

  const deltas: CompareDeltas | null = curr
    ? {
        dmg: gDmg - getWeaponDamage(curr),
        rate: Number((gRate - getWeaponFireRate(curr, run)).toFixed(1)),
        critPct: gCritPct - Math.round(getWeaponCritChance(curr, run) * 100),
        mp: gMp - getEffectiveMpCost(curr),
      }
    : null;

  drawColumn(curr, leftX, '当前手持武器', null);
  drawColumn(
    ground,
    rightX,
    `地面掉落 · ${gDef.melee ? '可劈弹幕' : '自动锁敌'}`,
    deltas
  );

  // Center Divider & Arrow
  const midX = x + cardW / 2;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(midX, y + 14);
  ctx.lineTo(midX, y + 172);
  ctx.stroke();

  drawPill(ctx, midX - 13, y + 70, 26, 26, 'rgba(255, 209, 102, 0.18)', '#ffd166', 1.3);
  ctx.font = `900 14px ${FONT_SANS}`;
  ctx.fillStyle = '#ffd166';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(hasEmptySlot ? '+' : '⇄', midX, y + 83.5);

  // Bottom Prompt Bar
  const promptY = y + cardH - 34;
  drawPill(
    ctx,
    x + 14,
    promptY,
    cardW - 28,
    24,
    'rgba(92, 242, 255, 0.16)',
    '#5cf2ff',
    1.4
  );
  ctx.font = `900 12px ${FONT_SANS}`;
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const promptTxt = hasEmptySlot
    ? `[E / F] 拾取「${gDef.name}」装入空槽 (${gMp === 0 ? '0 蓝' : `${gMp} 蓝`})`
    : `[E / F] 拾取「${gDef.name}」并与当前武器互换（旧武器留在星球表面）`;
  ctx.fillText(promptTxt, midX, promptY + 12.5);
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
  muted: boolean
): void {
  ctx.save();
  const nowSec = performance.now() / 1000;

  renderTopLeftHud(ctx, level, player, run, nowSec);
  renderTopCenterHud(ctx, width, level, run, nowSec);
  renderTopRightHud(ctx, width, muted);
  renderStarClusterMinimap(ctx, width, level, player, run, nowSec);
  const actionTopY = renderBottomActionBar(ctx, width, height, player, run, nowSec);

  if (level.nearbyWeapon && !player.eaten) {
    renderWeaponCompareCard(
      ctx,
      width,
      actionTopY,
      run.weapons[run.activeWeaponIdx],
      level.nearbyWeapon.weapon,
      run,
      run.weapons.length < 2
    );
  }

  ctx.restore();
}
