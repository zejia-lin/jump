import { getBiomePalette } from '../data/biomes';
import { CHARACTERS, getCharacter } from '../data/characters';
import { getRelicById } from '../data/relics';
import {
  getEffectiveMpCost,
  getWeaponCritChance,
  getWeaponDamage,
  getWeaponDef,
  getWeaponFireRate,
  getWeaponSellPrice,
  RARITY_META,
  STAR_CORE_MODS,
} from '../data/weapons';
import { formatStageCode } from '../mapGen';
import { clamp } from '../math';
import {
  formatDuration,
  formatSaveDate,
  getClearHistoryStats,
  getMostRecentSaveSlot,
  SAVE_SLOT_COUNT,
} from '../saveSystem';
import type {
  BiomePalette,
  CharacterDef,
  ClearRecord,
  GameScreen,
  RelicDef,
  RunState,
  SacrificeChoice,
  SaveSlotData,
  ShopItem,
  WeaponInstance,
} from '../types';
import type { ClickRect, UiState } from '../ui';
import {
  CATEGORY_LABEL,
  drawHeart,
  drawPanel,
  drawPill,
  drawShieldIcon,
  drawStarIcon,
  drawWrappedText,
  FONT_DISPLAY,
  FONT_SANS,
  roundRectPath,
} from './hud';

function pushRect(ui: UiState, rect: ClickRect): void {
  ui.clickRects.push(rect);
}

function drawGoldCoinIcon(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number
): void {
  ctx.save();
  ctx.translate(cx, cy);
  const r = size * 0.54;

  const grad = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.1, 0, 0, r);
  grad.addColorStop(0, '#fff4b8');
  grad.addColorStop(0.55, '#ffd166');
  grad.addColorStop(1, '#d98a00');

  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.strokeStyle = '#fff1b8';
  ctx.lineWidth = 1.25;
  ctx.stroke();

  // Inner embossed ring
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.66, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(138, 76, 0, 0.55)';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Center star emblem
  ctx.fillStyle = '#fff9d6';
  ctx.beginPath();
  ctx.moveTo(0, -r * 0.38);
  ctx.lineTo(r * 0.18, 0);
  ctx.lineTo(0, r * 0.38);
  ctx.lineTo(-r * 0.18, 0);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawMenuBackdrop(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  palette: BiomePalette,
  time: number,
  mood: 'normal' | 'victory' | 'true_victory' | 'gameover' | 'choice' = 'normal'
): void {
  ctx.save();
  const grad = ctx.createLinearGradient(0, 0, 0, height);
  if (mood === 'gameover') {
    grad.addColorStop(0, '#210e36');
    grad.addColorStop(0.55, '#47183c');
    grad.addColorStop(1, '#160a22');
  } else if (mood === 'victory') {
    grad.addColorStop(0, '#ff6b6b');
    grad.addColorStop(0.48, '#feca57');
    grad.addColorStop(1, '#3d1d66');
  } else if (mood === 'true_victory') {
    grad.addColorStop(0, '#120521');
    grad.addColorStop(0.45, '#6b1464');
    grad.addColorStop(0.82, '#ff3ea5');
    grad.addColorStop(1, '#1d0a33');
  } else if (mood === 'choice') {
    grad.addColorStop(0, '#4f1722');
    grad.addColorStop(0.5, '#2b123b');
    grad.addColorStop(1, '#11061e');
  } else {
    grad.addColorStop(0, palette.skyTop);
    grad.addColorStop(1, palette.skyBottom);
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // Diagonal flat TNTBF bands
  ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
  for (let i = -2; i < 6; i++) {
    const offset = ((time * 18) % 240) + i * 240;
    ctx.beginPath();
    ctx.moveTo(offset, 0);
    ctx.lineTo(offset + 72, 0);
    ctx.lineTo(offset - 140, height);
    ctx.lineTo(offset - 212, height);
    ctx.closePath();
    ctx.fill();
  }

  // Geometric floating orbit rings
  for (let i = 0; i < 5; i++) {
    const px =
      ((width * (0.14 + i * 0.21) + Math.sin(time * 0.35 + i * 1.9) * 28) %
        (width + 120)) -
      60;
    const py =
      height * (0.18 + ((i * 0.37) % 0.7)) + Math.cos(time * 0.45 + i * 1.3) * 18;
    const r = 30 + (i % 3) * 24;

    ctx.strokeStyle = palette.bgShape;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.055)';
    ctx.beginPath();
    ctx.arc(px, py, r * 0.55, 0, Math.PI * 2);
    ctx.fill();
  }

  // Twinkling 4-point geometric stars
  for (let i = 0; i < 18; i++) {
    const sx = (((i * 197.3) % 1000) / 1000) * width;
    const sy = (((i * 311.7) % 1000) / 1000) * height;
    const pulse = 0.35 + 0.65 * Math.abs(Math.sin(time * 1.8 + i * 0.9));
    const sr = 2.2 + (i % 3) * 1.5;
    ctx.fillStyle = `rgba(255, 255, 255, ${0.18 * pulse})`;
    ctx.beginPath();
    ctx.moveTo(sx, sy - sr * 1.6);
    ctx.lineTo(sx + sr, sy);
    ctx.lineTo(sx, sy + sr * 1.6);
    ctx.lineTo(sx - sr, sy);
    ctx.closePath();
    ctx.fill();
  }

  // Subtle radial vignette for crisp contrast
  const vig = ctx.createRadialGradient(
    width * 0.5,
    height * 0.48,
    Math.min(width, height) * 0.22,
    width * 0.5,
    height * 0.5,
    Math.max(width, height) * 0.8
  );
  vig.addColorStop(0, 'rgba(18, 10, 30, 0)');
  vig.addColorStop(1, 'rgba(12, 6, 22, 0.46)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, width, height);
  ctx.restore();
}

interface ViewportMode {
  portrait: boolean;
  mobile: boolean;
  tiny: boolean;
  showKeyHints: boolean;
}

function getViewportMode(width: number, height: number, ui: UiState): ViewportMode {
  const portrait = height > width * 1.05;
  const mobile = height < 520 || width < 860;
  const tiny = height < 365 || width < 660;
  const showKeyHints = !ui.isTouchUi && !mobile;
  return { portrait, mobile, tiny, showKeyHints };
}

function drawGlobalMutePill(
  ctx: CanvasRenderingContext2D,
  width: number,
  ui: UiState,
  compact = false
): { x: number; y: number; w: number; h: number } {
  const w = compact ? 74 : 82;
  const h = compact ? 28 : 28;
  const x = width - w - (compact ? 8 : 16);
  const y = compact ? 6 : 14;
  const hovered = ui.hoveredId === 'global:mute';

  pushRect(ui, { id: 'global:mute', x, y, w, h });
  drawPill(
    ctx,
    x,
    y,
    w,
    h,
    ui.muted
      ? 'rgba(255, 71, 87, 0.28)'
      : hovered
        ? 'rgba(255, 255, 255, 0.2)'
        : 'rgba(16, 10, 30, 0.82)',
    ui.muted ? '#ff6b81' : hovered ? '#ffffff' : 'rgba(255, 255, 255, 0.28)',
    1.5
  );
  ctx.font = `800 ${compact ? 11 : 11.5}px ${FONT_SANS}`;
  ctx.fillStyle = ui.muted ? '#ffb8c2' : '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(ui.muted ? '🔇 静音' : '🔊 音效', x + w / 2, y + h / 2 + 0.5, w - 10);
  return { x, y, w, h };
}

function drawTopBackPill(
  ctx: CanvasRenderingContext2D,
  ui: UiState,
  id: string,
  compact: boolean,
  label = '← 返回'
): { x: number; y: number; w: number; h: number } {
  const w = compact ? 70 : 78;
  const h = compact ? 28 : 30;
  const x = compact ? 8 : 18;
  const y = compact ? 6 : 14;
  const hovered = ui.hoveredId === id;

  pushRect(ui, { id, x, y, w, h });
  drawPill(
    ctx,
    x,
    y,
    w,
    h,
    hovered ? 'rgba(255, 255, 255, 0.2)' : 'rgba(16, 10, 30, 0.84)',
    hovered ? '#ffffff' : 'rgba(255, 255, 255, 0.32)',
    1.5
  );
  ctx.font = `800 ${compact ? 11.5 : 12}px ${FONT_SANS}`;
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + w / 2, y + h / 2 + 0.5, w - 10);
  return { x, y, w, h };
}

function drawFooterHint(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  text: string
): void {
  ctx.save();
  const fontSize = width < 1020 ? 11.5 : 12.5;
  ctx.font = `700 ${fontSize}px ${FONT_SANS}`;
  const tw = ctx.measureText(text).width;
  const pillW = Math.min(width - 32, tw + 40);
  const pillH = 28;
  const px = (width - pillW) / 2;
  const py = height - pillH - 10;

  drawPill(
    ctx,
    px,
    py,
    pillW,
    pillH,
    'rgba(14, 8, 26, 0.84)',
    'rgba(255, 255, 255, 0.22)',
    1.4
  );
  ctx.fillStyle = '#f5effa';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, width / 2, py + pillH / 2 + 0.5, pillW - 20);
  ctx.restore();
}

function drawSaveToast(
  ctx: CanvasRenderingContext2D,
  width: number,
  ui: UiState
): void {
  if (ui.saveToastTimer <= 0 || !ui.saveToastText) return;
  ctx.save();
  const alpha = clamp(ui.saveToastTimer / 0.45, 0, 1);
  ctx.globalAlpha = alpha;
  const compact = width < 820;
  ctx.font = `900 ${compact ? 12 : 13.5}px ${FONT_SANS}`;
  const tw = ctx.measureText(ui.saveToastText).width;
  const pillW = Math.min(width - 36, Math.max(156, tw + 40));
  const pillH = compact ? 30 : 36;
  const px = Math.floor((width - pillW) / 2);
  const py = compact ? 10 : 16;

  ctx.shadowColor = 'rgba(46, 213, 115, 0.48)';
  ctx.shadowBlur = 18;
  drawPill(
    ctx,
    px,
    py,
    pillW,
    pillH,
    'rgba(10, 34, 34, 0.94)',
    '#38ef7d',
    2
  );
  ctx.shadowBlur = 0;

  ctx.fillStyle = '#d8ffec';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(ui.saveToastText, width / 2, py + pillH / 2 + 0.5, pillW - 20);
  ctx.restore();
}

// ============================================================================
// Custom Geometric Portraits for All 7 Heroes (TNTBF Bold Silhouette Style)
// ============================================================================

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
  const bob = Math.sin(time * 3.4 + (highlighted ? 0 : 1.1)) * 2.2 * scale;
  ctx.translate(0, bob);

  // Orbiting dashed aura ring
  ctx.save();
  ctx.rotate(time * (highlighted ? 1.25 : 0.45));
  ctx.strokeStyle = charDef.accentColor;
  ctx.globalAlpha = highlighted ? 0.88 : 0.42;
  ctx.lineWidth = 2 * scale;
  ctx.setLineDash([6 * scale, 5 * scale]);
  ctx.beginPath();
  ctx.arc(0, 0, 28 * scale, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Character-specific background geometry
  if (charDef.id === 'chrono') {
    ctx.save();
    ctx.strokeStyle = charDef.accentColor;
    ctx.lineWidth = 2 * scale;
    ctx.beginPath();
    ctx.arc(0, -3 * scale, 21 * scale, 0, Math.PI * 2);
    ctx.stroke();
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 17 * scale, -3 * scale + Math.sin(a) * 17 * scale);
      ctx.lineTo(Math.cos(a) * 21 * scale, -3 * scale + Math.sin(a) * 21 * scale);
      ctx.stroke();
    }
    ctx.restore();
  } else if (charDef.id === 'volt') {
    ctx.save();
    ctx.strokeStyle = charDef.accentColor;
    ctx.fillStyle = 'rgba(162, 155, 254, 0.16)';
    ctx.lineWidth = 2 * scale;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3 - Math.PI / 6;
      const px = Math.cos(a) * 24 * scale;
      const py = Math.sin(a) * 24 * scale;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  } else if (charDef.id === 'flare') {
    // Cosmic star halo behind mage
    ctx.save();
    ctx.rotate(-time * 0.9);
    drawStarIcon(ctx, 0, -4 * scale, 24 * scale, 12 * scale, 6, 'rgba(199, 125, 255, 0.25)');
    ctx.restore();
  }

  // Flowing scarf tail
  const wave = Math.sin(time * 6.5) * 3.5 * scale;
  ctx.fillStyle = charDef.accentColor;
  ctx.beginPath();
  ctx.moveTo(-8 * scale, 5 * scale);
  ctx.quadraticCurveTo(-21 * scale, 2 * scale + wave, -28 * scale, 10 * scale - wave * 0.6);
  ctx.lineTo(-24 * scale, 15 * scale - wave * 0.5);
  ctx.quadraticCurveTo(-17 * scale, 10 * scale + wave * 0.5, -6 * scale, 11 * scale);
  ctx.closePath();
  ctx.fill();

  // Iconic bold dark silhouette body
  ctx.fillStyle = '#140d21';
  ctx.strokeStyle = charDef.accentColor;
  ctx.lineWidth = 2.1 * scale;

  if (charDef.id === 'pulse') {
    roundRectPath(ctx, -13 * scale, -14 * scale, 26 * scale, 28 * scale, 11 * scale);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = charDef.accentColor;
    roundRectPath(ctx, -11 * scale, -11 * scale, 22 * scale, 4 * scale, 2 * scale);
    ctx.fill();
  } else if (charDef.id === 'blade') {
    ctx.beginPath();
    ctx.moveTo(-12 * scale, -10 * scale);
    ctx.lineTo(-17 * scale, -21 * scale);
    ctx.lineTo(-4 * scale, -13 * scale);
    ctx.lineTo(5 * scale, -13 * scale);
    ctx.lineTo(15 * scale, -20 * scale);
    ctx.lineTo(12 * scale, -8 * scale);
    ctx.lineTo(13 * scale, 13 * scale);
    ctx.lineTo(-13 * scale, 13 * scale);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.save();
    ctx.translate(20 * scale, -4 * scale);
    ctx.rotate(time * 5);
    ctx.strokeStyle = charDef.accentColor;
    ctx.lineWidth = 2.6 * scale;
    ctx.beginPath();
    ctx.arc(0, 0, 6.5 * scale, -0.7, Math.PI * 0.85);
    ctx.stroke();
    ctx.restore();
  } else if (charDef.id === 'chrono') {
    ctx.beginPath();
    ctx.moveTo(0, -23 * scale);
    ctx.quadraticCurveTo(16 * scale, -11 * scale, 14 * scale, 14 * scale);
    ctx.lineTo(-14 * scale, 14 * scale);
    ctx.quadraticCurveTo(-16 * scale, -11 * scale, 0, -23 * scale);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = charDef.accentColor;
    roundRectPath(ctx, -12 * scale, 5 * scale, 24 * scale, 4.5 * scale, 2 * scale);
    ctx.fill();
  } else if (charDef.id === 'volt') {
    roundRectPath(ctx, -15 * scale, -13 * scale, 30 * scale, 26 * scale, 7 * scale);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = charDef.accentColor;
    ctx.beginPath();
    ctx.moveTo(-15 * scale, -8 * scale);
    ctx.lineTo(-21 * scale, -15 * scale);
    ctx.lineTo(-10 * scale, -13 * scale);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(15 * scale, -8 * scale);
    ctx.lineTo(21 * scale, -15 * scale);
    ctx.lineTo(10 * scale, -13 * scale);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#74f2ff';
    ctx.beginPath();
    ctx.arc(0, 6 * scale, 3.8 * scale, 0, Math.PI * 2);
    ctx.fill();
  } else if (charDef.id === 'singularity') {
    // Gravity Engineer: domed helmet + visor goggles + orbiting gravity orb
    roundRectPath(ctx, -14 * scale, -14 * scale, 28 * scale, 27 * scale, 10 * scale);
    ctx.fill();
    ctx.stroke();
    // Top antenna + amber beacon ball
    ctx.strokeStyle = charDef.accentColor;
    ctx.lineWidth = 2 * scale;
    ctx.beginPath();
    ctx.moveTo(0, -14 * scale);
    ctx.lineTo(0, -22 * scale);
    ctx.stroke();
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.arc(0, -23 * scale, 3.2 * scale, 0, Math.PI * 2);
    ctx.fill();
    // Orbiting mini defense orb
    const oa = time * 3.2;
    ctx.fillStyle = charDef.accentColor;
    ctx.beginPath();
    ctx.arc(Math.cos(oa) * 21 * scale, Math.sin(oa) * 14 * scale, 4 * scale, 0, Math.PI * 2);
    ctx.fill();
  } else if (charDef.id === 'stareye') {
    // Star-orbit Sharpshooter: sleek swept visor silhouette + twin hovering wingman drones
    ctx.beginPath();
    ctx.moveTo(0, -18 * scale);
    ctx.lineTo(14 * scale, -9 * scale);
    ctx.lineTo(12 * scale, 14 * scale);
    ctx.lineTo(-12 * scale, 14 * scale);
    ctx.lineTo(-14 * scale, -9 * scale);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Glowing cyan targeting visor strip
    ctx.fillStyle = 'rgba(0, 245, 212, 0.25)';
    roundRectPath(ctx, -11 * scale, -8 * scale, 22 * scale, 9 * scale, 4 * scale);
    ctx.fill();
    // Twin hovering wingman triangles
    const wBob = Math.sin(time * 5.2) * 2.5 * scale;
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(side * 22 * scale, -6 * scale + wBob * side);
      ctx.fillStyle = charDef.accentColor;
      ctx.beginPath();
      ctx.moveTo(0, -5 * scale);
      ctx.lineTo(side * 5 * scale, 4 * scale);
      ctx.lineTo(-side * 3 * scale, 2 * scale);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  } else {
    // Flare: Cosmic Star Mage with pointed witch/starlight hat & floating stardust
    ctx.beginPath();
    ctx.moveTo(2 * scale, -25 * scale);
    ctx.lineTo(17 * scale, -8 * scale);
    ctx.lineTo(12 * scale, -7 * scale);
    ctx.lineTo(13 * scale, 14 * scale);
    ctx.lineTo(-13 * scale, 14 * scale);
    ctx.lineTo(-12 * scale, -7 * scale);
    ctx.lineTo(-18 * scale, -8 * scale);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Floating stardust orbs
    for (let i = 0; i < 2; i++) {
      const a = time * 2.8 + i * Math.PI;
      drawStarIcon(
        ctx,
        Math.cos(a) * 21 * scale,
        -2 * scale + Math.sin(a) * 12 * scale,
        4.5 * scale,
        2 * scale,
        4,
        '#ffeaa7'
      );
    }
  }

  // Expressive TNTBF Eyes
  const eyeY = charDef.id === 'chrono' ? -3 * scale : -3.5 * scale;
  const eyeGap = charDef.id === 'volt' ? 6.2 * scale : 5 * scale;
  ctx.fillStyle = charDef.eyeColor;

  if (charDef.id === 'blade') {
    ctx.beginPath();
    ctx.moveTo(-eyeGap - 4 * scale, eyeY - 2.5 * scale);
    ctx.lineTo(-eyeGap + 3.2 * scale, eyeY + 0.5 * scale);
    ctx.lineTo(-eyeGap - 2.2 * scale, eyeY + 2.8 * scale);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(eyeGap + 4 * scale, eyeY - 2.5 * scale);
    ctx.lineTo(eyeGap - 3.2 * scale, eyeY + 0.5 * scale);
    ctx.lineTo(eyeGap + 2.2 * scale, eyeY + 2.8 * scale);
    ctx.closePath();
    ctx.fill();
  } else if (charDef.id === 'singularity') {
    // Bold round engineer goggles
    ctx.strokeStyle = charDef.accentColor;
    ctx.lineWidth = 1.8 * scale;
    ctx.beginPath();
    ctx.arc(-eyeGap, eyeY, 4.4 * scale, 0, Math.PI * 2);
    ctx.arc(eyeGap, eyeY, 4.4 * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#140d21';
    ctx.beginPath();
    ctx.arc(-eyeGap + 0.8 * scale, eyeY, 1.6 * scale, 0, Math.PI * 2);
    ctx.arc(eyeGap + 0.8 * scale, eyeY, 1.6 * scale, 0, Math.PI * 2);
    ctx.fill();
  } else if (charDef.id === 'stareye') {
    // Star-glint eyes
    drawStarIcon(ctx, -eyeGap, eyeY, 4.4 * scale, 1.8 * scale, 4, '#ffffff');
    drawStarIcon(ctx, eyeGap, eyeY, 4.4 * scale, 1.8 * scale, 4, '#ffffff');
  } else {
    const rx = 3.3 * scale;
    const ry = 4.3 * scale;
    ctx.beginPath();
    ctx.ellipse(-eyeGap, eyeY, rx, ry, 0, 0, Math.PI * 2);
    ctx.ellipse(eyeGap, eyeY, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#140d21';
    ctx.beginPath();
    ctx.arc(-eyeGap + 0.9 * scale, eyeY, 1.4 * scale, 0, Math.PI * 2);
    ctx.arc(eyeGap + 0.9 * scale, eyeY, 1.4 * scale, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

// ============================================================================
// Screen 1: TITLE
// ============================================================================

function drawMiniTitleDiorama(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  palette: BiomePalette,
  time: number
): void {
  ctx.save();
  ctx.translate(cx, cy);

  // Outer dashed gravity ring
  ctx.save();
  ctx.rotate(time * 0.22);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
  ctx.lineWidth = 2;
  ctx.setLineDash([8, 8]);
  ctx.beginPath();
  ctx.arc(0, 0, radius * 1.62, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Orbiting mini satellite moon (v2.0 signature!)
  const moonA = time * 0.85;
  const mx = Math.cos(moonA) * radius * 1.56;
  const my = Math.sin(moonA) * radius * 1.56;
  ctx.fillStyle = '#1a1030';
  ctx.strokeStyle = '#5cf2ff';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(mx, my, radius * 0.24, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Floating stars & gold coins around orbit
  for (let i = 0; i < 3; i++) {
    const a = -time * 0.65 + i * ((Math.PI * 2) / 3);
    const ox = Math.cos(a) * radius * 1.32;
    const oy = Math.sin(a) * radius * 1.32;
    if (i === 0) drawStarIcon(ctx, ox, oy, 7, 3.2, 5, '#ffd166');
    else drawGoldCoinIcon(ctx, ox, oy, 11);
  }

  // Main Planet silhouette
  ctx.shadowColor = 'rgba(14, 6, 28, 0.45)';
  ctx.shadowBlur = 22;
  ctx.fillStyle = palette.planetFill;
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;

  ctx.strokeStyle = palette.planetRim;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(0, 0, radius - 2.5, 0, Math.PI * 2);
  ctx.stroke();

  // Subtle craters
  ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
  ctx.beginPath();
  ctx.arc(-radius * 0.34, radius * 0.22, radius * 0.18, 0, Math.PI * 2);
  ctx.arc(radius * 0.25, radius * 0.32, radius * 0.12, 0, Math.PI * 2);
  ctx.fill();

  // Chomping Monster on top-right
  const mAngle = -Math.PI * 0.25;
  ctx.save();
  ctx.translate(Math.cos(mAngle) * (radius + 6), Math.sin(mAngle) * (radius + 6));
  ctx.rotate(mAngle + Math.PI / 2);

  const chomp = 0.24 + 0.76 * (0.5 + 0.5 * Math.sin(time * 5.2));
  const mr = radius * 0.45;
  ctx.fillStyle = palette.monsterBody;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(0, -mr * 0.42, mr, Math.PI * 0.12, Math.PI * 0.88, true);
  ctx.lineTo(mr * 0.85, mr * 0.1);
  ctx.lineTo(-mr * 0.85, mr * 0.1);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Open hungry belly mouth
  const mouthH = mr * (0.35 + chomp * 0.42);
  ctx.fillStyle = palette.monsterBelly;
  roundRectPath(ctx, -mr * 0.62, -mr * 0.52, mr * 1.24, mouthH, mr * 0.24);
  ctx.fill();

  // Sharp white geometric teeth
  ctx.fillStyle = '#ffffff';
  for (let t = -2; t <= 2; t++) {
    const tx = t * mr * 0.22;
    ctx.beginPath();
    ctx.moveTo(tx - 4, -mr * 0.52);
    ctx.lineTo(tx, -mr * 0.52 + 7);
    ctx.lineTo(tx + 4, -mr * 0.52);
    ctx.closePath();
    ctx.fill();
  }

  // Expressive monster eyes
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(-mr * 0.32, -mr * 0.88, mr * 0.18, 0, Math.PI * 2);
  ctx.arc(mr * 0.32, -mr * 0.88, mr * 0.18, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#140d21';
  ctx.beginPath();
  ctx.arc(-mr * 0.28, -mr * 0.86, mr * 0.08, 0, Math.PI * 2);
  ctx.arc(mr * 0.36, -mr * 0.86, mr * 0.08, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Hopping tiny hero silhouette on left side of planet
  const hAngle = -Math.PI * 0.78 + Math.sin(time * 2.1) * 0.16;
  const hopAlt = Math.abs(Math.sin(time * 4.2)) * 20;
  ctx.save();
  ctx.translate(
    Math.cos(hAngle) * (radius + 14 + hopAlt),
    Math.sin(hAngle) * (radius + 14 + hopAlt)
  );
  ctx.rotate(hAngle + Math.PI / 2);
  ctx.fillStyle = '#140d21';
  ctx.strokeStyle = '#5cf2ff';
  ctx.lineWidth = 2.2;
  roundRectPath(ctx, -10, -11, 20, 22, 8);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(-3.5, -2.5, 2.5, 0, Math.PI * 2);
  ctx.arc(3.5, -2.5, 2.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.restore();
}

function renderTitleScreen(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  ui: UiState,
  time: number
): void {
  const palette = getBiomePalette(0);
  const { portrait, mobile, tiny, showKeyHints } = getViewportMode(width, height, ui);
  drawMenuBackdrop(ctx, width, height, palette, time, 'normal');
  const muteRect = drawGlobalMutePill(ctx, width, ui, mobile);

  const cx = width / 2;
  const recentSave = getMostRecentSaveSlot(ui.saveSlots);
  const saveCount = ui.saveSlots.filter((s): s is SaveSlotData => s !== null).length;
  const historyCount = ui.clearHistory.length;
  const pulse = 0.5 + 0.5 * Math.sin(time * 4.5);

  // Helper for secondary pill button
  const drawSecBtn = (
    bx: number,
    by: number,
    bw: number,
    bh: number,
    btn: { id: string; label: string; accent: string; badge?: string; highlightNew?: boolean },
    fontSize: number
  ) => {
    const hov = ui.hoveredId === btn.id;
    pushRect(ui, { id: btn.id, x: bx, y: by, w: bw, h: bh });

    ctx.save();
    if (btn.highlightNew && !hov) {
      ctx.shadowColor = `rgba(255, 209, 102, ${0.28 + pulse * 0.28})`;
      ctx.shadowBlur = 12;
    }
    drawPanel(
      ctx,
      bx,
      by,
      bw,
      bh,
      bh / 2,
      hov
        ? btn.accent
        : btn.highlightNew
          ? 'rgba(42, 27, 20, 0.9)'
          : 'rgba(20, 12, 36, 0.86)',
      hov ? '#ffffff' : btn.highlightNew ? '#ffd166' : 'rgba(255, 255, 255, 0.28)',
      hov ? 2.4 : btn.highlightNew ? 1.8 + pulse * 0.5 : 1.5,
      false
    );
    ctx.restore();

    ctx.font = `800 ${fontSize}px ${FONT_SANS}`;
    const labelW = ctx.measureText(btn.label).width;

    if (btn.badge) {
      ctx.font = `900 ${Math.max(9.5, fontSize - 2.5)}px ${FONT_DISPLAY}`;
      const badgeTextW = ctx.measureText(btn.badge).width;
      const bPillW = Math.max(24, badgeTextW + 10);
      const bPillH = Math.min(bh - 10, 18);
      const gap = 5;
      const groupW = Math.min(bw - 12, labelW + gap + bPillW);
      const groupX = bx + (bw - groupW) / 2;

      ctx.font = `800 ${fontSize}px ${FONT_SANS}`;
      ctx.fillStyle = hov ? '#140c24' : '#ffffff';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(btn.label, groupX, by + bh / 2 + 0.5, Math.max(36, groupW - bPillW - gap));

      const pillX = groupX + Math.min(labelW, groupW - bPillW - gap) + gap;
      const pillY = by + (bh - bPillH) / 2;
      drawPill(
        ctx,
        pillX,
        pillY,
        bPillW,
        bPillH,
        hov ? 'rgba(20, 12, 36, 0.24)' : `${btn.accent}28`,
        hov ? '#140c24' : btn.accent,
        1.1
      );
      ctx.font = `900 ${Math.max(9.5, fontSize - 2.5)}px ${FONT_DISPLAY}`;
      ctx.fillStyle = hov ? '#140c24' : btn.accent;
      ctx.textAlign = 'center';
      ctx.fillText(btn.badge, pillX + bPillW / 2, pillY + bPillH / 2 + 0.5, bPillW - 4);
    } else if (btn.highlightNew) {
      const starR = mobile ? 4.8 : 6;
      const gap = 5;
      const groupW = Math.min(bw - 14, starR * 2 + gap + labelW);
      const groupX = bx + (bw - groupW) / 2;

      drawStarIcon(
        ctx,
        groupX + starR,
        by + bh / 2,
        starR,
        starR * 0.48,
        5,
        hov ? '#140c24' : '#ffd166'
      );

      ctx.font = `800 ${fontSize}px ${FONT_SANS}`;
      ctx.fillStyle = hov ? '#140c24' : '#fff4cf';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(btn.label, groupX + starR * 2 + gap, by + bh / 2 + 0.5, groupW - starR * 2 - gap);

      if (!hov) {
        ctx.save();
        ctx.fillStyle = '#ffd166';
        ctx.strokeStyle = '#140c24';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(bx + bw - 8, by + 5, 3.6 + pulse * 0.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    } else {
      ctx.font = `800 ${fontSize}px ${FONT_SANS}`;
      ctx.fillStyle = hov ? '#140c24' : '#eef2ff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(btn.label, bx + bw / 2, by + bh / 2 + 0.5, bw - 14);
    }
  };

  const secondaryBtns = [
    {
      id: 'title:saves',
      label: '存档槽',
      accent: '#5cf2ff',
      badge: saveCount > 0 ? `${saveCount}/${SAVE_SLOT_COUNT}` : undefined,
    },
    {
      id: 'title:tutorial',
      label: '新手引导',
      accent: !ui.tutorialCompleted ? '#ffd166' : '#a29bfe',
      highlightNew: !ui.tutorialCompleted,
    },
    {
      id: 'title:history',
      label: '通关记录',
      accent: '#ffd166',
      badge: historyCount > 0 ? `${historyCount}` : undefined,
    },
  ];

  // =========================================================================
  // MOBILE LANDSCAPE: Sleek 2-Column Layout (Diorama + Title Left | Actions Right)
  // =========================================================================
  if (mobile && !portrait) {
    const padX = tiny ? 12 : 18;
    const topY = muteRect.y + muteRect.h + 6;
    const botPad = tiny ? 10 : 14;
    const colGap = tiny ? 14 : 22;
    const availW = width - padX * 2;
    const leftW = Math.floor((availW - colGap) * 0.5);
    const rightW = availW - colGap - leftW;
    const leftCx = padX + leftW * 0.5;
    const rightX = padX + leftW + colGap;

    // Left Column: Bold Title + Tagline + Animated Planet Diorama + Best Record
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const titleSize = clamp(leftW * 0.088, 18, 28);
    const titleY = tiny ? 22 : 30;
    ctx.font = `900 ${titleSize}px ${FONT_DISPLAY}`;
    ctx.fillStyle = 'rgba(20, 12, 36, 0.72)';
    ctx.fillText('THEY NEED TO BE FED', leftCx + 2.5, titleY + 2.5, leftW - 4);
    ctx.fillStyle = '#ffffff';
    ctx.fillText('THEY NEED TO BE FED', leftCx, titleY, leftW - 4);

    const tagline = '跃入引力海，喂饱星际巨兽';
    ctx.font = `800 ${tiny ? 10.5 : 12}px ${FONT_SANS}`;
    const tagH = tiny ? 20 : 24;
    const tagY = titleY + (tiny ? 17 : 22);
    const tagW = Math.min(leftW - 8, Math.max(166, ctx.measureText(tagline).width + 26));
    drawPill(ctx, leftCx - tagW / 2, tagY, tagW, tagH, 'rgba(20, 12, 36, 0.88)', '#5cf2ff', 1.5);
    ctx.fillStyle = '#5cf2ff';
    ctx.fillText(tagline, leftCx, tagY + tagH / 2 + 0.5, tagW - 12);
    ctx.restore();

    const bestH = ui.bestSector > 0 ? (tiny ? 22 : 24) : 0;
    const bestY = height - botPad - bestH;
    const dioTop = tagY + tagH + 6;
    const dioBot = (bestH > 0 ? bestY - 6 : height - botPad) - 4;
    const dioAvailH = Math.max(60, dioBot - dioTop);
    const dioR = clamp(Math.min(dioAvailH / 3.4, leftW / 3.9), 24, 54);
    drawMiniTitleDiorama(ctx, leftCx, dioTop + dioAvailH * 0.5, dioR, palette, time);

    if (ui.bestSector > 0) {
      const recText = `最佳：第 ${ui.bestSector} 星域 · ${ui.bestStages} 关`;
      ctx.font = `800 ${tiny ? 10.5 : 11.5}px ${FONT_SANS}`;
      const rw = Math.min(leftW - 8, ctx.measureText(recText).width + 24);
      drawPill(ctx, leftCx - rw / 2, bestY, rw, bestH, 'rgba(20, 12, 36, 0.86)', '#ffd166', 1.4);
      ctx.fillStyle = '#ffeaa7';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(recText, leftCx, bestY + bestH / 2 + 0.5, rw - 12);
    }

    // Right Column: Clean vertical stack of action buttons centered below mute pill
    const rightAvailH = height - topY - botPad;
    const gapY = tiny ? 7 : 10;
    const priH = recentSave ? (tiny ? 46 : 52) : tiny ? 50 : 58;
    const subPriH = recentSave ? (tiny ? 36 : 42) : 0;
    const secH = tiny ? 34 : 40;
    const totalRightH =
      priH +
      (recentSave ? gapY + subPriH : 0) +
      gapY +
      secH +
      gapY +
      secH;
    let curY = topY + Math.max(0, Math.floor((rightAvailH - totalRightH) * 0.5));

    if (recentSave) {
      const recentChar = getCharacter(recentSave.run.characterId);
      const contSub = `${recentChar.name} · 第 ${formatStageCode(recentSave.run.sectorIndex, recentSave.run.stageIndex)} 关`;
      const contHov = ui.hoveredId === 'title:continue';
      pushRect(ui, { id: 'title:continue', x: rightX, y: curY, w: rightW, h: priH });
      drawPanel(
        ctx,
        rightX,
        curY,
        rightW,
        priH,
        priH / 2,
        contHov ? '#2ed573' : '#140c24',
        contHov ? '#ffffff' : '#5cf2ff',
        contHov ? 2.8 : 2.2 + pulse * 0.6,
        true
      );
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `900 ${tiny ? 15 : 17}px ${FONT_SANS}`;
      ctx.fillStyle = contHov ? '#140c24' : '#ffffff';
      ctx.fillText('继续星旅', rightX + rightW / 2, curY + priH * 0.36, rightW - 22);
      ctx.font = `700 ${tiny ? 10 : 11}px ${FONT_SANS}`;
      ctx.fillStyle = contHov ? 'rgba(20, 12, 36, 0.85)' : '#9ceeff';
      ctx.fillText(contSub, rightX + rightW / 2, curY + priH * 0.74, rightW - 22);
      curY += priH + gapY;

      const newHov = ui.hoveredId === 'title:start';
      pushRect(ui, { id: 'title:start', x: rightX, y: curY, w: rightW, h: subPriH });
      drawPanel(
        ctx,
        rightX,
        curY,
        rightW,
        subPriH,
        subPriH / 2,
        newHov ? '#ffd166' : 'rgba(20, 12, 36, 0.9)',
        newHov ? '#ffffff' : '#ffd166',
        newHov ? 2.6 : 1.9,
        true
      );
      ctx.font = `900 ${tiny ? 14 : 15.5}px ${FONT_SANS}`;
      ctx.fillStyle = newHov ? '#140c24' : '#ffeaa7';
      ctx.fillText('新的冒险', rightX + rightW / 2, curY + subPriH / 2 + 0.5, rightW - 20);
      curY += subPriH + gapY;
    } else {
      const startHov = ui.hoveredId === 'title:start';
      pushRect(ui, { id: 'title:start', x: rightX, y: curY, w: rightW, h: priH });
      drawPanel(
        ctx,
        rightX,
        curY,
        rightW,
        priH,
        priH / 2,
        startHov ? '#2ed573' : '#140c24',
        startHov ? '#ffffff' : '#5cf2ff',
        startHov ? 2.8 : 2.3 + pulse * 0.7,
        true
      );
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `900 ${tiny ? 16.5 : 18.5}px ${FONT_SANS}`;
      ctx.fillStyle = startHov ? '#140c24' : '#ffffff';
      ctx.fillText('开始冒险', rightX + rightW / 2, curY + priH / 2 + 0.5, rightW - 20);
      curY += priH + gapY;
    }

    // Two-column compact row: 存档槽 + 新手引导
    const pairGap = 8;
    const halfW = Math.floor((rightW - pairGap) / 2);
    drawSecBtn(rightX, curY, halfW, secH, secondaryBtns[0], tiny ? 11.5 : 12.5);
    drawSecBtn(rightX + halfW + pairGap, curY, rightW - halfW - pairGap, secH, secondaryBtns[1], tiny ? 11.5 : 12.5);
    curY += secH + gapY;

    // Full-width bottom pill: 通关记录
    drawSecBtn(rightX, curY, rightW, secH, secondaryBtns[2], tiny ? 11.5 : 12.5);
    return;
  }

  // =========================================================================
  // MOBILE PORTRAIT: Clean Vertical Stack
  // =========================================================================
  if (portrait) {
    const padX = 18;
    const innerW = width - padX * 2;
    const titleSize = clamp(width * 0.072, 22, 32);
    const titleY = muteRect.y + muteRect.h + 24;

    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `900 ${titleSize}px ${FONT_DISPLAY}`;
    ctx.fillStyle = 'rgba(20, 12, 36, 0.72)';
    ctx.fillText('THEY NEED TO BE FED', cx + 2.5, titleY + 2.5, innerW);
    ctx.fillStyle = '#ffffff';
    ctx.fillText('THEY NEED TO BE FED', cx, titleY, innerW);

    const tagline = '跃入引力海，喂饱星际巨兽';
    ctx.font = `800 12.5px ${FONT_SANS}`;
    const tagH = 26;
    const tagY = titleY + 24;
    const tagW = Math.min(innerW, Math.max(200, ctx.measureText(tagline).width + 32));
    drawPill(ctx, cx - tagW / 2, tagY, tagW, tagH, 'rgba(20, 12, 36, 0.88)', '#5cf2ff', 1.6);
    ctx.fillStyle = '#5cf2ff';
    ctx.fillText(tagline, cx, tagY + tagH / 2 + 0.5, tagW - 14);
    ctx.restore();

    const gapY = 12;
    const priH = recentSave ? 54 : 56;
    const subPriH = recentSave ? 44 : 0;
    const secH = 42;
    const buttonsTotalH =
      priH + (recentSave ? gapY + subPriH : 0) + gapY + secH + gapY + secH;
    const buttonsTop = height - 24 - buttonsTotalH;

    const bestH = ui.bestSector > 0 ? 26 : 0;
    const bestY = buttonsTop - (bestH > 0 ? bestH + 14 : 0);
    const dioTop = tagY + tagH + 14;
    const dioBot = (bestH > 0 ? bestY - 12 : buttonsTop - 14);
    const dioAvailH = Math.max(100, dioBot - dioTop);
    const dioR = clamp(Math.min(dioAvailH / 3.5, innerW / 3.8), 36, 72);
    drawMiniTitleDiorama(ctx, cx, dioTop + dioAvailH * 0.5, dioR, palette, time);

    if (ui.bestSector > 0) {
      const recText = `最佳旅程：第 ${ui.bestSector} 星域 · 通关 ${ui.bestStages} 关`;
      ctx.font = `800 12px ${FONT_SANS}`;
      const rw = Math.min(innerW, ctx.measureText(recText).width + 28);
      drawPill(ctx, cx - rw / 2, bestY, rw, bestH, 'rgba(20, 12, 36, 0.86)', '#ffd166', 1.5);
      ctx.fillStyle = '#ffeaa7';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(recText, cx, bestY + bestH / 2 + 0.5, rw - 16);
    }

    let curY = buttonsTop;
    if (recentSave) {
      const recentChar = getCharacter(recentSave.run.characterId);
      const contSub = `${recentChar.name} · 第 ${formatStageCode(recentSave.run.sectorIndex, recentSave.run.stageIndex)} 关`;
      const contHov = ui.hoveredId === 'title:continue';
      pushRect(ui, { id: 'title:continue', x: padX, y: curY, w: innerW, h: priH });
      drawPanel(
        ctx,
        padX,
        curY,
        innerW,
        priH,
        priH / 2,
        contHov ? '#2ed573' : '#140c24',
        contHov ? '#ffffff' : '#5cf2ff',
        contHov ? 2.8 : 2.3 + pulse * 0.6,
        true
      );
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `900 18px ${FONT_SANS}`;
      ctx.fillStyle = contHov ? '#140c24' : '#ffffff';
      ctx.fillText('继续星旅', cx, curY + priH * 0.37, innerW - 24);
      ctx.font = `700 11.5px ${FONT_SANS}`;
      ctx.fillStyle = contHov ? 'rgba(20, 12, 36, 0.85)' : '#9ceeff';
      ctx.fillText(contSub, cx, curY + priH * 0.74, innerW - 24);
      curY += priH + gapY;

      const newHov = ui.hoveredId === 'title:start';
      pushRect(ui, { id: 'title:start', x: padX, y: curY, w: innerW, h: subPriH });
      drawPanel(
        ctx,
        padX,
        curY,
        innerW,
        subPriH,
        subPriH / 2,
        newHov ? '#ffd166' : 'rgba(20, 12, 36, 0.9)',
        newHov ? '#ffffff' : '#ffd166',
        newHov ? 2.6 : 2,
        true
      );
      ctx.font = `900 16px ${FONT_SANS}`;
      ctx.fillStyle = newHov ? '#140c24' : '#ffeaa7';
      ctx.fillText('新的冒险', cx, curY + subPriH / 2 + 0.5, innerW - 20);
      curY += subPriH + gapY;
    } else {
      const startHov = ui.hoveredId === 'title:start';
      pushRect(ui, { id: 'title:start', x: padX, y: curY, w: innerW, h: priH });
      drawPanel(
        ctx,
        padX,
        curY,
        innerW,
        priH,
        priH / 2,
        startHov ? '#2ed573' : '#140c24',
        startHov ? '#ffffff' : '#5cf2ff',
        startHov ? 2.8 : 2.3 + pulse * 0.7,
        true
      );
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `900 18px ${FONT_SANS}`;
      ctx.fillStyle = startHov ? '#140c24' : '#ffffff';
      ctx.fillText('开始冒险', cx, curY + priH / 2 + 0.5);
      curY += priH + gapY;
    }

    const pairGap = 10;
    const halfW = Math.floor((innerW - pairGap) / 2);
    drawSecBtn(padX, curY, halfW, secH, secondaryBtns[0], 13);
    drawSecBtn(padX + halfW + pairGap, curY, innerW - halfW - pairGap, secH, secondaryBtns[1], 13);
    curY += secH + gapY;
    drawSecBtn(padX, curY, innerW, secH, secondaryBtns[2], 13);
    return;
  }

  // =========================================================================
  // DESKTOP: Grand Centered Diorama + Primary & Secondary Rows
  // =========================================================================
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const titleSize = clamp(width * 0.044, 36, 54);
  const titleY = 62;
  ctx.font = `900 ${titleSize}px ${FONT_DISPLAY}`;
  ctx.fillStyle = 'rgba(20, 12, 36, 0.72)';
  ctx.fillText('THEY NEED TO BE FED', cx + 3.5, titleY + 3.5);
  ctx.fillStyle = '#ffffff';
  ctx.fillText('THEY NEED TO BE FED', cx, titleY);

  const tagline = '跃入引力海，喂饱星际巨兽';
  ctx.font = `800 13.5px ${FONT_SANS}`;
  const tagH = 28;
  const tagY = 94;
  const badgeW = Math.min(width - 40, Math.max(240, ctx.measureText(tagline).width + 38));
  drawPill(ctx, cx - badgeW / 2, tagY, badgeW, tagH, 'rgba(20, 12, 36, 0.88)', '#5cf2ff', 1.7);
  ctx.fillStyle = '#5cf2ff';
  ctx.fillText(tagline, cx, tagY + tagH / 2 + 0.5);
  ctx.restore();

  const showDesktopGuide = showKeyHints && height >= 560;
  const bottomReserve = showDesktopGuide ? 92 : showKeyHints ? 42 : 24;

  const secH = 42;
  const secGap = 14;
  const secBtnW = 162;
  const secTotalW = secBtnW * 3 + secGap * 2;
  const secStartX = Math.floor(cx - secTotalW / 2);
  const secY = Math.floor(height - bottomReserve - secH);

  const rowGap = 14;
  const priH = recentSave ? 58 : 54;
  const priY = secY - rowGap - priH;

  const bestPillH = ui.bestSector > 0 ? 26 : 0;
  const bestPillGap = bestPillH > 0 ? 12 : 0;
  const availTop = tagY + tagH + 12;
  const availBottom = priY - bestPillH - bestPillGap - 12;
  const availH = Math.max(80, availBottom - availTop);
  const dioramaR = clamp(availH / 3.35, 34, 78);
  const dioramaY = availTop + availH * 0.5;

  drawMiniTitleDiorama(ctx, cx, dioramaY, dioramaR, palette, time);

  if (ui.bestSector > 0) {
    const recText = `最佳旅程：第 ${ui.bestSector} 星域 · 通关 ${ui.bestStages} 关`;
    ctx.font = `800 12.5px ${FONT_SANS}`;
    const rw = Math.min(width - 40, ctx.measureText(recText).width + 28);
    const ry = priY - bestPillGap - bestPillH;
    drawPill(ctx, cx - rw / 2, ry, rw, bestPillH, 'rgba(20, 12, 36, 0.86)', '#ffd166', 1.5);
    ctx.fillStyle = '#ffeaa7';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(recText, cx, ry + bestPillH / 2 + 0.5, rw - 16);
  }

  if (recentSave) {
    const priGap = 16;
    const contW = 292;
    const newW = 172;
    const totalPriW = contW + priGap + newW;
    const contX = Math.floor(cx - totalPriW / 2);
    const newX = contX + contW + priGap;

    const recentChar = getCharacter(recentSave.run.characterId);
    const contSub = `${recentChar.name} · 第 ${formatStageCode(recentSave.run.sectorIndex, recentSave.run.stageIndex)} 关`;

    const contHov = ui.hoveredId === 'title:continue';
    pushRect(ui, { id: 'title:continue', x: contX, y: priY, w: contW, h: priH });
    drawPanel(
      ctx,
      contX,
      priY,
      contW,
      priH,
      priH / 2,
      contHov ? '#2ed573' : '#140c24',
      contHov ? '#ffffff' : '#5cf2ff',
      contHov ? 3 : 2.3 + pulse * 0.7,
      true
    );
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `900 18.5px ${FONT_SANS}`;
    ctx.fillStyle = contHov ? '#140c24' : '#ffffff';
    ctx.fillText('继续星旅', contX + contW / 2, priY + priH * 0.37, contW - 24);
    ctx.font = `700 11.5px ${FONT_SANS}`;
    ctx.fillStyle = contHov ? 'rgba(20, 12, 36, 0.85)' : '#9ceeff';
    ctx.fillText(contSub, contX + contW / 2, priY + priH * 0.74, contW - 24);

    const newHov = ui.hoveredId === 'title:start';
    pushRect(ui, { id: 'title:start', x: newX, y: priY, w: newW, h: priH });
    drawPanel(
      ctx,
      newX,
      priY,
      newW,
      priH,
      priH / 2,
      newHov ? '#ffd166' : 'rgba(20, 12, 36, 0.9)',
      newHov ? '#ffffff' : '#ffd166',
      newHov ? 2.8 : 2,
      true
    );
    ctx.font = `900 17px ${FONT_SANS}`;
    ctx.fillStyle = newHov ? '#140c24' : '#ffeaa7';
    ctx.fillText('新的冒险', newX + newW / 2, priY + priH / 2 + 0.5, newW - 18);
  } else {
    const startW = 300;
    const startX = Math.floor(cx - startW / 2);
    const startHov = ui.hoveredId === 'title:start';

    pushRect(ui, { id: 'title:start', x: startX, y: priY, w: startW, h: priH });
    drawPanel(
      ctx,
      startX,
      priY,
      startW,
      priH,
      priH / 2,
      startHov ? '#2ed573' : '#140c24',
      startHov ? '#ffffff' : '#5cf2ff',
      startHov ? 3 : 2.3 + pulse * 0.8,
      true
    );
    ctx.font = `900 19px ${FONT_SANS}`;
    ctx.fillStyle = startHov ? '#140c24' : '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('开始冒险', cx, priY + priH / 2 + 0.5);
  }

  const desktopSecBtns = [secondaryBtns[1], secondaryBtns[0], secondaryBtns[2]];
  for (let i = 0; i < desktopSecBtns.length; i++) {
    drawSecBtn(secStartX + i * (secBtnW + secGap), secY, secBtnW, secH, desktopSecBtns[i], 13.5);
  }

  if (showKeyHints) {
    if (showDesktopGuide) {
      const refW = Math.min(width - 40, 760);
      const refH = 42;
      const refX = cx - refW / 2;
      const refY = height - refH - 42;
      drawPanel(
        ctx,
        refX,
        refY,
        refW,
        refH,
        13,
        'rgba(14, 8, 28, 0.78)',
        'rgba(255, 255, 255, 0.16)',
        1.2,
        false
      );
      ctx.font = `700 11px ${FONT_SANS}`;
      ctx.fillStyle = 'rgba(195, 232, 255, 0.88)';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('自动锁敌 · 专心跳跃与走位', cx, refY + 13);
      ctx.font = `700 10.5px ${FONT_SANS}`;
      ctx.fillStyle = 'rgba(245, 239, 250, 0.82)';
      ctx.fillText(
        'A/D 移动  ·  Space 跳跃  ·  左键/J 攻击  ·  右键/K 技能  ·  Shift/Q 切武  ·  E 交互',
        cx,
        refY + 30,
        refW - 24
      );
    }

    drawFooterHint(ctx, width, height, 'Space / Enter 开始 · M 静音');
  }
}

// ============================================================================
// Screen 1B: SAVES (3-Slot Independent Run Save/Load Screen)
// ============================================================================

function renderSavesScreen(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  ui: UiState,
  time: number
): void {
  const palette = getBiomePalette(0);
  const { portrait, mobile, tiny, showKeyHints } = getViewportMode(width, height, ui);
  drawMenuBackdrop(ctx, width, height, palette, time, 'normal');
  const muteRect = drawGlobalMutePill(ctx, width, ui, mobile);

  const cx = width / 2;
  const compact = mobile;

  if (mobile) {
    // Compact top bar: Back left + Title center + Mute right
    drawTopBackPill(ctx, ui, 'saves:back', true);
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `900 ${tiny ? 16 : 19}px ${FONT_SANS}`;
    ctx.fillStyle = '#ffffff';
    ctx.fillText('星海存档', cx, muteRect.y + muteRect.h / 2 + 0.5, width - 170);
    ctx.restore();
  } else {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `900 32px ${FONT_SANS}`;
    ctx.fillStyle = 'rgba(20, 12, 36, 0.7)';
    ctx.fillText('星海存档', cx + 2.5, 46.5);
    ctx.fillStyle = '#ffffff';
    ctx.fillText('星海存档', cx, 44);
    ctx.font = `700 13.5px ${FONT_SANS}`;
    ctx.fillStyle = '#9ceeff';
    ctx.fillText('最多保存 3 份独立旅途', cx, 76);
    ctx.restore();
  }

  // Helper to render one slot card cleanly inside any (x, y, cardW, cardH)
  const renderSlotCard = (
    idx: number,
    x: number,
    cardY: number,
    cardW: number,
    cardH: number,
    horizontalCompact: boolean
  ) => {
    const slot = ui.saveSlots[idx] ?? null;
    const pad = mobile ? (tiny ? 7 : 9) : 16;

    if (!slot) {
      ctx.save();
      roundRectPath(ctx, x, cardY, cardW, cardH, mobile ? 12 : 18);
      ctx.fillStyle = 'rgba(20, 12, 36, 0.74)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(92, 242, 255, 0.36)';
      ctx.lineWidth = 1.8;
      ctx.setLineDash([7, 5]);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      const tagW = mobile ? 60 : 78;
      const tagH = mobile ? 18 : 24;
      drawPill(ctx, x + pad, cardY + pad, tagW, tagH, 'rgba(92, 242, 255, 0.12)', 'rgba(92, 242, 255, 0.42)', 1.2);
      ctx.font = `800 ${mobile ? 9.5 : 11.5}px ${FONT_SANS}`;
      ctx.fillStyle = '#9ceeff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`存档槽 ${idx + 1}`, x + pad + tagW / 2, cardY + pad + tagH / 2 + 0.5);

      const btnId = `saves:new:${idx}`;
      const btnH = mobile ? (tiny ? 32 : 36) : 46;
      const btnW = horizontalCompact ? Math.min(130, cardW * 0.36) : cardW - pad * 2;
      const btnX = horizontalCompact ? x + cardW - pad - btnW : x + pad;
      const btnY = horizontalCompact ? cardY + (cardH - btnH) / 2 : cardY + cardH - pad - btnH;
      const hov = ui.hoveredId === btnId;

      if (horizontalCompact) {
        ctx.font = `800 14px ${FONT_SANS}`;
        ctx.fillStyle = 'rgba(235, 232, 255, 0.65)';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText('空槽位 · 随时开启新旅途', x + pad, cardY + cardH * 0.58, btnX - x - pad * 2);
      } else {
        const midY = cardY + tagH + pad + (btnY - (cardY + tagH + pad)) * 0.48;
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
        ctx.lineWidth = 1.6;
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        ctx.arc(x + cardW / 2, midY - (mobile ? 12 : 18), mobile ? 16 : 26, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        drawStarIcon(ctx, x + cardW / 2, midY - (mobile ? 12 : 18), mobile ? 6.5 : 10, mobile ? 3 : 4.5, 4, 'rgba(92, 242, 255, 0.45)');
        ctx.restore();

        ctx.font = `800 ${mobile ? 12.5 : 16}px ${FONT_SANS}`;
        ctx.fillStyle = 'rgba(235, 232, 255, 0.62)';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('空槽位', x + cardW / 2, midY + (mobile ? 18 : 26));
      }

      pushRect(ui, { id: btnId, x: btnX, y: btnY, w: btnW, h: btnH });
      drawPanel(
        ctx,
        btnX,
        btnY,
        btnW,
        btnH,
        btnH / 2,
        hov ? '#2ed573' : '#140c24',
        hov ? '#ffffff' : '#5cf2ff',
        hov ? 2.4 : 1.8,
        true
      );
      ctx.font = `900 ${mobile ? 12 : 15}px ${FONT_SANS}`;
      ctx.fillStyle = hov ? '#140c24' : '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('新建冒险', btnX + btnW / 2, btnY + btnH / 2 + 0.5, btnW - 10);
      return;
    }

    const ch = getCharacter(slot.run.characterId);
    const pal = getBiomePalette(slot.run.sectorIndex);
    const isConfirming = ui.deleteSlotConfirm === idx;
    const isActiveSlot = ui.activeSaveSlot === idx;

    drawPanel(
      ctx,
      x,
      cardY,
      cardW,
      cardH,
      mobile ? 12 : 18,
      'rgba(20, 12, 36, 0.94)',
      isConfirming ? '#ff4757' : isActiveSlot ? '#ffd166' : ch.accentColor,
      isConfirming ? 2.4 : 1.9,
      true
    );

    const actionAreaW = cardW - pad * 2;
    const subBtnH = mobile ? (tiny ? 26 : 28) : 34;
    const mainBtnH = mobile ? (tiny ? 30 : 34) : 44;
    const btnGapY = mobile ? 5 : 9;
    const actionBlockH = isConfirming ? (mobile ? 58 : 84) : mainBtnH + btnGapY + subBtnH;
    const actionTopY = cardY + cardH - pad - actionBlockH;

    let y = cardY + pad;

    // Row 1: Slot Header + Timestamp
    const headH = mobile ? 16 : 24;
    ctx.font = `900 ${mobile ? 10 : 12.5}px ${FONT_SANS}`;
    ctx.fillStyle = isActiveSlot ? '#ffd166' : '#9ceeff';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(`存档槽 ${idx + 1}`, x + pad, y + headH / 2);

    ctx.font = `700 ${mobile ? 9 : 11}px ${FONT_SANS}`;
    ctx.fillStyle = 'rgba(218, 214, 245, 0.72)';
    ctx.textAlign = 'right';
    ctx.fillText(formatSaveDate(slot.savedAt), x + cardW - pad, y + headH / 2, cardW * 0.55);

    y += headH + (mobile ? 3 : 8);

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x + pad, y);
    ctx.lineTo(x + cardW - pad, y);
    ctx.stroke();
    y += mobile ? 5 : 10;

    // Row 2: Portrait + Name + Stage Pill
    const portraitR = mobile ? (tiny ? 14 : 16) : 26;
    const portraitCX = x + pad + portraitR;
    const portraitCY = y + portraitR;
    drawCharacterPortrait(ctx, ch, portraitCX, portraitCY, mobile ? (tiny ? 0.45 : 0.52) : 0.84, time, isActiveSlot);

    const infoX = portraitCX + portraitR + (mobile ? 7 : 14);
    const infoW = Math.max(54, x + cardW - pad - infoX);

    ctx.font = `900 ${mobile ? 12.5 : 17}px ${FONT_SANS}`;
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(ch.name, infoX, y + (mobile ? 8 : 14), infoW);

    const stageLabel = `第 ${formatStageCode(slot.run.sectorIndex, slot.run.stageIndex)} 关`;
    const stPillH = mobile ? 15 : 22;
    ctx.font = `800 ${mobile ? 9 : 11}px ${FONT_SANS}`;
    const stPillW = Math.min(infoW, ctx.measureText(stageLabel).width + (mobile ? 12 : 18));
    const stPillY = y + (mobile ? 17 : 30);
    drawPill(ctx, infoX, stPillY, stPillW, stPillH, `${pal.accent}24`, pal.accent, 1.1);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.fillText(stageLabel, infoX + stPillW / 2, stPillY + stPillH / 2 + 0.5, stPillW - 6);

    y += portraitR * 2 + (mobile ? 5 : 12);

    // Row 3: Vitals Strip (only render rows that fit cleanly above actionTopY)
    const vitalsH = mobile ? 21 : 34;
    if (y + vitalsH <= actionTopY - 4) {
      roundRectPath(ctx, x + pad, y, actionAreaW, vitalsH, 7);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
      ctx.lineWidth = 1;
      ctx.stroke();

      const vitals = [
        { text: `♥${slot.run.hp}/${slot.run.maxHp}`, color: '#ff6b81' },
        { text: `🛡${slot.run.shield}/${slot.run.maxShield}`, color: '#74f2ff' },
        { text: `💧${Math.floor(slot.run.mp)}`, color: '#70a1ff' },
        { text: `🪙${slot.run.diamonds}`, color: '#ffd166' },
      ];
      const segW = (actionAreaW - 4) / 4;
      ctx.font = `800 ${mobile ? 8.8 : 11}px ${FONT_DISPLAY}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (let v = 0; v < vitals.length; v++) {
        ctx.fillStyle = vitals[v].color;
        ctx.fillText(vitals[v].text, x + pad + 2 + segW * (v + 0.5), y + vitalsH / 2 + 0.5, segW - 2);
      }
      y += vitalsH + (mobile ? 4 : 10);
    }

    // Row 4: Weapons Line
    const weapH = mobile ? 19 : 28;
    const weapons = slot.run.weapons.slice(0, 2);
    if (weapons.length > 0 && y + weapH <= actionTopY - 4) {
      const wGap = mobile ? 4 : 8;
      const pillW = weapons.length === 1 ? actionAreaW : Math.floor((actionAreaW - wGap) / 2);
      for (let wi = 0; wi < weapons.length; wi++) {
        const w = weapons[wi];
        const wd = getWeaponDef(w.weaponId);
        const rar = RARITY_META[w.rarity];
        const wx = x + pad + wi * (pillW + wGap);
        drawPill(ctx, wx, y, pillW, weapH, `${rar.color}1e`, rar.color, 1.1);
        ctx.font = `800 ${mobile ? 9 : 11.5}px ${FONT_SANS}`;
        ctx.fillStyle = rar.color;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(wd.name, wx + pillW / 2, y + weapH / 2 + 0.5, pillW - 8);
      }
      y += weapH + (mobile ? 4 : 10);
    }

    // Row 5: Talents count & Elapsed duration
    if (y + 14 <= actionTopY - 4) {
      const talentCount = Object.values(slot.run.relicCounts ?? {}).reduce((a, b) => a + b, 0);
      ctx.font = `700 ${mobile ? 9.5 : 12}px ${FONT_SANS}`;
      ctx.fillStyle = '#c7a4ff';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(`天赋 × ${talentCount}`, x + pad, y + 7);

      ctx.fillStyle = 'rgba(230, 236, 255, 0.8)';
      ctx.textAlign = 'right';
      ctx.fillText(`用时 ${formatDuration(slot.run.runElapsedSec ?? 0)}`, x + cardW - pad, y + 7);
    }

    // Bottom Action Zone
    if (isConfirming) {
      const confBoxH = actionBlockH;
      const confBoxY = actionTopY;
      const confBtnH = mobile ? 28 : 38;

      roundRectPath(ctx, x + pad, confBoxY, actionAreaW, confBoxH, 9);
      ctx.fillStyle = 'rgba(255, 71, 87, 0.14)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 71, 87, 0.55)';
      ctx.lineWidth = 1.3;
      ctx.stroke();

      ctx.font = `800 ${mobile ? 10 : 13}px ${FONT_SANS}`;
      ctx.fillStyle = '#ffb8c4';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('确认删除此存档？', x + cardW / 2, confBoxY + (mobile ? 13 : 20), actionAreaW - 8);

      const pairGap = mobile ? 6 : 10;
      const innerPad = mobile ? 5 : 8;
      const halfW = Math.floor((actionAreaW - innerPad * 2 - pairGap) / 2);
      const btnY = confBoxY + confBoxH - innerPad - confBtnH;

      const confirmId = `saves:confirm_delete:${idx}`;
      const cancelId = 'saves:cancel_delete';
      const confirmX = x + pad + innerPad;
      const cancelX = confirmX + halfW + pairGap;

      pushRect(ui, { id: confirmId, x: confirmX, y: btnY, w: halfW, h: confBtnH });
      pushRect(ui, { id: cancelId, x: cancelX, y: btnY, w: halfW, h: confBtnH });

      const confHov = ui.hoveredId === confirmId;
      const cancHov = ui.hoveredId === cancelId;

      drawPanel(ctx, confirmX, btnY, halfW, confBtnH, confBtnH / 2, confHov ? '#ffffff' : '#ff4757', '#ffffff', confHov ? 2.2 : 1.4, false);
      ctx.font = `900 ${mobile ? 10 : 12.5}px ${FONT_SANS}`;
      ctx.fillStyle = confHov ? '#140c24' : '#ffffff';
      ctx.fillText('确认删除', confirmX + halfW / 2, btnY + confBtnH / 2 + 0.5, halfW - 6);

      drawPanel(ctx, cancelX, btnY, halfW, confBtnH, confBtnH / 2, cancHov ? 'rgba(255, 255, 255, 0.24)' : 'rgba(255, 255, 255, 0.1)', cancHov ? '#ffffff' : 'rgba(255, 255, 255, 0.36)', 1.3, false);
      ctx.fillStyle = '#ffffff';
      ctx.fillText('取消', cancelX + halfW / 2, btnY + confBtnH / 2 + 0.5, halfW - 6);
    } else {
      const subY = cardY + cardH - pad - subBtnH;
      const mainY = subY - btnGapY - mainBtnH;

      const loadId = `saves:load:${idx}`;
      const loadHov = ui.hoveredId === loadId;
      pushRect(ui, { id: loadId, x: x + pad, y: mainY, w: actionAreaW, h: mainBtnH });
      drawPanel(ctx, x + pad, mainY, actionAreaW, mainBtnH, mainBtnH / 2, loadHov ? '#ffd166' : '#5cf2ff', '#ffffff', loadHov ? 2.4 : 1.5, true);
      ctx.font = `900 ${mobile ? 12 : 15}px ${FONT_SANS}`;
      ctx.fillStyle = '#140c24';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('继续旅途', x + cardW / 2, mainY + mainBtnH / 2 + 0.5);

      const pairGap = mobile ? 5 : 10;
      const overwriteW = Math.floor((actionAreaW - pairGap) * 0.58);
      const delW = actionAreaW - pairGap - overwriteW;
      const overwriteX = x + pad;
      const delX = overwriteX + overwriteW + pairGap;

      const newId = `saves:new:${idx}`;
      const delId = `saves:delete:${idx}`;
      const newHov = ui.hoveredId === newId;
      const delHov = ui.hoveredId === delId;

      pushRect(ui, { id: newId, x: overwriteX, y: subY, w: overwriteW, h: subBtnH });
      pushRect(ui, { id: delId, x: delX, y: subY, w: delW, h: subBtnH });

      drawPanel(ctx, overwriteX, subY, overwriteW, subBtnH, subBtnH / 2, newHov ? '#ffd166' : 'rgba(255, 209, 102, 0.12)', newHov ? '#ffffff' : 'rgba(255, 209, 102, 0.55)', 1.2, false);
      ctx.font = `800 ${mobile ? 10 : 12}px ${FONT_SANS}`;
      ctx.fillStyle = newHov ? '#140c24' : '#ffeaa7';
      ctx.fillText('覆盖新开', overwriteX + overwriteW / 2, subY + subBtnH / 2 + 0.5, overwriteW - 6);

      drawPanel(ctx, delX, subY, delW, subBtnH, subBtnH / 2, delHov ? '#ff4757' : 'rgba(255, 107, 129, 0.12)', delHov ? '#ffffff' : 'rgba(255, 107, 129, 0.55)', 1.2, false);
      ctx.fillStyle = delHov ? '#ffffff' : '#ff9aa8';
      ctx.fillText('删除', delX + delW / 2, subY + subBtnH / 2 + 0.5, delW - 6);
    }
  };

  if (portrait) {
    // Portrait phone: 3 vertical stacked wide cards
    const padX = 12;
    const topY = muteRect.y + muteRect.h + 10;
    const botPad = 14;
    const gapY = 10;
    const cardW = width - padX * 2;
    const cardH = Math.floor((height - topY - botPad - gapY * (SAVE_SLOT_COUNT - 1)) / SAVE_SLOT_COUNT);
    for (let idx = 0; idx < SAVE_SLOT_COUNT; idx++) {
      renderSlotCard(idx, padX, topY + idx * (cardH + gapY), cardW, cardH, true);
    }
    return;
  }

  if (mobile) {
    // Mobile landscape: full-height 3 horizontal slot cards (back button is in top bar!)
    const padX = 8;
    const cardsTop = muteRect.y + muteRect.h + 6;
    const cardsBottom = height - 8;
    const cardH = Math.max(180, cardsBottom - cardsTop);
    const cardGap = tiny ? 7 : 10;
    const cardW = Math.floor((width - padX * 2 - cardGap * (SAVE_SLOT_COUNT - 1)) / SAVE_SLOT_COUNT);
    const rowStartX = Math.floor(cx - (cardW * SAVE_SLOT_COUNT + cardGap * (SAVE_SLOT_COUNT - 1)) / 2);

    for (let idx = 0; idx < SAVE_SLOT_COUNT; idx++) {
      renderSlotCard(idx, rowStartX + idx * (cardW + cardGap), cardsTop, cardW, cardH, false);
    }
    return;
  }

  // Desktop: 3 tall cards + Bottom Center Back Button
  const footerReserve = showKeyHints ? 48 : 20;
  const backH = 44;
  const backW = 184;
  const backX = Math.floor(cx - backW / 2);
  const backY = Math.floor(height - footerReserve - backH);

  const cardsTop = 104;
  const cardsBottom = backY - 20;
  const availCardsH = Math.max(200, cardsBottom - cardsTop);
  const cardH = Math.min(availCardsH, 436);
  const cardY = Math.floor(cardsTop + (availCardsH - cardH) / 2);

  const cardGap = 22;
  const maxRowW = Math.min(width - 80, 1060);
  const cardW = Math.floor((maxRowW - cardGap * (SAVE_SLOT_COUNT - 1)) / SAVE_SLOT_COUNT);
  const rowStartX = Math.floor(cx - (cardW * SAVE_SLOT_COUNT + cardGap * (SAVE_SLOT_COUNT - 1)) / 2);

  for (let idx = 0; idx < SAVE_SLOT_COUNT; idx++) {
    renderSlotCard(idx, rowStartX + idx * (cardW + cardGap), cardY, cardW, cardH, false);
  }

  const backHov = ui.hoveredId === 'saves:back';
  pushRect(ui, { id: 'saves:back', x: backX, y: backY, w: backW, h: backH });
  drawPanel(ctx, backX, backY, backW, backH, backH / 2, backHov ? '#5cf2ff' : 'rgba(20, 12, 36, 0.88)', backHov ? '#ffffff' : 'rgba(255, 255, 255, 0.36)', backHov ? 2.4 : 1.6, true);
  ctx.font = `900 15px ${FONT_SANS}`;
  ctx.fillStyle = backHov ? '#140c24' : '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('返回', backX + backW / 2, backY + backH / 2 + 0.5);

  if (showKeyHints) {
    drawFooterHint(ctx, width, height, '点击存档槽继续或新建 · Esc 返回');
  }
  void compact;
}

// ============================================================================
// Screen 1C: HISTORY (Clear History & Voyage Log Screen)
// ============================================================================

function renderHistoryScreen(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  ui: UiState,
  time: number
): void {
  const palette = getBiomePalette(0);
  const { portrait, mobile, tiny, showKeyHints } = getViewportMode(width, height, ui);
  drawMenuBackdrop(ctx, width, height, palette, time, 'normal');
  const muteRect = drawGlobalMutePill(ctx, width, ui, mobile);

  const cx = width / 2;
  const stats = getClearHistoryStats(ui.clearHistory);

  if (mobile) {
    drawTopBackPill(ctx, ui, 'history:back', true);
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `900 ${tiny ? 16 : 19}px ${FONT_SANS}`;
    ctx.fillStyle = '#ffffff';
    ctx.fillText('航行日志 · 通关记录', cx, muteRect.y + muteRect.h / 2 + 0.5, width - 170);
    ctx.restore();
  } else {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `900 30px ${FONT_SANS}`;
    ctx.fillStyle = 'rgba(20, 12, 36, 0.72)';
    ctx.fillText('航行日志 · 通关记录', cx + 2.5, 42.5);
    ctx.fillStyle = '#ffffff';
    ctx.fillText('航行日志 · 通关记录', cx, 40);
    ctx.restore();
  }

  const contentW = mobile ? width - 16 : Math.min(width - 80, 980);
  const contentX = Math.floor((width - contentW) / 2);

  // Top Stats Summary Strip
  const statsY = mobile ? muteRect.y + muteRect.h + 5 : 70;
  const statBadges = [
    { label: '通关次数', value: `${stats.totalClears}`, color: '#5cf2ff' },
    { label: '深渊征服', value: `${stats.abyssClears}`, color: '#e066ff' },
    {
      label: '最快通关',
      value: stats.fastestSec !== null ? formatDuration(stats.fastestSec) : '--',
      color: '#ffd166',
    },
    { label: '累计击败', value: `${stats.totalKills}`, color: '#ff6b81' },
  ];

  let statsBottomY = statsY;
  if (portrait) {
    const gap = 8;
    const cellW = Math.floor((contentW - gap) / 2);
    const cellH = 44;
    for (let i = 0; i < statBadges.length; i++) {
      const st = statBadges[i];
      const sx = contentX + (i % 2) * (cellW + gap);
      const sy = statsY + Math.floor(i / 2) * (cellH + gap);
      drawPanel(ctx, sx, sy, cellW, cellH, 10, 'rgba(20, 12, 36, 0.9)', st.color, 1.5, false);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `700 10.5px ${FONT_SANS}`;
      ctx.fillStyle = 'rgba(235, 232, 255, 0.75)';
      ctx.fillText(st.label, sx + cellW / 2, sy + 13);
      ctx.font = `900 16px ${FONT_DISPLAY}`;
      ctx.fillStyle = st.color;
      ctx.fillText(st.value, sx + cellW / 2, sy + 31);
    }
    statsBottomY = statsY + cellH * 2 + gap;
  } else {
    const statsH = mobile ? (tiny ? 28 : 34) : 56;
    const statGap = mobile ? 6 : 14;
    const statW = Math.floor((contentW - statGap * 3) / 4);
    for (let i = 0; i < statBadges.length; i++) {
      const st = statBadges[i];
      const sx = contentX + i * (statW + statGap);
      drawPanel(ctx, sx, statsY, statW, statsH, mobile ? 9 : 14, 'rgba(20, 12, 36, 0.9)', st.color, 1.5, false);
      ctx.textBaseline = 'middle';
      if (mobile && tiny) {
        ctx.textAlign = 'center';
        ctx.font = `800 11px ${FONT_SANS}`;
        ctx.fillStyle = st.color;
        ctx.fillText(`${st.label} ${st.value}`, sx + statW / 2, statsY + statsH / 2 + 0.5, statW - 8);
      } else {
        ctx.textAlign = 'center';
        ctx.font = `700 ${mobile ? 9.5 : 11.5}px ${FONT_SANS}`;
        ctx.fillStyle = 'rgba(235, 232, 255, 0.75)';
        ctx.fillText(st.label, sx + statW / 2, statsY + (mobile ? 10 : 17));
        ctx.font = `900 ${mobile ? 13 : 20}px ${FONT_DISPLAY}`;
        ctx.fillStyle = st.color;
        ctx.fillText(st.value, sx + statW / 2, statsY + (mobile ? 24 : 39));
      }
    }
    statsBottomY = statsY + statsH;
  }

  const pageSize = 5;
  const totalPages = Math.max(1, Math.ceil(ui.clearHistory.length / pageSize));
  const page = clamp(ui.historyPage, 0, totalPages - 1);
  const pageRecords: ClearRecord[] = ui.clearHistory.slice(
    page * pageSize,
    page * pageSize + pageSize
  );

  // Bottom bar geometry (on mobile with 0 records, back is already top-left so no bottom bar needed)
  const hasBottomBar = !mobile || ui.clearHistory.length > 0;
  const footerReserve = showKeyHints ? 46 : mobile ? 8 : 18;
  const barH = mobile ? (tiny ? 30 : 34) : 42;
  const barY = Math.floor(height - footerReserve - barH);

  const listTop = statsBottomY + (mobile ? 6 : 14);
  const listBottom = hasBottomBar ? barY - (mobile ? 6 : 14) : height - 10;
  const listH = Math.max(100, listBottom - listTop);

  if (ui.clearHistory.length === 0) {
    const emptyW = Math.min(contentW, mobile ? 380 : 540);
    const emptyH = Math.min(listH, mobile ? 148 : 220);
    const ex = Math.floor(cx - emptyW / 2);
    const ey = Math.floor(listTop + (listH - emptyH) / 2);

    drawPanel(ctx, ex, ey, emptyW, emptyH, mobile ? 14 : 20, 'rgba(20, 12, 36, 0.88)', 'rgba(92, 242, 255, 0.36)', 1.8, true);
    drawStarIcon(ctx, cx, ey + emptyH * 0.3, mobile ? 15 : 22, mobile ? 7 : 10, 5, '#ffd166');
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `900 ${mobile ? 15 : 21}px ${FONT_SANS}`;
    ctx.fillStyle = '#ffffff';
    ctx.fillText('还没有通关记录', cx, ey + emptyH * 0.58);
    ctx.font = `700 ${mobile ? 11.5 : 14}px ${FONT_SANS}`;
    ctx.fillStyle = '#9ceeff';
    ctx.fillText('去星海里喂饱第一只巨兽吧', cx, ey + emptyH * 0.78);
  } else {
    const rowGap = mobile ? (tiny ? 4 : 5) : 10;
    const rowH = Math.min(
      portrait ? 96 : mobile ? 46 : 76,
      Math.max(28, Math.floor((listH - rowGap * (pageSize - 1)) / pageSize))
    );
    const usedListH = rowH * pageRecords.length + rowGap * Math.max(0, pageRecords.length - 1);
    const startY = listTop + Math.max(0, Math.floor((listH - usedListH) / 2));
    const singleLineRow = !portrait && rowH < 40;

    for (let i = 0; i < pageRecords.length; i++) {
      const rec = pageRecords[i];
      const ry = startY + i * (rowH + rowGap);
      const ch = getCharacter(rec.characterId);
      const isAbyss = rec.ending === 'abyss';
      const endBorder = isAbyss ? '#d946ef' : '#5cf2ff';

      drawPanel(
        ctx,
        contentX,
        ry,
        contentW,
        rowH,
        mobile ? 9 : 14,
        'rgba(20, 12, 36, 0.92)',
        isAbyss ? 'rgba(217, 70, 239, 0.55)' : 'rgba(92, 242, 255, 0.36)',
        1.4,
        false
      );

      // Left accent bar
      ctx.save();
      roundRectPath(ctx, contentX + 4, ry + 4, 3.5, rowH - 8, 2);
      ctx.fillStyle = ch.accentColor;
      ctx.fill();
      ctx.restore();

      const padX = mobile ? 13 : 18;
      const dateStr = formatSaveDate(rec.clearedAt);

      if (singleLineRow) {
        // Ultra-clean single-row layout for compact phone height (e.g. 640x320)
        const midY = ry + rowH * 0.5;
        let curX = contentX + padX;
        const dotR = 4.8;
        ctx.save();
        ctx.fillStyle = ch.accentColor;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(curX + dotR, midY, dotR, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
        curX += dotR * 2 + 6;

        ctx.font = `900 11px ${FONT_SANS}`;
        ctx.fillStyle = '#ffffff';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(ch.name, curX, midY);
        curX += ctx.measureText(ch.name).width + 6;

        const endLabel = isAbyss ? '深渊' : '通关';
        ctx.font = `900 9px ${FONT_SANS}`;
        const endW = ctx.measureText(endLabel).width + 10;
        drawPill(ctx, curX, midY - 7.5, endW, 15, isAbyss ? 'rgba(217, 70, 239, 0.24)' : 'rgba(92, 242, 255, 0.2)', isAbyss ? '#ffd166' : endBorder, 1.1);
        ctx.fillStyle = isAbyss ? '#ffe4ff' : '#d8fbff';
        ctx.textAlign = 'center';
        ctx.fillText(endLabel, curX + endW / 2, midY + 0.5);
        curX += endW + 8;

        // Right-aligned stats + date
        const rightStr = `${formatDuration(rec.durationSec)} · 击杀${rec.totalKills} · 🪙${rec.diamonds} · ${dateStr}`;
        ctx.font = `800 10px ${FONT_SANS}`;
        ctx.fillStyle = '#ffeaa7';
        ctx.textAlign = 'right';
        ctx.fillText(rightStr, contentX + contentW - 10, midY, Math.max(110, contentX + contentW - 10 - curX));

        const rightW = Math.min(contentW * 0.48, ctx.measureText(rightStr).width + 12);
        const weapMaxX = contentX + contentW - 10 - rightW;
        ctx.font = `800 9.5px ${FONT_SANS}`;
        for (const w of rec.weapons.slice(0, 2)) {
          const wd = getWeaponDef(w.weaponId);
          const rar = RARITY_META[w.rarity];
          const wpW = Math.min(88, ctx.measureText(wd.name).width + 10);
          if (curX + wpW > weapMaxX) break;
          drawPill(ctx, curX, midY - 7.5, wpW, 15, `${rar.color}1e`, rar.color, 1);
          ctx.fillStyle = rar.color;
          ctx.textAlign = 'center';
          ctx.fillText(wd.name, curX + wpW / 2, midY + 0.5, wpW - 6);
          curX += wpW + 5;
        }
      } else {
        // Two-row layout (larger landscape phones, portrait, desktop)
        const topRowY = ry + rowH * 0.32;
        const botRowY = ry + rowH * 0.7;

        const dotR = mobile ? 5 : 7;
        ctx.save();
        ctx.fillStyle = ch.accentColor;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.arc(contentX + padX + dotR, topRowY, dotR, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();

        let curX = contentX + padX + dotR * 2 + 7;
        ctx.font = `900 ${mobile ? 11.5 : 14.5}px ${FONT_SANS}`;
        ctx.fillStyle = '#ffffff';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(ch.name, curX, topRowY);
        curX += ctx.measureText(ch.name).width + (mobile ? 7 : 12);

        const endLabel = isAbyss ? '深渊征服' : '星域通关';
        ctx.font = `900 ${mobile ? 9 : 10.5}px ${FONT_SANS}`;
        const endW = ctx.measureText(endLabel).width + (mobile ? 10 : 16);
        const endH = mobile ? 15 : 20;
        drawPill(ctx, curX, topRowY - endH / 2, endW, endH, isAbyss ? 'rgba(217, 70, 239, 0.24)' : 'rgba(92, 242, 255, 0.2)', isAbyss ? '#ffd166' : endBorder, 1.1);
        ctx.fillStyle = isAbyss ? '#ffe4ff' : '#d8fbff';
        ctx.textAlign = 'center';
        ctx.fillText(endLabel, curX + endW / 2, topRowY + 0.5);
        curX += endW + (mobile ? 8 : 16);

        ctx.font = `700 ${mobile ? 9.5 : 11.5}px ${FONT_SANS}`;
        ctx.fillStyle = 'rgba(218, 214, 245, 0.68)';
        ctx.textAlign = 'right';
        ctx.fillText(dateStr, contentX + contentW - (mobile ? 10 : 16), topRowY);
        const dateReserve = ctx.measureText(dateStr).width + (mobile ? 14 : 28);

        if (!portrait) {
          const statsStr = `用时 ${formatDuration(rec.durationSec)} · 击败 ${rec.totalKills} · 🪙 ${rec.diamonds}`;
          ctx.font = `800 ${mobile ? 10 : 12.5}px ${FONT_SANS}`;
          ctx.fillStyle = '#ffeaa7';
          ctx.textAlign = 'left';
          const maxStatsW = Math.max(60, contentX + contentW - dateReserve - curX);
          ctx.fillText(statsStr, curX, topRowY, maxStatsW);
        }

        // Bottom Row
        let wx = contentX + padX;
        const shownWeapons = rec.weapons.slice(0, 2);
        ctx.font = `800 ${mobile ? 9.5 : 11.5}px ${FONT_SANS}`;
        for (let wi = 0; wi < shownWeapons.length; wi++) {
          const w = shownWeapons[wi];
          const wd = getWeaponDef(w.weaponId);
          const rar = RARITY_META[w.rarity];
          const wpW = Math.min(mobile ? 105 : 165, ctx.measureText(wd.name).width + (mobile ? 10 : 16));
          const wpH = mobile ? 15 : 20;
          drawPill(ctx, wx, botRowY - wpH / 2, wpW, wpH, `${rar.color}1e`, rar.color, 1);
          ctx.fillStyle = rar.color;
          ctx.textAlign = 'center';
          ctx.fillText(wd.name, wx + wpW / 2, botRowY + 0.5, wpW - 6);
          wx += wpW + (mobile ? 5 : 8);
        }

        ctx.font = `700 ${mobile ? 9.5 : 11.5}px ${FONT_SANS}`;
        ctx.fillStyle = '#c7a4ff';
        ctx.textAlign = 'right';
        const rightBot = portrait
          ? `${formatDuration(rec.durationSec)} · 击杀${rec.totalKills} · 天赋×${rec.talents.length}`
          : `天赋 × ${rec.talents.length}`;
        ctx.fillText(rightBot, contentX + contentW - (mobile ? 10 : 16), botRowY, Math.max(80, contentX + contentW - 14 - wx));
      }
    }
  }

  // Bottom Pagination (+ Back on desktop only, since mobile puts Back in top-left)
  if (!hasBottomBar) return;

  const navBtnW = mobile ? 82 : 112;
  const backBtnW = mobile ? 0 : 140;
  const pageIndW = mobile ? 90 : 118;
  const barGap = mobile ? 8 : 14;
  const hasPrev = page > 0;
  const hasNext = page < totalPages - 1;

  if (ui.clearHistory.length === 0 && !mobile) {
    const bx = Math.floor(cx - backBtnW / 2);
    const backHov = ui.hoveredId === 'history:back';
    pushRect(ui, { id: 'history:back', x: bx, y: barY, w: backBtnW, h: barH });
    drawPanel(ctx, bx, barY, backBtnW, barH, barH / 2, backHov ? '#5cf2ff' : 'rgba(20, 12, 36, 0.88)', backHov ? '#ffffff' : 'rgba(255, 255, 255, 0.36)', backHov ? 2.4 : 1.6, true);
    ctx.font = `900 15px ${FONT_SANS}`;
    ctx.fillStyle = backHov ? '#140c24' : '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('返回', bx + backBtnW / 2, barY + barH / 2 + 0.5);
  } else if (ui.clearHistory.length > 0) {
    const totalBarW =
      navBtnW + barGap + pageIndW + barGap + navBtnW + (backBtnW > 0 ? Math.floor(barGap * 1.5) + backBtnW : 0);
    let bx = Math.floor(cx - totalBarW / 2);

    if (hasPrev) {
      pushRect(ui, { id: 'history:prev', x: bx, y: barY, w: navBtnW, h: barH });
    }
    const prevHov = hasPrev && ui.hoveredId === 'history:prev';
    drawPanel(ctx, bx, barY, navBtnW, barH, barH / 2, prevHov ? '#5cf2ff' : hasPrev ? 'rgba(20, 12, 36, 0.88)' : 'rgba(20, 12, 36, 0.45)', prevHov ? '#ffffff' : hasPrev ? '#5cf2ff' : 'rgba(255, 255, 255, 0.14)', prevHov ? 2.2 : 1.4, false);
    ctx.font = `800 ${mobile ? 11.5 : 13.5}px ${FONT_SANS}`;
    ctx.fillStyle = prevHov ? '#140c24' : hasPrev ? '#ffffff' : 'rgba(255, 255, 255, 0.34)';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('上一页', bx + navBtnW / 2, barY + barH / 2 + 0.5);
    bx += navBtnW + barGap;

    drawPill(ctx, bx, barY + 2, pageIndW, barH - 4, 'rgba(20, 12, 36, 0.82)', 'rgba(255, 255, 255, 0.2)', 1.2);
    ctx.font = `800 ${mobile ? 11 : 13}px ${FONT_SANS}`;
    ctx.fillStyle = '#ffeaa7';
    ctx.fillText(`第 ${page + 1} / ${totalPages} 页`, bx + pageIndW / 2, barY + barH / 2 + 0.5);
    bx += pageIndW + barGap;

    if (hasNext) {
      pushRect(ui, { id: 'history:next', x: bx, y: barY, w: navBtnW, h: barH });
    }
    const nextHov = hasNext && ui.hoveredId === 'history:next';
    drawPanel(ctx, bx, barY, navBtnW, barH, barH / 2, nextHov ? '#5cf2ff' : hasNext ? 'rgba(20, 12, 36, 0.88)' : 'rgba(20, 12, 36, 0.45)', nextHov ? '#ffffff' : hasNext ? '#5cf2ff' : 'rgba(255, 255, 255, 0.14)', nextHov ? 2.2 : 1.4, false);
    ctx.font = `800 ${mobile ? 11.5 : 13.5}px ${FONT_SANS}`;
    ctx.fillStyle = nextHov ? '#140c24' : hasNext ? '#ffffff' : 'rgba(255, 255, 255, 0.34)';
    ctx.fillText('下一页', bx + navBtnW / 2, barY + barH / 2 + 0.5);
    bx += navBtnW + Math.floor(barGap * 1.5);

    if (backBtnW > 0) {
      const backHov = ui.hoveredId === 'history:back';
      pushRect(ui, { id: 'history:back', x: bx, y: barY, w: backBtnW, h: barH });
      drawPanel(ctx, bx, barY, backBtnW, barH, barH / 2, backHov ? '#ffd166' : 'rgba(20, 12, 36, 0.88)', backHov ? '#ffffff' : 'rgba(255, 255, 255, 0.38)', backHov ? 2.4 : 1.6, true);
      ctx.font = `900 14px ${FONT_SANS}`;
      ctx.fillStyle = backHov ? '#140c24' : '#ffffff';
      ctx.fillText('返回', bx + backBtnW / 2, barY + barH / 2 + 0.5);
    }
  }

  if (showKeyHints) {
    drawFooterHint(ctx, width, height, '← / → 翻页 · Esc 返回');
  }
}

// ============================================================================
// Screen 1D: TUTORIAL_DONE (Tutorial Graduation Celebration Card)
// ============================================================================

function renderTutorialDoneScreen(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  ui: UiState,
  time: number
): void {
  const palette = getBiomePalette(0);
  const { mobile, tiny, showKeyHints } = getViewportMode(width, height, ui);
  drawMenuBackdrop(ctx, width, height, palette, time, 'normal');
  const muteRect = drawGlobalMutePill(ctx, width, ui, mobile);

  const cx = width / 2;
  const pulse = 0.5 + 0.5 * Math.sin(time * 3.8);

  // Subtle celebratory cosmic aura behind card
  ctx.save();
  const aura = ctx.createRadialGradient(
    cx,
    height * 0.48,
    20,
    cx,
    height * 0.48,
    Math.min(width, height) * 0.52
  );
  aura.addColorStop(0, 'rgba(255, 209, 102, 0.24)');
  aura.addColorStop(0.55, 'rgba(92, 242, 255, 0.12)');
  aura.addColorStop(1, 'rgba(20, 12, 36, 0)');
  ctx.fillStyle = aura;
  ctx.fillRect(0, 0, width, height);
  ctx.restore();

  const topSafe = muteRect.y + muteRect.h + 8;
  const botSafe = showKeyHints ? 44 : 12;
  const availH = Math.max(200, height - topSafe - botSafe);

  const cardW = clamp(width - 28, 300, 620);
  const cardH = Math.min(availH, mobile ? (tiny ? 248 : 272) : 332);
  const cardX = Math.floor(cx - cardW / 2);
  const cardY = Math.floor(topSafe + (availH - cardH) / 2);

  drawPanel(
    ctx,
    cardX,
    cardY,
    cardW,
    cardH,
    mobile ? 18 : 26,
    'rgba(20, 12, 36, 0.94)',
    '#ffd166',
    2.5,
    true
  );

  // Starlight Emblem
  const embR = mobile ? (tiny ? 22 : 26) : 38;
  const embY = cardY + (mobile ? (tiny ? 42 : 48) : 74);
  ctx.save();
  ctx.translate(cx, embY);
  ctx.rotate(time * 0.7);
  ctx.strokeStyle = 'rgba(92, 242, 255, 0.55)';
  ctx.lineWidth = 2;
  ctx.setLineDash([7, 6]);
  ctx.beginPath();
  ctx.arc(0, 0, embR, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  for (let i = 0; i < 3; i++) {
    const a = -time * 1.15 + (i * Math.PI * 2) / 3;
    const dist = embR + 4;
    drawStarIcon(
      ctx,
      cx + Math.cos(a) * dist,
      embY + Math.sin(a) * dist * 0.65,
      mobile ? 4.2 : 6,
      mobile ? 1.9 : 2.8,
      4,
      i === 0 ? '#5cf2ff' : '#ffeaa7'
    );
  }

  ctx.save();
  ctx.shadowColor = 'rgba(255, 209, 102, 0.65)';
  ctx.shadowBlur = 16 + pulse * 8;
  drawStarIcon(
    ctx,
    cx,
    embY,
    mobile ? (tiny ? 16 : 19) : 28,
    mobile ? (tiny ? 7.5 : 9) : 13,
    5,
    '#ffd166'
  );
  ctx.restore();

  // Title
  const titleY = embY + embR + (mobile ? 22 : 34);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `900 ${mobile ? (tiny ? 21 : 24) : 34}px ${FONT_SANS}`;
  ctx.fillStyle = '#ffffff';
  ctx.fillText('启航准备就绪', cx, titleY, cardW - 32);

  // Subtitle
  const subText = '你已掌握星海引力与战斗节奏，正式冒险随时启程';
  ctx.font = `700 ${mobile ? 11.5 : 14.5}px ${FONT_SANS}`;
  ctx.fillStyle = '#cceeff';
  drawWrappedText(
    ctx,
    subText,
    cx,
    titleY + (mobile ? 18 : 28),
    cardW - (mobile ? 32 : 64),
    mobile ? 16 : 22,
    'center',
    2
  );

  // 2 Crisp Side-by-Side Buttons
  const btns: { id: string; label: string; accent: string; primary?: boolean }[] = [
    { id: 'tutorial:start_run', label: '开启正式冒险', accent: '#ffd166', primary: true },
    { id: 'tutorial:title', label: '返回主菜单', accent: '#5cf2ff' },
  ];
  const btnGap = mobile ? 12 : 20;
  const padX = mobile ? 20 : 56;
  const btnW = Math.floor((cardW - padX * 2 - btnGap) / 2);
  const btnH = mobile ? (tiny ? 38 : 42) : 52;
  const btnY = cardY + cardH - (mobile ? 16 : 34) - btnH;
  const selIdx = clamp(ui.selectedIndex, 0, btns.length - 1);

  for (let i = 0; i < btns.length; i++) {
    const b = btns[i];
    const bx = cardX + padX + i * (btnW + btnGap);
    pushRect(ui, { id: b.id, x: bx, y: btnY, w: btnW, h: btnH });
    const hov = ui.hoveredId === b.id;
    const active = hov || (showKeyHints && selIdx === i);

    drawPanel(
      ctx,
      bx,
      btnY,
      btnW,
      btnH,
      btnH / 2,
      b.primary
        ? hov
          ? '#2ed573'
          : active
            ? '#ffd166'
            : '#5cf2ff'
        : active
          ? '#5cf2ff'
          : 'rgba(20, 12, 36, 0.9)',
      active ? '#ffffff' : b.accent,
      active ? 2.6 : 1.8,
      true
    );
    ctx.font = `900 ${mobile ? 13.5 : 17}px ${FONT_SANS}`;
    ctx.fillStyle = b.primary || active ? '#140c24' : '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(b.label, bx + btnW / 2, btnY + btnH / 2 + 0.5, btnW - 14);
  }

  if (showKeyHints) {
    drawFooterHint(ctx, width, height, '← / → 选择 · Enter 确认 · Esc 返回标题');
  }
}

// ============================================================================
// Screen 2: CHAR_SELECT (7 Characters Responsive 4+3 Grid)
// ============================================================================

function renderCharSelectScreen(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  ui: UiState,
  time: number
): void {
  const palette = getBiomePalette(0);
  const { portrait, mobile, tiny, showKeyHints } = getViewportMode(width, height, ui);
  drawMenuBackdrop(ctx, width, height, palette, time, 'normal');
  const muteRect = drawGlobalMutePill(ctx, width, ui, mobile);

  const cx = width / 2;
  const focusedIdx = clamp(ui.selectedIndex, 0, CHARACTERS.length - 1);
  const focusedChar = CHARACTERS[focusedIdx];
  const starterInst: WeaponInstance = {
    uid: 0,
    weaponId: focusedChar.weaponId,
    rarity: 'common',
    mods: [],
  };
  const starterDef = getWeaponDef(focusedChar.weaponId);
  const sDmg = getWeaponDamage(starterInst);
  const sRate = getWeaponFireRate(starterInst);
  const sCrit = Math.round(getWeaponCritChance(starterInst) * 100);
  const sMp = getEffectiveMpCost(starterInst);

  // =========================================================================
  // MOBILE LANDSCAPE: Top Bar + 7-Hero Avatar Strip + 2-Column Detail Panel
  // =========================================================================
  if (mobile && !portrait) {
    drawTopBackPill(ctx, ui, 'char:back', true);
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `900 ${tiny ? 15.5 : 18}px ${FONT_SANS}`;
    ctx.fillStyle = '#ffffff';
    ctx.fillText('选择星际旅人', cx, muteRect.y + muteRect.h / 2 + 0.5, width - 170);
    ctx.restore();

    const padX = 8;
    const stripY = muteRect.y + muteRect.h + 5;
    const stripH = tiny ? 52 : 60;
    const stripGap = tiny ? 5 : 7;
    const availW = width - padX * 2;
    const pillW = Math.floor((availW - stripGap * (CHARACTERS.length - 1)) / CHARACTERS.length);
    const totalStripW = pillW * CHARACTERS.length + stripGap * (CHARACTERS.length - 1);
    const stripStartX = Math.floor(cx - totalStripW / 2);

    for (let i = 0; i < CHARACTERS.length; i++) {
      const ch = CHARACTERS[i];
      const px = stripStartX + i * (pillW + stripGap);
      const id = `char:${i}`;
      pushRect(ui, { id, x: px, y: stripY, w: pillW, h: stripH });

      const isSel = i === focusedIdx;
      const isHov = ui.hoveredId === id;
      const active = isSel || isHov;

      drawPanel(
        ctx,
        px,
        stripY,
        pillW,
        stripH,
        11,
        isSel ? 'rgba(32, 18, 60, 0.96)' : 'rgba(16, 10, 30, 0.84)',
        active ? ch.accentColor : 'rgba(255, 255, 255, 0.18)',
        isSel ? 2.6 : isHov ? 1.9 : 1.2,
        isSel
      );

      drawCharacterPortrait(
        ctx,
        ch,
        px + pillW * 0.5,
        stripY + stripH * 0.38,
        tiny ? 0.44 : 0.5,
        time,
        active
      );

      ctx.font = `800 ${tiny ? 10 : 11}px ${FONT_SANS}`;
      ctx.fillStyle = isSel ? ch.accentColor : '#eef2ff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(ch.name, px + pillW * 0.5, stripY + stripH - (tiny ? 9 : 10), pillW - 6);
    }

    // 2-Column Detail Panel below avatar strip
    const panelY = stripY + stripH + 6;
    const panelH = Math.max(160, height - panelY - 8);
    const panelW = availW;

    drawPanel(
      ctx,
      padX,
      panelY,
      panelW,
      panelH,
      14,
      'rgba(18, 11, 36, 0.94)',
      focusedChar.accentColor,
      2,
      true
    );

    const innerPad = tiny ? 8 : 12;
    const colGap = tiny ? 10 : 14;
    const innerW = panelW - innerPad * 2;
    const leftW = Math.floor((innerW - colGap) * 0.37);
    const rightW = innerW - colGap - leftW;
    const leftX = padX + innerPad;
    const rightX = leftX + leftW + colGap;

    // Vertical subtle divider
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(rightX - colGap / 2, panelY + 10);
    ctx.lineTo(rightX - colGap / 2, panelY + panelH - 10);
    ctx.stroke();

    // LEFT COLUMN: Portrait + Name + Title + 3 Stat Pills + Starting Weapon Badge
    let ly = panelY + innerPad;
    const portR = tiny ? 22 : 28;
    drawCharacterPortrait(
      ctx,
      focusedChar,
      leftX + portR + 2,
      ly + portR + 2,
      tiny ? 0.76 : 0.94,
      time,
      true
    );

    const idInfoX = leftX + portR * 2 + 10;
    const idInfoW = Math.max(60, leftX + leftW - idInfoX);
    ctx.font = `900 ${tiny ? 16 : 19}px ${FONT_SANS}`;
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(focusedChar.name, idInfoX, ly + 2, idInfoW);

    ctx.font = `800 ${tiny ? 10 : 11}px ${FONT_SANS}`;
    const titlePillW = Math.min(idInfoW, ctx.measureText(focusedChar.title).width + 14);
    const titlePillH = tiny ? 17 : 20;
    drawPill(ctx, idInfoX, ly + (tiny ? 24 : 28), titlePillW, titlePillH, `${focusedChar.accentColor}26`, focusedChar.accentColor, 1.1);
    ctx.fillStyle = focusedChar.accentColor;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(focusedChar.title, idInfoX + titlePillW / 2, ly + (tiny ? 24 : 28) + titlePillH / 2 + 0.5, titlePillW - 6);

    ly += portR * 2 + (tiny ? 10 : 14);

    // 3 Compact Stat Pills (HP / Shield / MP)
    const statH = tiny ? 22 : 26;
    const statGap = 5;
    const statPillW = Math.floor((leftW - statGap * 2) / 3);
    const statList = [
      { label: `♥ ${focusedChar.maxHp}`, color: '#ff6b81' },
      { label: `🛡 ${focusedChar.maxShield}`, color: '#74f2ff' },
      { label: `💧 ${focusedChar.maxMp}`, color: '#70a1ff' },
    ];
    for (let s = 0; s < statList.length; s++) {
      const sx = leftX + s * (statPillW + statGap);
      drawPill(ctx, sx, ly, statPillW, statH, 'rgba(255, 255, 255, 0.08)', statList[s].color, 1.1);
      ctx.font = `800 ${tiny ? 10.5 : 11.5}px ${FONT_DISPLAY}`;
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(statList[s].label, sx + statPillW / 2, ly + statH / 2 + 0.5, statPillW - 6);
    }
    ly += statH + (tiny ? 8 : 10);

    // Starting Weapon Badge Card
    const weapBoxH = Math.max(44, panelY + panelH - innerPad - ly);
    roundRectPath(ctx, leftX, ly, leftW, weapBoxH, 10);
    ctx.fillStyle = 'rgba(255, 209, 102, 0.1)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 209, 102, 0.45)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.font = `900 ${tiny ? 11 : 12.5}px ${FONT_SANS}`;
    ctx.fillStyle = '#ffd166';
    ctx.fillText(`⚔ 初武 · ${starterDef.name}`, leftX + 8, ly + (tiny ? 6 : 8), leftW - 16);

    ctx.font = `800 ${tiny ? 9.5 : 11}px ${FONT_SANS}`;
    ctx.fillStyle = '#f5effa';
    const mpTxt = sMp === 0 ? '0蓝' : `${sMp}蓝`;
    ctx.fillText(`攻${sDmg} · 速${sRate.toFixed(1)}/s · 暴${sCrit}% · ${mpTxt}`, leftX + 8, ly + (tiny ? 23 : 27), leftW - 16);

    if (weapBoxH >= 60) {
      ctx.font = `700 ${tiny ? 9.5 : 10.5}px ${FONT_SANS}`;
      ctx.fillStyle = 'rgba(255, 234, 167, 0.85)';
      drawWrappedText(ctx, `跳联: ${starterDef.jumpSynergy}`, leftX + 8, ly + (tiny ? 38 : 45), leftW - 16, tiny ? 12 : 14, 'left', weapBoxH >= 78 ? 2 : 1);
    }

    // RIGHT COLUMN: Active Skill + Passive Skill + Prominent 出发启航 Button
    const confirmH = tiny ? 38 : 44;
    const confirmY = panelY + panelH - innerPad - confirmH;
    const skillsAvailH = Math.max(96, confirmY - (panelY + innerPad) - (tiny ? 7 : 10));
    const skillGap = tiny ? 6 : 8;
    const activeBoxH = Math.floor((skillsAvailH - skillGap) * 0.52);
    const passiveBoxH = skillsAvailH - skillGap - activeBoxH;

    // Active Skill Block
    const actY = panelY + innerPad;
    roundRectPath(ctx, rightX, actY, rightW, activeBoxH, 10);
    ctx.fillStyle = `${focusedChar.accentColor}16`;
    ctx.fill();
    ctx.strokeStyle = `${focusedChar.accentColor}66`;
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.font = `900 ${tiny ? 11.5 : 13}px ${FONT_SANS}`;
    ctx.fillStyle = focusedChar.accentColor;
    ctx.fillText(
      `✦ 主动技能 · ${focusedChar.tacticalSkillName} (CD ${focusedChar.tacticalSkillCooldown}s)`,
      rightX + 10,
      actY + (tiny ? 6 : 8),
      rightW - 20
    );
    ctx.font = `700 ${tiny ? 10.5 : 12}px ${FONT_SANS}`;
    ctx.fillStyle = '#f2edff';
    const actDescY = actY + (tiny ? 22 : 27);
    const actLH = tiny ? 14 : 16;
    const actMaxLines = Math.max(1, Math.min(3, Math.floor((actY + activeBoxH - actDescY - 4) / actLH)));
    drawWrappedText(ctx, focusedChar.tacticalSkillDesc, rightX + 10, actDescY, rightW - 20, actLH, 'left', actMaxLines);

    // Passive Skill Block
    const pasY = actY + activeBoxH + skillGap;
    roundRectPath(ctx, rightX, pasY, rightW, passiveBoxH, 10);
    ctx.fillStyle = 'rgba(255, 209, 102, 0.08)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 209, 102, 0.38)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.font = `900 ${tiny ? 11.5 : 13}px ${FONT_SANS}`;
    ctx.fillStyle = '#ffd166';
    ctx.fillText(`◈ 被动特性 · ${focusedChar.passiveName}`, rightX + 10, pasY + (tiny ? 6 : 8), rightW - 20);
    ctx.font = `700 ${tiny ? 10.5 : 12}px ${FONT_SANS}`;
    ctx.fillStyle = '#fff5d8';
    const pasDescY = pasY + (tiny ? 22 : 27);
    const pasLH = tiny ? 14 : 16;
    const pasMaxLines = Math.max(1, Math.min(3, Math.floor((pasY + passiveBoxH - pasDescY - 4) / pasLH)));
    drawWrappedText(ctx, focusedChar.passiveDesc, rightX + 10, pasDescY, rightW - 20, pasLH, 'left', pasMaxLines);

    // Prominent Confirm Button at Bottom-Right
    const cHov = ui.hoveredId === 'char:confirm';
    pushRect(ui, { id: 'char:confirm', x: rightX, y: confirmY, w: rightW, h: confirmH });
    drawPanel(
      ctx,
      rightX,
      confirmY,
      rightW,
      confirmH,
      confirmH / 2,
      cHov ? '#ffffff' : focusedChar.accentColor,
      '#ffffff',
      cHov ? 2.6 : 1.8,
      true
    );
    ctx.font = `900 ${tiny ? 15 : 16.5}px ${FONT_SANS}`;
    ctx.fillStyle = '#140d21';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('出发启航', rightX + rightW / 2, confirmY + confirmH / 2 + 0.5);
    return;
  }

  // =========================================================================
  // MOBILE PORTRAIT: Top Bar + 4+3 Avatar Grid + Detail Card + Bottom CTA
  // =========================================================================
  if (portrait) {
    drawTopBackPill(ctx, ui, 'char:back', true);
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `900 18px ${FONT_SANS}`;
    ctx.fillStyle = '#ffffff';
    ctx.fillText('选择星际旅人', cx, muteRect.y + muteRect.h / 2 + 0.5, width - 164);
    ctx.restore();

    const padX = 12;
    const availW = width - padX * 2;
    const gap = 8;
    const pillW = Math.floor((availW - gap * 3) / 4);
    const pillH = 68;
    const row1Y = muteRect.y + muteRect.h + 10;
    const row2Y = row1Y + pillH + gap;

    for (let i = 0; i < CHARACTERS.length; i++) {
      const ch = CHARACTERS[i];
      const inRow1 = i < 4;
      const countInRow = inRow1 ? 4 : 3;
      const col = inRow1 ? i : i - 4;
      const rowTotalW = pillW * countInRow + gap * (countInRow - 1);
      const px = Math.floor(cx - rowTotalW / 2) + col * (pillW + gap);
      const py = inRow1 ? row1Y : row2Y;
      const id = `char:${i}`;
      pushRect(ui, { id, x: px, y: py, w: pillW, h: pillH });

      const isSel = i === focusedIdx;
      const active = isSel || ui.hoveredId === id;
      drawPanel(ctx, px, py, pillW, pillH, 12, isSel ? 'rgba(32, 18, 60, 0.96)' : 'rgba(16, 10, 30, 0.84)', active ? ch.accentColor : 'rgba(255, 255, 255, 0.2)', isSel ? 2.6 : 1.3, isSel);
      drawCharacterPortrait(ctx, ch, px + pillW / 2, py + 26, 0.52, time, active);
      ctx.font = `800 11px ${FONT_SANS}`;
      ctx.fillStyle = isSel ? ch.accentColor : '#eef2ff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(ch.name, px + pillW / 2, py + pillH - 12, pillW - 8);
    }

    const confirmH = 48;
    const confirmY = height - 16 - confirmH;
    const panelY = row2Y + pillH + 12;
    const panelH = Math.max(180, confirmY - panelY - 12);

    drawPanel(ctx, padX, panelY, availW, panelH, 16, 'rgba(18, 11, 36, 0.94)', focusedChar.accentColor, 2, true);
    let y = panelY + 14;
    drawCharacterPortrait(ctx, focusedChar, padX + 42, y + 28, 0.92, time, true);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.font = `900 20px ${FONT_SANS}`;
    ctx.fillStyle = '#ffffff';
    ctx.fillText(`${focusedChar.name} · ${focusedChar.title}`, padX + 84, y + 4, availW - 96);

    const stats = [
      { label: `♥ ${focusedChar.maxHp}`, color: '#ff6b81' },
      { label: `🛡 ${focusedChar.maxShield}`, color: '#74f2ff' },
      { label: `💧 ${focusedChar.maxMp}`, color: '#70a1ff' },
    ];
    let sx = padX + 84;
    for (const st of stats) {
      ctx.font = `800 11.5px ${FONT_DISPLAY}`;
      const sw = ctx.measureText(st.label).width + 14;
      drawPill(ctx, sx, y + 32, sw, 22, 'rgba(255, 255, 255, 0.08)', st.color, 1.1);
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(st.label, sx + sw / 2, y + 43.5);
      sx += sw + 6;
    }

    y += 72;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.font = `900 13px ${FONT_SANS}`;
    ctx.fillStyle = '#ffd166';
    const mpTxt = sMp === 0 ? '0蓝' : `${sMp}蓝`;
    ctx.fillText(`⚔ 初武「${starterDef.name}」 攻${sDmg} · 速${sRate.toFixed(1)}/s · 暴${sCrit}% · ${mpTxt}`, padX + 14, y, availW - 28);
    y += 26;

    ctx.font = `900 13px ${FONT_SANS}`;
    ctx.fillStyle = focusedChar.accentColor;
    ctx.fillText(`✦ 主动 · ${focusedChar.tacticalSkillName} (CD ${focusedChar.tacticalSkillCooldown}s)`, padX + 14, y, availW - 28);
    y += 20;
    ctx.font = `700 12px ${FONT_SANS}`;
    ctx.fillStyle = '#f2edff';
    y += drawWrappedText(ctx, focusedChar.tacticalSkillDesc, padX + 14, y, availW - 28, 17, 'left', 3) + 12;

    ctx.font = `900 13px ${FONT_SANS}`;
    ctx.fillStyle = '#ffd166';
    ctx.fillText(`◈ 被动 · ${focusedChar.passiveName}`, padX + 14, y, availW - 28);
    y += 20;
    ctx.font = `700 12px ${FONT_SANS}`;
    ctx.fillStyle = '#fff5d8';
    drawWrappedText(ctx, focusedChar.passiveDesc, padX + 14, y, availW - 28, 17, 'left', 3);

    const cHov = ui.hoveredId === 'char:confirm';
    pushRect(ui, { id: 'char:confirm', x: padX, y: confirmY, w: availW, h: confirmH });
    drawPanel(ctx, padX, confirmY, availW, confirmH, confirmH / 2, cHov ? '#ffffff' : focusedChar.accentColor, '#ffffff', 2, true);
    ctx.font = `900 17px ${FONT_SANS}`;
    ctx.fillStyle = '#140d21';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('出发启航', cx, confirmY + confirmH / 2 + 0.5);
    return;
  }

  // =========================================================================
  // DESKTOP: Responsive 4 + 3 Character Grid + Focused Detail & Confirm Bar
  // =========================================================================
  ctx.font = `900 26px ${FONT_SANS}`;
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('选择冒险者', cx, 32);

  ctx.font = `700 12px ${FONT_SANS}`;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.fillText('挑一位顺手的伙伴，踏入第一片星域', cx, 55);

  drawTopBackPill(ctx, ui, 'char:back', false);

  const gapX = 14;
  const gapY = 12;
  const maxCardW = 278;
  const cardW = clamp(Math.floor((width - 64 - gapX * 3) / 4), 196, maxCardW);
  const availH = height - 74 - 140;
  const cardH = clamp(Math.floor((availH - gapY) / 2), 164, 220);

  const row1Y = 74;
  const row2Y = row1Y + cardH + gapY;

  const row1TotalW = cardW * 4 + gapX * 3;
  const row1StartX = (width - row1TotalW) / 2;

  const row2TotalW = cardW * 3 + gapX * 2;
  const row2StartX = (width - row2TotalW) / 2;

  for (let i = 0; i < CHARACTERS.length; i++) {
    const ch = CHARACTERS[i];
    const inRow1 = i < 4;
    const col = inRow1 ? i : i - 4;
    const x = (inRow1 ? row1StartX : row2StartX) + col * (cardW + gapX);
    const y = inRow1 ? row1Y : row2Y;
    const rectId = `char:${i}`;
    pushRect(ui, { id: rectId, x, y, w: cardW, h: cardH });

    const isSelected = i === focusedIdx;
    const isHovered = ui.hoveredId === rectId;
    const active = isSelected || isHovered;
    const wDef = getWeaponDef(ch.weaponId);

    drawPanel(
      ctx,
      x,
      y - (isSelected ? 4 : 0),
      cardW,
      cardH,
      15,
      isSelected ? 'rgba(26, 15, 48, 0.96)' : 'rgba(16, 10, 30, 0.84)',
      active ? ch.accentColor : 'rgba(255, 255, 255, 0.2)',
      isSelected ? 3 : isHovered ? 2.2 : 1.4,
      isSelected
    );

    const cardTop = y - (isSelected ? 4 : 0);
    const portraitScale = cardH < 190 ? 0.8 : 0.92;
    drawCharacterPortrait(ctx, ch, x + 42, cardTop + 44, portraitScale, time, active);

    const infoX = x + 82;
    const infoW = cardW - 92;

    ctx.font = `900 16px ${FONT_SANS}`;
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(ch.name, infoX, cardTop + 12, infoW);

    ctx.font = `800 10.5px ${FONT_SANS}`;
    const titleW = Math.min(infoW, ctx.measureText(ch.title).width + 14);
    drawPill(ctx, infoX, cardTop + 34, titleW, 18, `${ch.accentColor}28`, ch.accentColor, 1.1);
    ctx.fillStyle = ch.accentColor;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(ch.title, infoX + titleW / 2, cardTop + 43.5);

    const statY = cardTop + 58;
    const stats = [
      { label: `♥${ch.maxHp}`, color: '#ff6b81' },
      { label: `🛡${ch.maxShield}`, color: '#74f2ff' },
      { label: `💧${ch.maxMp}`, color: '#70a1ff' },
    ];
    let sx = infoX;
    for (const st of stats) {
      ctx.font = `800 10.5px ${FONT_SANS}`;
      const sw = ctx.measureText(st.label).width + 10;
      drawPill(ctx, sx, statY, sw, 18, 'rgba(255, 255, 255, 0.08)', st.color, 1);
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(st.label, sx + sw / 2, statY + 9.5);
      sx += sw + 4;
    }

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x + 12, cardTop + 84);
    ctx.lineTo(x + cardW - 12, cardTop + 84);
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    let ty = cardTop + 91;

    ctx.font = `800 11px ${FONT_SANS}`;
    ctx.fillStyle = '#ffeaa7';
    const mpLabel = wDef.mpCost === 0 ? '0蓝' : `${wDef.mpCost}蓝`;
    ctx.fillText(`初武: ${wDef.name} (${mpLabel})`, x + 12, ty, cardW - 24);
    ty += 16;

    ctx.font = `700 10px ${FONT_SANS}`;
    ctx.fillStyle = 'rgba(255, 234, 167, 0.8)';
    ty += drawWrappedText(ctx, `跳联: ${wDef.jumpSynergy}`, x + 12, ty, cardW - 24, 13, 'left', 2) + 4;

    ctx.font = `800 11px ${FONT_SANS}`;
    ctx.fillStyle = ch.accentColor;
    ctx.fillText(`技能: ${ch.tacticalSkillName} (${ch.tacticalSkillCooldown}s)`, x + 12, ty, cardW - 24);
    ty += 16;

    ctx.font = `700 10.5px ${FONT_SANS}`;
    ctx.fillStyle = '#dfe6e9';
    ctx.fillText(`被动: ${ch.passiveName}`, x + 12, ty, cardW - 24);

    if (isSelected) {
      drawPill(ctx, x + cardW - 56, cardTop + 10, 46, 18, ch.accentColor, '#ffffff', 1);
      ctx.font = `900 10px ${FONT_SANS}`;
      ctx.fillStyle = '#140d21';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('已选中', x + cardW - 33, cardTop + 19.5);
    }
  }

  const barW = Math.min(width - 36, row1TotalW);
  const barH = 82;
  const barX = (width - barW) / 2;
  const barY = height - barH - 42;

  drawPanel(ctx, barX, barY, barW, barH, 14, 'rgba(16, 10, 32, 0.92)', focusedChar.accentColor, 2, true);

  const confirmW = 196;
  const detailW = barW - confirmW - 34;

  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.font = `800 12px ${FONT_SANS}`;
  ctx.fillStyle = focusedChar.accentColor;
  const heroTitleTxt = `【${focusedChar.name} · ${focusedChar.tacticalSkillName}】`;
  ctx.fillText(heroTitleTxt, barX + 14, barY + 10);

  const heroTitleW = ctx.measureText(heroTitleTxt).width;
  const starterStatsTxt = `⚔ 初武「${starterDef.name}」 攻 ${sDmg} · 速 ${sRate.toFixed(1)}/s · 暴 ${sCrit}% · ${sMp === 0 ? '0蓝' : `${sMp}蓝`}`;
  ctx.font = `800 11px ${FONT_SANS}`;
  const pillAvailW = Math.max(120, detailW - heroTitleW - 12);
  const pillW = Math.min(pillAvailW, ctx.measureText(starterStatsTxt).width + 18);
  const pillX = barX + 14 + heroTitleW + 10;
  drawPill(ctx, pillX, barY + 7, pillW, 20, 'rgba(255, 209, 102, 0.14)', '#ffd166', 1.1);
  ctx.fillStyle = '#ffeaa7';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(starterStatsTxt, pillX + pillW / 2, barY + 17.5, pillW - 12);

  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.font = `700 11.5px ${FONT_SANS}`;
  ctx.fillStyle = '#f5effa';
  ctx.fillText(focusedChar.tacticalSkillDesc, barX + 14, barY + 34, detailW);

  ctx.fillStyle = '#ffeaa7';
  ctx.fillText(`被动「${focusedChar.passiveName}」：${focusedChar.passiveDesc}`, barX + 14, barY + 55, detailW);

  const cBtnX = barX + barW - confirmW - 12;
  const cBtnY = barY + 18;
  const cBtnH = barH - 36;
  const cHov = ui.hoveredId === 'char:confirm';
  pushRect(ui, { id: 'char:confirm', x: cBtnX, y: cBtnY, w: confirmW, h: cBtnH });
  drawPanel(ctx, cBtnX, cBtnY, confirmW, cBtnH, 23, cHov ? '#ffffff' : focusedChar.accentColor, '#ffffff', 2, false);
  ctx.font = `900 16px ${FONT_SANS}`;
  ctx.fillStyle = '#140d21';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('出发', cBtnX + confirmW / 2, cBtnY + cBtnH / 2 + 0.5);

  if (showKeyHints) {
    drawFooterHint(ctx, width, height, '方向键选择 · Space / Enter 出发 · Esc 返回');
  }
}

// ============================================================================
// Screen 3: REWARD (Flat, Equal-Tier Unique Talent Selection)
// ============================================================================

function renderRewardScreen(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  run: RunState,
  ui: UiState,
  time: number
): void {
  const palette = getBiomePalette(run.sectorIndex);
  const { portrait, mobile, tiny, showKeyHints } = getViewportMode(width, height, ui);
  drawMenuBackdrop(ctx, width, height, palette, time, 'normal');
  const muteRect = drawGlobalMutePill(ctx, width, ui, mobile);

  const cx = width / 2;
  const titleText = ui.rewardTitle ?? '星穹赐福';
  const subtitleText = ui.rewardSubtitle ?? '选一项带走';
  const showLoot =
    ui.lastStageSummary !== null &&
    !subtitleText.includes('祭坛') &&
    !titleText.includes('[DEV]');

  let headerBottomY = 0;

  if (mobile) {
    const headerX = 8;
    const headerY = 6;
    const headerW = muteRect.x - 14;
    const headerH = portrait ? (showLoot ? 68 : 48) : tiny ? 38 : 44;
    drawPanel(ctx, headerX, headerY, headerW, headerH, 12, 'rgba(16, 10, 32, 0.92)', '#5cf2ff', 1.8, false);

    if (portrait) {
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `900 17px ${FONT_SANS}`;
      ctx.fillStyle = '#ffffff';
      ctx.fillText(titleText, headerX + headerW / 2, headerY + 17, headerW - 20);
      ctx.font = `700 11px ${FONT_SANS}`;
      ctx.fillStyle = '#d8e9ff';
      ctx.fillText(subtitleText, headerX + headerW / 2, headerY + 35, headerW - 20);
      if (showLoot && ui.lastStageSummary) {
        const sum = ui.lastStageSummary;
        ctx.font = `800 10.5px ${FONT_SANS}`;
        ctx.fillStyle = '#ffeaa7';
        ctx.fillText(`本关收获 +${sum.diamondsEarned} 🪙 · 击杀 ${sum.kills}`, headerX + headerW / 2, headerY + 54, headerW - 20);
      }
    } else {
      const midY = headerY + headerH / 2;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.font = `900 ${tiny ? 15 : 17.5}px ${FONT_SANS}`;
      ctx.fillStyle = '#ffffff';
      ctx.fillText(`✦ ${titleText}`, headerX + 12, midY, headerW * 0.42);
      const tW = Math.min(headerW * 0.42, ctx.measureText(`✦ ${titleText}`).width);

      ctx.font = `700 ${tiny ? 10.5 : 12}px ${FONT_SANS}`;
      ctx.fillStyle = '#d8e9ff';
      const subX = headerX + 18 + tW;
      const lootReserve = showLoot && ui.lastStageSummary ? (tiny ? 136 : 162) : 12;
      ctx.fillText(subtitleText, subX, midY, Math.max(60, headerX + headerW - lootReserve - subX));

      if (showLoot && ui.lastStageSummary) {
        const sum = ui.lastStageSummary;
        const pillText = `+${sum.diamondsEarned} 🪙 · 击杀 ${sum.kills}`;
        ctx.font = `800 ${tiny ? 10 : 11}px ${FONT_SANS}`;
        const pillW = Math.min(lootReserve - 8, ctx.measureText(pillText).width + 20);
        const pillH = 22;
        const pillX = headerX + headerW - pillW - 8;
        drawPill(ctx, pillX, midY - pillH / 2, pillW, pillH, 'rgba(255, 209, 102, 0.16)', '#ffd166', 1.1);
        ctx.fillStyle = '#ffeaa7';
        ctx.textAlign = 'center';
        ctx.fillText(pillText, pillX + pillW / 2, midY + 0.5, pillW - 10);
      }
    }
    headerBottomY = headerY + headerH;
  } else {
    const headerW = Math.min(width - 48, 780);
    const headerH = showLoot ? 116 : 86;
    const headerX = cx - headerW / 2;
    const headerY = 24;

    drawPanel(ctx, headerX, headerY, headerW, headerH, 18, 'rgba(16, 10, 32, 0.92)', '#5cf2ff', 2, true);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `900 23px ${FONT_SANS}`;
    ctx.fillStyle = '#ffffff';
    const titleY = headerY + 30;
    ctx.fillText(titleText, cx, titleY, headerW - 80);

    const starPulse = 1 + 0.12 * Math.sin(time * 5.2);
    drawStarIcon(ctx, headerX + 34, titleY, 8.5 * starPulse, 3.8 * starPulse, 4, '#5cf2ff');
    drawStarIcon(ctx, headerX + headerW - 34, titleY, 8.5 * starPulse, 3.8 * starPulse, 4, '#5cf2ff');

    ctx.font = `700 12.5px ${FONT_SANS}`;
    ctx.fillStyle = '#d8e9ff';
    ctx.fillText(subtitleText, cx, headerY + 58, headerW - 44);

    if (showLoot && ui.lastStageSummary) {
      const sum = ui.lastStageSummary;
      const pillText = `本关收获 +${sum.diamondsEarned} 🪙  ·  击杀 ${sum.kills}`;
      ctx.font = `800 12px ${FONT_SANS}`;
      const pillW = Math.min(headerW - 48, Math.max(220, ctx.measureText(pillText).width + 36));
      const pillH = 24;
      const pillX = cx - pillW / 2;
      const pillY = headerY + 78;
      drawPill(ctx, pillX, pillY, pillW, pillH, 'rgba(255, 209, 102, 0.16)', '#ffd166', 1.3);
      ctx.fillStyle = '#ffeaa7';
      ctx.fillText(pillText, cx, pillY + pillH / 2 + 0.5, pillW - 16);
    }
    headerBottomY = headerY + headerH;
  }

  const choices = ui.rewardChoices;
  if (choices.length === 0) {
    const bw = 200;
    const bh = 46;
    const by = Math.floor(headerBottomY + (height - headerBottomY - bh) / 2);
    pushRect(ui, { id: 'reward:skip', x: Math.floor(cx - bw / 2), y: by, w: bw, h: bh });
    drawPanel(ctx, Math.floor(cx - bw / 2), by, bw, bh, bh / 2, '#5cf2ff', '#ffffff', 2, true);
    ctx.font = `900 16px ${FONT_SANS}`;
    ctx.fillStyle = '#140d21';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('继续前进', cx, by + bh / 2 + 0.5);
    if (showKeyHints) {
      drawFooterHint(ctx, width, height, '已集齐全部天赋 · Space 继续');
    }
    return;
  }

  const selIdx = clamp(ui.selectedIndex, 0, choices.length - 1);

  if (portrait) {
    // Portrait phone: 3 stacked horizontal wide cards
    const padX = 12;
    const gapY = 10;
    const topY = headerBottomY + 12;
    const availH = height - topY - 14;
    const cardW = width - padX * 2;
    const cardH = Math.min(184, Math.floor((availH - gapY * (choices.length - 1)) / choices.length));
    const totalH = cardH * choices.length + gapY * (choices.length - 1);
    const startY = topY + Math.max(0, Math.floor((availH - totalH) / 2));

    for (let i = 0; i < choices.length; i++) {
      const relic = choices[i];
      const y = startY + i * (cardH + gapY);
      const id = `reward:${i}`;
      pushRect(ui, { id, x: padX, y, w: cardW, h: cardH });
      const active = i === selIdx || ui.hoveredId === id;

      drawPanel(ctx, padX, y, cardW, cardH, 16, active ? 'rgba(26, 16, 48, 0.96)' : 'rgba(16, 10, 30, 0.88)', active ? '#ffffff' : relic.color, active ? 2.6 : 1.7, true);

      const iconR = 28;
      const iconCx = padX + 46;
      const iconCy = y + cardH / 2;
      ctx.beginPath();
      ctx.arc(iconCx, iconCy, iconR, 0, Math.PI * 2);
      ctx.fillStyle = `${relic.color}24`;
      ctx.fill();
      ctx.strokeStyle = relic.color;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.font = `900 26px ${FONT_SANS}`;
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(relic.icon, iconCx, iconCy + 1);

      const tx = padX + 86;
      const tw = cardW - 100;
      ctx.font = `900 17px ${FONT_SANS}`;
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(relic.name, tx, y + 14, tw - 76);

      ctx.font = `800 10px ${FONT_SANS}`;
      const tagW = Math.min(72, ctx.measureText(relic.tag).width + 14);
      drawPill(ctx, padX + cardW - tagW - 12, y + 14, tagW, 20, `${relic.color}26`, relic.color, 1.1);
      ctx.fillStyle = relic.color;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(relic.tag, padX + cardW - tagW / 2 - 12, y + 24.5, tagW - 6);

      ctx.font = `700 12.5px ${FONT_SANS}`;
      ctx.fillStyle = '#eae3f7';
      drawWrappedText(ctx, relic.desc, tx, y + 44, tw, 18, 'left', 4);
    }
    return;
  }

  // Horizontal 3-card layout (compact mobile landscape + spacious desktop)
  const padX = mobile ? 10 : 50;
  const cardGap = mobile ? (tiny ? 8 : 12) : 22;
  const cardW = mobile
    ? Math.floor((width - padX * 2 - cardGap * (choices.length - 1)) / choices.length)
    : clamp(Math.floor((width - padX * 2 - cardGap * 2) / 3), 232, 294);
  const botReserve = showKeyHints ? 48 : mobile ? 8 : 22;
  const topGap = mobile ? 8 : 26;
  const availCardsH = Math.max(180, height - headerBottomY - topGap - botReserve);
  const cardH = mobile ? Math.min(availCardsH, 286) : clamp(availCardsH, 248, 326);
  const totalW = cardW * choices.length + cardGap * (choices.length - 1);
  const startX = Math.floor(cx - totalW / 2);
  const cardY = Math.floor(headerBottomY + topGap + (availCardsH - cardH) * 0.5);

  for (let i = 0; i < choices.length; i++) {
    const relic = choices[i];
    const x = startX + i * (cardW + cardGap);
    const id = `reward:${i}`;
    pushRect(ui, { id, x, y: cardY, w: cardW, h: cardH });

    const isSelected = i === selIdx;
    const isHovered = ui.hoveredId === id;
    const active = isSelected || isHovered;
    const yOff = active ? (mobile ? -3 : -8) : 0;
    const top = cardY + yOff;

    drawPanel(
      ctx,
      x,
      top,
      cardW,
      cardH,
      mobile ? 14 : 18,
      active ? 'rgba(26, 16, 48, 0.96)' : 'rgba(16, 10, 30, 0.88)',
      active ? '#ffffff' : relic.color,
      active ? 2.8 : 1.7,
      true
    );

    const innerPad = mobile ? 10 : 16;

    // Top-left Category Tag Pill
    ctx.font = `800 ${mobile ? 10 : 11}px ${FONT_SANS}`;
    const tagH = mobile ? 19 : 22;
    const tagW = Math.min(cardW - innerPad * 2, Math.max(58, ctx.measureText(relic.tag).width + 14));
    drawPill(ctx, x + innerPad, top + innerPad, tagW, tagH, `${relic.color}26`, relic.color, 1.2);
    ctx.fillStyle = relic.color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(relic.tag, x + innerPad + tagW / 2, top + innerPad + tagH / 2 + 0.5, tagW - 8);

    // Emblem
    const iconR = mobile ? (tiny ? 22 : 26) : 36;
    const iconCy = top + innerPad + tagH + iconR + (mobile ? 8 : 22);
    ctx.beginPath();
    ctx.arc(x + cardW / 2, iconCy, iconR, 0, Math.PI * 2);
    ctx.fillStyle = `${relic.color}24`;
    ctx.fill();
    ctx.strokeStyle = relic.color;
    ctx.lineWidth = mobile ? 2 : 2.4;
    ctx.stroke();

    ctx.font = `900 ${mobile ? (tiny ? 21 : 25) : 32}px ${FONT_SANS}`;
    ctx.fillStyle = '#ffffff';
    ctx.fillText(relic.icon, x + cardW / 2, iconCy + 1);

    // Name
    const nameY = iconCy + iconR + (mobile ? 15 : 20);
    ctx.font = `900 ${mobile ? (tiny ? 14 : 16) : 19}px ${FONT_SANS}`;
    ctx.fillStyle = '#ffffff';
    ctx.fillText(relic.name, x + cardW / 2, nameY, cardW - innerPad * 2);

    // Divider
    const divY = nameY + (mobile ? 13 : 18);
    ctx.strokeStyle = `${relic.color}40`;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(x + innerPad + 8, divY);
    ctx.lineTo(x + cardW - innerPad - 8, divY);
    ctx.stroke();

    // Bottom CTA Pill
    const ctaH = mobile ? 26 : 28;
    const ctaY = top + cardH - ctaH - (mobile ? 9 : 12);
    if (active || ui.isTouchUi || mobile) {
      drawPill(
        ctx,
        x + innerPad + 4,
        ctaY,
        cardW - (innerPad + 4) * 2,
        ctaH,
        active ? relic.color : `${relic.color}28`,
        active ? '#ffffff' : relic.color,
        1.2
      );
      ctx.font = `900 ${mobile ? 11.5 : 12.5}px ${FONT_SANS}`;
      ctx.fillStyle = active ? '#140d21' : '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('选择', x + cardW / 2, ctaY + ctaH / 2 + 0.5);
    }

    // Description cleanly clamped above CTA
    const descY = divY + (mobile ? 7 : 12);
    const descAvailH = Math.max(18, ctaY - descY - 6);
    const lh = mobile ? (tiny ? 14.5 : 16) : 20;
    const maxLines = Math.max(1, Math.min(4, Math.floor(descAvailH / lh)));
    ctx.font = `700 ${mobile ? (tiny ? 10.5 : 11.5) : 13}px ${FONT_SANS}`;
    ctx.fillStyle = '#eae3f7';
    drawWrappedText(ctx, relic.desc, x + innerPad + 2, descY, cardW - (innerPad + 2) * 2, lh, 'left', maxLines);
  }

  if (showKeyHints) {
    drawFooterHint(ctx, width, height, '← / → 切换 · Space / Enter 选择');
  }
}

// ============================================================================
// Screen 4: SACRIFICE (Single-Option Randomized Dark Star Altar)
// ============================================================================

function renderSacrificeScreen(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  run: RunState,
  ui: UiState,
  time: number
): void {
  const { portrait, mobile, tiny, showKeyHints } = getViewportMode(width, height, ui);

  // Translucent crimson-violet cosmic backdrop over frozen in-stage world
  ctx.save();
  const scrim = ctx.createRadialGradient(
    width * 0.5,
    height * 0.45,
    Math.min(width, height) * 0.08,
    width * 0.5,
    height * 0.5,
    Math.max(width, height) * 0.78
  );
  scrim.addColorStop(0, 'rgba(48, 8, 42, 0.82)');
  scrim.addColorStop(0.62, 'rgba(20, 5, 30, 0.9)');
  scrim.addColorStop(1, 'rgba(9, 2, 16, 0.96)');
  ctx.fillStyle = scrim;
  ctx.fillRect(0, 0, width, height);

  ctx.save();
  ctx.translate(width / 2, height * 0.5);
  ctx.rotate(time * 0.14);
  ctx.strokeStyle = 'rgba(255, 71, 87, 0.18)';
  ctx.lineWidth = 2;
  ctx.setLineDash([12, 10]);
  ctx.beginPath();
  ctx.arc(0, 0, Math.min(width, height) * 0.44, 0, Math.PI * 2);
  ctx.stroke();

  ctx.rotate(-time * 0.26);
  ctx.strokeStyle = 'rgba(199, 125, 255, 0.16)';
  ctx.lineWidth = 1.6;
  ctx.setLineDash([6, 8]);
  ctx.beginPath();
  ctx.arc(0, 0, Math.min(width, height) * 0.34, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
  ctx.restore();

  const muteRect = drawGlobalMutePill(ctx, width, ui, mobile);
  const cx = width / 2;
  const choice: SacrificeChoice | undefined = ui.sacrificeChoices[0];

  const vitalsCompact = `♥${run.hp}/${run.maxHp}  🛡${run.shield}/${run.maxShield}  💧${Math.floor(run.mp)}/${run.maxMp}  🪙${run.diamonds}  ⚔${run.weapons.length}/2`;

  let headerBottomY = 0;
  if (mobile) {
    const hx = 8;
    const hy = 6;
    const hw = muteRect.x - 14;
    const hh = portrait ? 56 : tiny ? 34 : 40;
    drawPanel(ctx, hx, hy, hw, hh, 12, 'rgba(28, 8, 34, 0.94)', '#ff4757', 1.8, false);

    if (portrait) {
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `900 17px ${FONT_SANS}`;
      ctx.fillStyle = '#ffffff';
      ctx.fillText('星界献祭坛', hx + hw / 2, hy + 18, hw - 16);
      ctx.font = `800 10.5px ${FONT_SANS}`;
      ctx.fillStyle = '#ffeef4';
      ctx.fillText(vitalsCompact, hx + hw / 2, hy + 40, hw - 16);
    } else {
      const midY = hy + hh / 2;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.font = `900 ${tiny ? 14.5 : 16.5}px ${FONT_SANS}`;
      ctx.fillStyle = '#ffffff';
      ctx.fillText('星界献祭坛', hx + 12, midY);

      ctx.font = `800 ${tiny ? 10 : 11.5}px ${FONT_SANS}`;
      ctx.fillStyle = '#ffeef4';
      ctx.textAlign = 'right';
      ctx.fillText(vitalsCompact, hx + hw - 10, midY, Math.max(120, hw - 118));
    }
    headerBottomY = hy + hh;
  } else {
    const headerW = Math.min(width - 48, 780);
    const headerH = 98;
    const headerX = cx - headerW / 2;
    const headerY = 20;

    drawPanel(ctx, headerX, headerY, headerW, headerH, 18, 'rgba(28, 8, 34, 0.94)', '#ff4757', 2.2, true);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `900 23px ${FONT_SANS}`;
    ctx.fillStyle = '#ffffff';
    ctx.fillText('暗星祭坛', cx, headerY + 27);

    ctx.font = `700 12px ${FONT_SANS}`;
    ctx.fillStyle = '#ffb8d0';
    ctx.fillText('付出一点代价，换取虚空的馈赠', cx, headerY + 51, headerW - 36);

    const vitalsText = `第 ${formatStageCode(run.sectorIndex, run.stageIndex)} 关  ·  ♥ ${run.hp}/${run.maxHp}  ·  🛡 ${run.shield}/${run.maxShield}  ·  💧 ${Math.floor(run.mp)}/${run.maxMp}  ·  🪙 ${run.diamonds}  ·  持械 ${run.weapons.length}/2`;
    ctx.font = `800 11.5px ${FONT_SANS}`;
    const vPillW = Math.min(headerW - 36, Math.max(380, ctx.measureText(vitalsText).width + 30));
    drawPill(ctx, cx - vPillW / 2, headerY + 66, vPillW, 24, 'rgba(255, 71, 87, 0.14)', 'rgba(255, 159, 243, 0.52)', 1.2);
    ctx.fillStyle = '#ffeef4';
    ctx.fillText(vitalsText, cx, headerY + 78.5, vPillW - 14);
    headerBottomY = headerY + headerH;
  }

  // Footer Action Buttons Geometry
  const botReserve = showKeyHints ? 46 : mobile ? 8 : 20;
  const btnH = mobile ? (tiny ? 38 : 42) : 48;
  const btnY = Math.floor(height - botReserve - btnH);

  // Center Contract Card Geometry
  const cardTopGap = mobile ? 7 : 18;
  const cardBotGap = mobile ? 8 : 18;
  const availCardH = Math.max(150, btnY - cardBotGap - (headerBottomY + cardTopGap));
  const cardW = mobile
    ? Math.min(width - 20, 680)
    : clamp(width - 96, 480, 740);
  const cardH = mobile
    ? Math.min(availCardH, portrait ? 380 : 272)
    : clamp(availCardH, 240, 352);
  const cardX = Math.floor(cx - cardW / 2);
  const cardY = Math.floor(headerBottomY + cardTopGap + (availCardH - cardH) * 0.5);

  if (choice) {
    const pulse = 0.5 + 0.5 * Math.sin(time * 3.8);
    const rewardAccent =
      choice.rewardKind === 'gold_jackpot' || choice.rewardKind === 'forge_weapon'
        ? '#ffd166'
        : choice.rewardKind === 'talent_pick'
          ? '#c77dff'
          : choice.rewardKind === 'boost_hp_2'
            ? '#2ed573'
            : '#5cf2ff';

    drawPanel(
      ctx,
      cardX,
      cardY,
      cardW,
      cardH,
      mobile ? 16 : 22,
      choice.canAfford ? 'rgba(34, 10, 42, 0.96)' : 'rgba(22, 10, 28, 0.86)',
      choice.canAfford ? choice.color : 'rgba(255, 107, 129, 0.45)',
      choice.canAfford ? 2.4 + pulse * 0.5 : 1.7,
      choice.canAfford
    );

    ctx.save();
    ctx.strokeStyle = choice.canAfford ? 'rgba(255, 159, 243, 0.28)' : 'rgba(255, 255, 255, 0.08)';
    ctx.lineWidth = 1.2;
    roundRectPath(ctx, cardX + 7, cardY + 7, cardW - 14, cardH - 14, mobile ? 11 : 15);
    ctx.stroke();
    ctx.restore();

    let bannerY = cardY;
    if (mobile && !portrait) {
      // Inline Emblem + Title Row (saves huge vertical space on phone landscape)
      const headY = cardY + (tiny ? 24 : 28);
      const embR = tiny ? 15 : 18;
      ctx.font = `900 ${tiny ? 16.5 : 19}px ${FONT_SANS}`;
      const titleStr = `「 ${choice.title} 」`;
      const titleW = Math.min(cardW - 84, ctx.measureText(titleStr).width);
      const groupW = embR * 2 + 10 + titleW;
      const embCx = cx - groupW / 2 + embR;

      ctx.beginPath();
      ctx.arc(embCx, headY, embR, 0, Math.PI * 2);
      ctx.fillStyle = choice.canAfford ? `${choice.color}2b` : 'rgba(255, 255, 255, 0.05)';
      ctx.fill();
      ctx.strokeStyle = choice.canAfford ? choice.color : 'rgba(255, 255, 255, 0.24)';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.font = `900 ${tiny ? 15 : 18}px ${FONT_SANS}`;
      ctx.fillStyle = choice.canAfford ? '#ffffff' : 'rgba(255, 255, 255, 0.45)';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(choice.icon, embCx, headY + 1);

      ctx.font = `900 ${tiny ? 16.5 : 19}px ${FONT_SANS}`;
      ctx.fillStyle = choice.canAfford ? '#ffffff' : 'rgba(255, 255, 255, 0.56)';
      ctx.textAlign = 'left';
      ctx.fillText(titleStr, embCx + embR + 10, headY + 1, titleW);

      bannerY = headY + embR + (tiny ? 8 : 12);
    } else {
      // Stacked Emblem + Title (Desktop & Portrait)
      const emblemR = portrait ? 26 : 30;
      const emblemCy = cardY + (portrait ? 44 : 50);
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, emblemCy, emblemR + 5, 0, Math.PI * 2);
      ctx.strokeStyle = choice.canAfford ? `${choice.color}66` : 'rgba(255, 255, 255, 0.14)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([5, 5]);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.arc(cx, emblemCy, emblemR, 0, Math.PI * 2);
      ctx.fillStyle = choice.canAfford ? `${choice.color}2b` : 'rgba(255, 255, 255, 0.05)';
      ctx.fill();
      ctx.strokeStyle = choice.canAfford ? choice.color : 'rgba(255, 255, 255, 0.24)';
      ctx.lineWidth = 2.4;
      ctx.stroke();
      ctx.restore();

      ctx.font = `900 ${portrait ? 24 : 28}px ${FONT_SANS}`;
      ctx.fillStyle = choice.canAfford ? '#ffffff' : 'rgba(255, 255, 255, 0.45)';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(choice.icon, cx, emblemCy + 2);

      ctx.font = `900 ${portrait ? 20 : 23}px ${FONT_SANS}`;
      ctx.fillStyle = choice.canAfford ? '#ffffff' : 'rgba(255, 255, 255, 0.56)';
      ctx.fillText(`「 ${choice.title} 」`, cx, cardY + (portrait ? 94 : 102), cardW - 36);
      bannerY = cardY + (portrait ? 116 : 124);
    }

    // Side-by-Side Cost -> Reward Banner
    const bannerH = mobile ? (tiny ? 58 : 66) : 74;
    const arrowW = mobile ? 32 : 48;
    const sidePad = mobile ? 14 : 28;
    const halfBoxW = (cardW - sidePad * 2 - arrowW) / 2;
    const costBoxX = cardX + sidePad;
    const rewardBoxX = costBoxX + halfBoxW + arrowW;

    // Left Box: 代价
    roundRectPath(ctx, costBoxX, bannerY, halfBoxW, bannerH, 12);
    ctx.fillStyle = 'rgba(255, 56, 86, 0.2)';
    ctx.fill();
    ctx.strokeStyle = choice.canAfford ? '#ff4757' : 'rgba(255, 71, 87, 0.5)';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    const tagW = mobile ? 56 : 88;
    const tagH = mobile ? 17 : 20;
    drawPill(ctx, costBoxX + halfBoxW / 2 - tagW / 2, bannerY + 7, tagW, tagH, 'rgba(255, 56, 86, 0.34)', '#ff6b81', 1);
    ctx.font = `800 ${mobile ? 9.5 : 10.5}px ${FONT_SANS}`;
    ctx.fillStyle = '#ffd1dc';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('代价', costBoxX + halfBoxW / 2, bannerY + 7 + tagH / 2 + 0.5);

    ctx.font = `900 ${mobile ? (tiny ? 13 : 14.5) : 16}px ${FONT_SANS}`;
    ctx.fillStyle = '#ff9eb5';
    ctx.fillText(choice.costText, costBoxX + halfBoxW / 2, bannerY + bannerH * 0.68, halfBoxW - 14);

    // Arrow
    ctx.font = `900 ${mobile ? 20 : 26}px ${FONT_SANS}`;
    ctx.fillStyle = choice.canAfford ? '#ffd166' : 'rgba(255, 255, 255, 0.35)';
    ctx.fillText('➔', cx, bannerY + bannerH / 2 + 1);

    // Right Box: 馈赠
    roundRectPath(ctx, rewardBoxX, bannerY, halfBoxW, bannerH, 12);
    ctx.fillStyle = `${rewardAccent}1f`;
    ctx.fill();
    ctx.strokeStyle = choice.canAfford ? rewardAccent : 'rgba(255, 255, 255, 0.2)';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    drawPill(ctx, rewardBoxX + halfBoxW / 2 - tagW / 2, bannerY + 7, tagW, tagH, `${rewardAccent}30`, rewardAccent, 1);
    ctx.font = `800 ${mobile ? 9.5 : 10.5}px ${FONT_SANS}`;
    ctx.fillStyle = '#ffffff';
    ctx.fillText('回馈', rewardBoxX + halfBoxW / 2, bannerY + 7 + tagH / 2 + 0.5);

    ctx.font = `900 ${mobile ? (tiny ? 13 : 14.5) : 16}px ${FONT_SANS}`;
    ctx.fillStyle = choice.canAfford ? rewardAccent : 'rgba(255, 255, 255, 0.45)';
    ctx.fillText(choice.rewardText, rewardBoxX + halfBoxW / 2, bannerY + bannerH * 0.68, halfBoxW - 14);

    // Unaffordable Warning Banner (reserved at card bottom if needed)
    const warnH = !choice.canAfford ? (mobile ? 24 : 30) : 0;
    const warnY = cardY + cardH - warnH - (mobile ? 10 : 16);
    if (!choice.canAfford) {
      const warnW = Math.min(cardW - 36, 460);
      drawPill(ctx, cx - warnW / 2, warnY, warnW, warnH, 'rgba(255, 56, 86, 0.24)', '#ff6b81', 1.3);
      ctx.font = `800 ${mobile ? 10.5 : 12}px ${FONT_SANS}`;
      ctx.fillStyle = '#ffb8c6';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(choice.disabledReason ?? '条件不足，稍后再来', cx, warnY + warnH / 2 + 0.5, warnW - 16);
    }

    // Description safely fitted between banner and bottom/warning
    const descY = bannerY + bannerH + (mobile ? 8 : 18);
    const descBottomLimit = !choice.canAfford ? warnY - 5 : cardY + cardH - (mobile ? 10 : 16);
    const descAvailH = Math.max(16, descBottomLimit - descY);
    const descLH = mobile ? (tiny ? 15 : 17) : 21;
    const descMaxLines = Math.max(1, Math.min(3, Math.floor(descAvailH / descLH)));
    ctx.font = `700 ${mobile ? (tiny ? 11 : 12) : 13.5}px ${FONT_SANS}`;
    ctx.fillStyle = choice.canAfford ? '#f2e8fc' : 'rgba(242, 232, 252, 0.56)';
    drawWrappedText(ctx, choice.desc, cx, descY, cardW - (mobile ? 32 : 68), descLH, 'center', descMaxLines);
  }

  // Two Side-by-Side Action Buttons: [接受献祭] & [转身离开]
  const btnGap = mobile ? 12 : 22;
  const btnW = mobile
    ? Math.floor((cardW - btnGap) / 2)
    : clamp(Math.floor((cardW - btnGap) / 2), 210, 290);
  const acceptX = Math.floor(cx - btnW - btnGap / 2);
  const leaveX = Math.floor(cx + btnGap / 2);

  const canAfford = Boolean(choice?.canAfford);
  const acceptId = 'sacrifice:0';
  const leaveId = 'sacrifice:leave';
  pushRect(ui, { id: acceptId, x: acceptX, y: btnY, w: btnW, h: btnH });
  pushRect(ui, { id: leaveId, x: leaveX, y: btnY, w: btnW, h: btnH });

  const acceptActive = (showKeyHints && ui.selectedIndex === 0) || ui.hoveredId === acceptId;
  const leaveActive = (showKeyHints && ui.selectedIndex === 1) || ui.hoveredId === leaveId;

  drawPanel(
    ctx,
    acceptX,
    btnY,
    btnW,
    btnH,
    btnH / 2,
    !canAfford
      ? 'rgba(30, 14, 34, 0.65)'
      : acceptActive
        ? choice?.color ?? '#ff4757'
        : 'rgba(66, 14, 42, 0.92)',
    !canAfford
      ? acceptActive
        ? 'rgba(255, 107, 129, 0.6)'
        : 'rgba(255, 255, 255, 0.16)'
      : acceptActive
        ? '#ffffff'
        : choice?.color ?? '#ff4757',
    acceptActive ? 2.4 : 1.7,
    canAfford && acceptActive
  );
  ctx.font = `900 ${mobile ? 13.5 : 15}px ${FONT_SANS}`;
  ctx.fillStyle = !canAfford
    ? 'rgba(255, 184, 198, 0.48)'
    : acceptActive
      ? '#140d21'
      : '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(canAfford ? '接受献祭' : '条件不足', acceptX + btnW / 2, btnY + btnH / 2 + 0.5);

  drawPanel(
    ctx,
    leaveX,
    btnY,
    btnW,
    btnH,
    btnH / 2,
    leaveActive ? '#ff9ff3' : 'rgba(22, 11, 34, 0.92)',
    leaveActive ? '#ffffff' : 'rgba(255, 159, 243, 0.55)',
    leaveActive ? 2.4 : 1.6,
    false
  );
  ctx.font = `900 ${mobile ? 13.5 : 15}px ${FONT_SANS}`;
  ctx.fillStyle = leaveActive ? '#140d21' : '#ffffff';
  ctx.fillText('转身离开', leaveX + btnW / 2, btnY + btnH / 2 + 0.5);

  if (showKeyHints) {
    drawFooterHint(ctx, width, height, '← / → 切换 · Enter 确认 · Esc 离开');
  }
}

// ============================================================================
// Screen 5: SHOP (Finite Randomized Interstellar Merchant — NO Star Core Mods)
// ============================================================================

function drawShopItemCard(
  ctx: CanvasRenderingContext2D,
  item: ShopItem,
  itemIdx: number,
  run: RunState,
  ui: UiState,
  x: number,
  y: number,
  w: number,
  h: number,
  compact = false
): void {
  const id = `shop_item:${itemIdx}`;
  pushRect(ui, { id, x, y, w, h });

  const isSelected = ui.selectedIndex === itemIdx;
  const isHovered = ui.hoveredId === id;
  const active = isSelected || isHovered;
  const canAfford = run.diamonds >= item.price;
  const activeWeapon = run.weapons[run.activeWeaponIdx];
  const buyable = !item.sold && canAfford;
  const yOff = active && !item.sold ? (compact ? -2 : -6) : 0;
  const top = y + yOff;
  const pad = compact ? 8 : 14;

  drawPanel(
    ctx,
    x,
    top,
    w,
    h,
    compact ? 12 : 16,
    item.sold
      ? 'rgba(14, 10, 24, 0.52)'
      : active
        ? 'rgba(30, 18, 56, 0.97)'
        : 'rgba(18, 11, 34, 0.9)',
    item.sold
      ? 'rgba(255, 255, 255, 0.12)'
      : active
        ? '#ffffff'
        : item.color,
    active ? 2.5 : 1.5,
    active && !item.sold
  );

  // Sold overlay badge
  if (item.sold) {
    ctx.font = `900 ${compact ? 15 : 18}px ${FONT_SANS}`;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.36)';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('已售罄', x + w / 2, top + h / 2);
    return;
  }

  // Top row: Tag pill + Price pill
  const topPillH = compact ? 18 : 22;
  const priceTxt = `🪙${item.price}`;
  ctx.font = `900 ${compact ? 10.5 : 13}px ${FONT_DISPLAY}`;
  const priceW = Math.min(w * 0.44, Math.max(compact ? 44 : 62, ctx.measureText(priceTxt).width + (compact ? 10 : 16)));
  drawPill(
    ctx,
    x + w - priceW - pad,
    top + pad,
    priceW,
    topPillH,
    canAfford ? 'rgba(255, 209, 102, 0.2)' : 'rgba(255, 71, 87, 0.24)',
    canAfford ? '#ffd166' : '#ff4757',
    1.2
  );
  ctx.fillStyle = canAfford ? '#ffeaa7' : '#ff9eb5';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(priceTxt, x + w - priceW / 2 - pad, top + pad + topPillH / 2 + 0.5, priceW - 6);

  ctx.font = `800 ${compact ? 9 : 10.5}px ${FONT_SANS}`;
  const tagLabel =
    item.shelf === 'weapon' && item.weapon
      ? compact
        ? `${item.tag}`
        : `${item.tag}·${CATEGORY_LABEL[getWeaponDef(item.weapon.weaponId).category]}`
      : item.tag;
  const maxTagW = Math.max(38, w - pad * 2 - priceW - 6);
  const tagW = Math.min(maxTagW, Math.max(compact ? 38 : 54, ctx.measureText(tagLabel).width + (compact ? 10 : 16)));
  drawPill(ctx, x + pad, top + pad, tagW, topPillH, `${item.color}26`, item.color, 1.1);
  ctx.fillStyle = item.color;
  ctx.fillText(tagLabel, x + pad + tagW / 2, top + pad + topPillH / 2 + 0.5, tagW - 6);

  // Reserve bottom CTA pill first so body text never collides with it
  const ctaH = compact ? 24 : 26;
  const ctaY = top + h - ctaH - (compact ? 7 : 12);
  drawPill(
    ctx,
    x + pad + 2,
    ctaY,
    w - (pad + 2) * 2,
    ctaH,
    !buyable
      ? 'rgba(255, 71, 87, 0.16)'
      : active
        ? item.color
        : `${item.color}26`,
    !buyable ? 'rgba(255, 107, 129, 0.45)' : active ? '#ffffff' : item.color,
    1.25
  );
  ctx.font = `900 ${compact ? 11 : 11.5}px ${FONT_SANS}`;
  ctx.fillStyle = !buyable ? '#ff9eb5' : active ? '#140d21' : '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(buyable ? '购买' : '金币不足', x + w / 2, ctaY + ctaH / 2 + 0.5);

  let bodyY = top + pad + topPillH + (compact ? 6 : 12);

  if (item.shelf === 'weapon' && item.weapon) {
    // Weapon Title
    ctx.font = `900 ${compact ? 13 : 17}px ${FONT_SANS}`;
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(`${item.icon} ${item.name}`, x + pad, bodyY, w - pad * 2);
    bodyY += compact ? 20 : 28;

    const wd = getWeaponDef(item.weapon.weaponId);
    const dmg = getWeaponDamage(item.weapon);
    const rate = getWeaponFireRate(item.weapon, run);
    const critPct = Math.round(getWeaponCritChance(item.weapon, run) * 100);
    const mp = getEffectiveMpCost(item.weapon);

    const currDmg = activeWeapon ? getWeaponDamage(activeWeapon) : dmg;
    const currRate = activeWeapon ? getWeaponFireRate(activeWeapon, run) : rate;
    const currCritPct = activeWeapon
      ? Math.round(getWeaponCritChance(activeWeapon, run) * 100)
      : critPct;
    const currMp = activeWeapon ? getEffectiveMpCost(activeWeapon) : mp;

    const dmgDiff = dmg - currDmg;
    const rateDiff = Number((rate - currRate).toFixed(1));
    const critDiff = critPct - currCritPct;
    const mpDiff = mp - currMp;

    const boxX = x + pad;
    const boxW = w - pad * 2;
    const boxH = compact ? 38 : 48;
    roundRectPath(ctx, boxX, bodyY, boxW, boxH, 8);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.lineWidth = 1;
    ctx.stroke();

    const halfW = boxW / 2;
    const drawStatCell = (
      cellX: number,
      cellY: number,
      maxW: number,
      baseText: string,
      baseColor: string,
      deltaText: string,
      deltaColor: string
    ) => {
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.font = `800 ${compact ? 9.5 : 11.5}px ${FONT_SANS}`;
      ctx.fillStyle = baseColor;
      const showDelta = deltaText && (!compact || maxW >= 68);
      ctx.fillText(baseText, cellX, cellY, showDelta ? maxW - (compact ? 24 : 40) : maxW);
      if (showDelta) {
        const bw = Math.min(ctx.measureText(baseText).width, maxW - (compact ? 24 : 40));
        ctx.font = `800 ${compact ? 8.5 : 10}px ${FONT_SANS}`;
        ctx.fillStyle = deltaColor;
        ctx.fillText(deltaText, cellX + bw + 3, cellY, Math.max(20, maxW - bw - 3));
      }
    };

    const row1Y = bodyY + boxH * 0.29;
    const row2Y = bodyY + boxH * 0.72;
    const cellPad = compact ? 5 : 8;
    const cellW = halfW - cellPad * 1.4;

    drawStatCell(
      boxX + cellPad,
      row1Y,
      cellW,
      `攻${dmg}`,
      '#ffffff',
      dmgDiff !== 0 ? (dmgDiff > 0 ? `▲+${dmgDiff}` : `▼${dmgDiff}`) : '',
      dmgDiff > 0 ? '#2ed573' : '#ff6b81'
    );
    drawStatCell(
      boxX + halfW + 2,
      row1Y,
      cellW,
      `速${rate.toFixed(1)}`,
      '#e8f7ff',
      Math.abs(rateDiff) >= 0.05
        ? rateDiff > 0
          ? `▲+${rateDiff.toFixed(1)}`
          : `▼${rateDiff.toFixed(1)}`
        : '',
      rateDiff > 0 ? '#2ed573' : '#ff6b81'
    );
    drawStatCell(
      boxX + cellPad,
      row2Y,
      cellW,
      `暴${critPct}%`,
      '#ffeaa7',
      critDiff !== 0 ? (critDiff > 0 ? `▲+${critDiff}%` : `▼${critDiff}%`) : '',
      critDiff > 0 ? '#2ed573' : '#ff6b81'
    );
    const mpLabel = mp === 0 ? '0蓝' : wd.continuous ? `${mp}蓝/s` : `${mp}蓝`;
    drawStatCell(
      boxX + halfW + 2,
      row2Y,
      cellW,
      mpLabel,
      mp === 0 ? '#7bed9f' : '#74f2ff',
      mpDiff !== 0 ? (mpDiff < 0 ? `▼${mpDiff}` : `▲+${mpDiff}`) : '',
      mpDiff < 0 ? '#2ed573' : '#ff6b81'
    );

    bodyY += boxH + (compact ? 6 : 10);

    if (item.weapon.mods.length > 0 && bodyY + 14 < ctaY - 4) {
      ctx.font = `800 ${compact ? 9.5 : 11}px ${FONT_SANS}`;
      ctx.fillStyle = '#a8f9ff';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      const modTxt = item.weapon.mods
        .map((m) => `${STAR_CORE_MODS[m].icon}${STAR_CORE_MODS[m].name}`)
        .join(' ');
      ctx.fillText(`星核: ${modTxt}`, x + pad, bodyY, w - pad * 2);
      bodyY += compact ? 14 : 18;
    }

    const remainH = ctaY - 5 - bodyY;
    if (remainH >= 13) {
      const lh = compact ? 13.5 : 16;
      const maxL = Math.max(1, Math.min(compact ? 3 : 2, Math.floor(remainH / lh)));
      ctx.font = `700 ${compact ? 10 : 11.5}px ${FONT_SANS}`;
      ctx.fillStyle = '#ffeaa7';
      const synH = drawWrappedText(ctx, item.desc, x + pad, bodyY, w - pad * 2, lh, 'left', maxL);
      bodyY += synH + 4;

      if (item.subText && ctaY - 5 - bodyY >= 14) {
        const subMaxL = Math.max(1, Math.min(2, Math.floor((ctaY - 5 - bodyY) / (compact ? 13 : 15))));
        ctx.font = `700 ${compact ? 9.5 : 11}px ${FONT_SANS}`;
        ctx.fillStyle = '#d8d0ee';
        drawWrappedText(ctx, item.subText, x + pad, bodyY, w - pad * 2, compact ? 13 : 15, 'left', subMaxL);
      }
    }
  } else {
    // Supply Card
    const iconR = compact ? Math.min(21, Math.max(15, h * 0.095)) : 30;
    const iconCy = bodyY + iconR + (compact ? 4 : 12);
    ctx.beginPath();
    ctx.arc(x + w / 2, iconCy, iconR, 0, Math.PI * 2);
    ctx.fillStyle = `${item.color}22`;
    ctx.fill();
    ctx.strokeStyle = item.color;
    ctx.lineWidth = compact ? 1.8 : 2.2;
    ctx.stroke();

    ctx.font = `900 ${compact ? Math.round(iconR * 0.95) : 28}px ${FONT_SANS}`;
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(item.icon, x + w / 2, iconCy + 1);

    const nameY = iconCy + iconR + (compact ? 14 : 20);
    ctx.font = `900 ${compact ? 13.5 : 18}px ${FONT_SANS}`;
    ctx.fillStyle = '#ffffff';
    ctx.fillText(item.name, x + w / 2, nameY, w - pad * 2);

    const divY = nameY + (compact ? 12 : 18);
    ctx.strokeStyle = `${item.color}44`;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(x + pad + 8, divY);
    ctx.lineTo(x + w - pad - 8, divY);
    ctx.stroke();

    const liveSubText =
      item.supplyKind === 'heal'
        ? `生命 ${run.hp}/${run.maxHp}`
        : item.supplyKind === 'mp_refill'
          ? `蓝量 ${Math.floor(run.mp)}/${run.maxMp}`
          : item.supplyKind === 'max_shield'
            ? `护盾上限 ${run.maxShield}`
            : item.supplyKind === 'max_mp'
              ? `蓝量上限 ${run.maxMp}`
              : item.supplyKind === 'max_hp'
                ? `生命上限 ${run.maxHp}`
                : item.subText ?? '';

    const subReserve = liveSubText ? (compact ? 16 : 22) : 0;
    if (liveSubText) {
      ctx.font = `800 ${compact ? 10 : 11.5}px ${FONT_SANS}`;
      ctx.fillStyle = item.color;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillText(liveSubText, x + w / 2, ctaY - 5, w - pad * 2);
    }

    const descY = divY + (compact ? 6 : 12);
    const descAvailH = Math.max(14, ctaY - subReserve - 6 - descY);
    const lh = compact ? 14 : 18;
    const maxL = Math.max(1, Math.min(3, Math.floor(descAvailH / lh)));
    ctx.font = `700 ${compact ? 10.5 : 12.5}px ${FONT_SANS}`;
    ctx.fillStyle = '#ebe4f7';
    drawWrappedText(ctx, item.desc, x + pad + 2, descY, w - (pad + 2) * 2, lh, 'left', maxL);
  }
}

function renderShopScreen(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  run: RunState,
  ui: UiState,
  _time: number
): void {
  const { portrait, mobile, tiny, showKeyHints } = getViewportMode(width, height, ui);

  // Translucent dark cosmic scrim over the live planetary stage behind
  ctx.fillStyle = 'rgba(10, 6, 26, 0.86)';
  ctx.fillRect(0, 0, width, height);
  const muteRect = drawGlobalMutePill(ctx, width, ui, mobile);

  const margin = mobile ? 8 : 18;
  const contentW = width - margin * 2;
  const activeWeapon = run.weapons[run.activeWeaponIdx] ?? run.weapons[0];

  let showcaseTopY = 0;

  if (mobile && !portrait) {
    // =======================================================================
    // MOBILE LANDSCAPE TOP BAR: Title + Gold + Vitals + Equipped Pills + Swap
    // =======================================================================
    const topBarY = 6;
    const topBarH = tiny ? 36 : 40;
    const topBarW = muteRect.x - margin - 6;
    drawPanel(ctx, margin, topBarY, topBarW, topBarH, 11, 'rgba(16, 10, 32, 0.94)', '#55efc4', 1.6, false);

    const midY = topBarY + topBarH / 2;
    const pillH = Math.min(topBarH - 8, 28);
    const pillY = topBarY + (topBarH - pillH) / 2;

    // Right side inside top bar: Weapon Slot Pills + Swap button
    const swapW = 34;
    const swapX = margin + topBarW - swapW - 5;
    const slotW = clamp(Math.floor((topBarW * 0.46 - swapW - 14) / 2), 78, 146);
    const slotGap = 4;
    const slotsStartX = swapX - slotW * 2 - slotGap - 5;

    for (let i = 0; i < 2; i++) {
      const wx = slotsStartX + i * (slotW + slotGap);
      const inst = run.weapons[i];
      const isAct = i === run.activeWeaponIdx && inst !== undefined;
      const slotId = `shop_weapon_slot:${i}`;
      if (inst) {
        pushRect(ui, { id: slotId, x: wx, y: pillY, w: slotW, h: pillH });
      }
      const hov = ui.hoveredId === slotId;

      if (inst) {
        const wd = getWeaponDef(inst.weaponId);
        const rar = RARITY_META[inst.rarity];
        drawPill(
          ctx,
          wx,
          pillY,
          slotW,
          pillH,
          isAct ? `${rar.color}2e` : 'rgba(255, 255, 255, 0.06)',
          isAct ? rar.color : hov ? '#ffffff' : 'rgba(255, 255, 255, 0.22)',
          isAct ? 1.8 : 1.1
        );
        ctx.font = `800 ${tiny ? 9.5 : 10.5}px ${FONT_SANS}`;
        ctx.fillStyle = isAct ? '#ffffff' : rar.color;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(isAct ? `★${wd.name}` : wd.name, wx + slotW / 2, midY + 0.5, slotW - 8);
      } else {
        drawPill(ctx, wx, pillY, slotW, pillH, 'rgba(16, 10, 30, 0.45)', 'rgba(255, 255, 255, 0.14)', 1);
        ctx.font = `700 9.5px ${FONT_SANS}`;
        ctx.fillStyle = 'rgba(255, 255, 255, 0.34)';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('空槽', wx + slotW / 2, midY + 0.5);
      }
    }

    pushRect(ui, { id: 'shop_swap_weapon', x: swapX, y: pillY, w: swapW, h: pillH });
    const swapHov = ui.hoveredId === 'shop_swap_weapon';
    drawPill(
      ctx,
      swapX,
      pillY,
      swapW,
      pillH,
      run.weapons.length > 1
        ? swapHov
          ? 'rgba(255, 209, 102, 0.34)'
          : 'rgba(255, 209, 102, 0.16)'
        : 'rgba(255, 255, 255, 0.05)',
      run.weapons.length > 1 ? '#ffd166' : 'rgba(255, 255, 255, 0.18)',
      1.3
    );
    ctx.font = `900 13px ${FONT_SANS}`;
    ctx.fillStyle = run.weapons.length > 1 ? '#ffd166' : 'rgba(255, 255, 255, 0.35)';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('⇄', swapX + swapW / 2, midY + 0.5);

    // Left side inside top bar: Title + Gold Coin Pill + Compact Vitals
    let lx = margin + 9;
    const leftLimit = slotsStartX - 6;
    ctx.font = `900 ${tiny ? 13.5 : 15}px ${FONT_SANS}`;
    ctx.fillStyle = '#55efc4';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const shopTitle = '星际商船';
    ctx.fillText(shopTitle, lx, midY + 0.5);
    lx += ctx.measureText(shopTitle).width + 8;

    // Gold pill
    const goldTxt = `🪙 ${run.diamonds}`;
    ctx.font = `900 ${tiny ? 11.5 : 12.5}px ${FONT_DISPLAY}`;
    const goldW = Math.max(48, ctx.measureText(goldTxt).width + 14);
    drawPill(ctx, lx, midY - 11, goldW, 22, 'rgba(255, 209, 102, 0.18)', '#ffd166', 1.2);
    ctx.fillStyle = '#ffeaa7';
    ctx.textAlign = 'center';
    ctx.fillText(goldTxt, lx + goldW / 2, midY + 0.5);
    lx += goldW + 8;

    if (leftLimit - lx >= 64) {
      ctx.font = `800 ${tiny ? 9.5 : 10.5}px ${FONT_DISPLAY}`;
      ctx.fillStyle = '#dfe6ff';
      ctx.textAlign = 'left';
      ctx.fillText(`♥${run.hp}/${run.maxHp} 🛡${run.shield}/${run.maxShield} 💧${Math.floor(run.mp)}`, lx, midY + 0.5, leftLimit - lx);
    }

    showcaseTopY = topBarY + topBarH + 6;
  } else if (portrait) {
    // Portrait phone: Two-row top header
    const row1Y = 6;
    const row1H = 34;
    const row1W = muteRect.x - margin - 6;
    drawPanel(ctx, margin, row1Y, row1W, row1H, 10, 'rgba(16, 10, 32, 0.94)', '#55efc4', 1.5, false);
    ctx.font = `900 15px ${FONT_SANS}`;
    ctx.fillStyle = '#55efc4';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('星际商船', margin + 10, row1Y + row1H / 2 + 0.5);

    ctx.font = `900 12px ${FONT_DISPLAY}`;
    ctx.fillStyle = '#ffd166';
    ctx.textAlign = 'right';
    ctx.fillText(`🪙${run.diamonds}  ♥${run.hp}/${run.maxHp}  🛡${run.shield}/${run.maxShield}`, margin + row1W - 10, row1Y + row1H / 2 + 0.5, row1W - 84);

    // Row 2: Equipped Weapon Slots + Swap button
    const row2Y = row1Y + row1H + 6;
    const row2H = 34;
    const swapW = 54;
    const slotW = Math.floor((contentW - swapW - 12) / 2);
    for (let i = 0; i < 2; i++) {
      const wx = margin + i * (slotW + 6);
      const inst = run.weapons[i];
      const isAct = i === run.activeWeaponIdx && inst !== undefined;
      const slotId = `shop_weapon_slot:${i}`;
      if (inst) pushRect(ui, { id: slotId, x: wx, y: row2Y, w: slotW, h: row2H });
      if (inst) {
        const wd = getWeaponDef(inst.weaponId);
        const rar = RARITY_META[inst.rarity];
        drawPanel(ctx, wx, row2Y, slotW, row2H, 9, isAct ? `${rar.color}28` : 'rgba(20, 14, 38, 0.8)', isAct ? rar.color : 'rgba(255,255,255,0.2)', isAct ? 1.8 : 1.1, false);
        ctx.font = `800 11px ${FONT_SANS}`;
        ctx.fillStyle = isAct ? '#ffffff' : rar.color;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(isAct ? `★ ${wd.name}` : wd.name, wx + slotW / 2, row2Y + row2H / 2 + 0.5, slotW - 10);
      } else {
        drawPanel(ctx, wx, row2Y, slotW, row2H, 9, 'rgba(16, 10, 30, 0.5)', 'rgba(255,255,255,0.14)', 1, false);
        ctx.font = `700 10.5px ${FONT_SANS}`;
        ctx.fillStyle = 'rgba(255,255,255,0.36)';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('空武器槽', wx + slotW / 2, row2Y + row2H / 2 + 0.5);
      }
    }
    const swapX = margin + contentW - swapW;
    pushRect(ui, { id: 'shop_swap_weapon', x: swapX, y: row2Y, w: swapW, h: row2H });
    drawPanel(ctx, swapX, row2Y, swapW, row2H, 9, run.weapons.length > 1 ? 'rgba(255,209,102,0.18)' : 'rgba(255,255,255,0.06)', run.weapons.length > 1 ? '#ffd166' : 'rgba(255,255,255,0.18)', 1.3, false);
    ctx.font = `900 12px ${FONT_SANS}`;
    ctx.fillStyle = run.weapons.length > 1 ? '#ffd166' : 'rgba(255,255,255,0.35)';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('⇄ 切换', swapX + swapW / 2, row2Y + row2H / 2 + 0.5);

    showcaseTopY = row2Y + row2H + 8;
  } else {
    // =======================================================================
    // DESKTOP TOP BAR
    // =======================================================================
    const topH = 78;
    drawPanel(ctx, margin, 12, contentW - 106, topH, 14, 'rgba(16, 10, 32, 0.92)', '#55efc4', 1.8, true);

    const swapBtnW = 114;
    const slotW = clamp((contentW - 106 - 370 - swapBtnW) / 2, 148, 220);
    const swapBtnX = margin + contentW - 106 - swapBtnW - 10;
    const slotsStartX = swapBtnX - slotW * 2 - 16;
    const leftMaxW = Math.max(200, slotsStartX - margin - 24);

    ctx.font = `900 18px ${FONT_SANS}`;
    ctx.fillStyle = '#55efc4';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText('星际商船', margin + 14, 18);

    ctx.font = `700 11px ${FONT_SANS}`;
    ctx.fillStyle = 'rgba(255, 234, 167, 0.88)';
    ctx.fillText('顺路挑点趁手的补给与武装', margin + 14, 40, leftMaxW);

    let sx = margin + 14;
    const svY = 67;
    ctx.font = `900 13px ${FONT_DISPLAY}`;
    ctx.textBaseline = 'middle';
    drawGoldCoinIcon(ctx, sx + 7, svY, 14);
    ctx.fillStyle = '#ffd166';
    ctx.fillText(`${run.diamonds}`, sx + 20, svY);
    sx += 68;

    drawHeart(ctx, sx, svY, 13, true);
    ctx.fillStyle = '#ffb8c2';
    ctx.fillText(`${run.hp}/${run.maxHp}`, sx + 11, svY);
    sx += 60;

    drawShieldIcon(ctx, sx, svY, 12, '#74f2ff', true);
    ctx.fillStyle = '#9ceeff';
    ctx.fillText(`${run.shield}/${run.maxShield}`, sx + 11, svY);
    sx += 60;

    ctx.fillStyle = '#70a1ff';
    ctx.fillText(`💧${Math.floor(run.mp)}/${run.maxMp}`, sx, svY);

    for (let i = 0; i < 2; i++) {
      const wx = slotsStartX + i * (slotW + 8);
      const wy = 19;
      const wh = 64;
      const inst = run.weapons[i];
      const isAct = i === run.activeWeaponIdx && inst !== undefined;
      const slotId = `shop_weapon_slot:${i}`;
      if (inst) pushRect(ui, { id: slotId, x: wx, y: wy, w: slotW, h: wh });
      const hov = ui.hoveredId === slotId;

      if (inst) {
        const wd = getWeaponDef(inst.weaponId);
        const rar = RARITY_META[inst.rarity];
        const dmg = getWeaponDamage(inst);
        const rate = getWeaponFireRate(inst, run);
        const critPct = Math.round(getWeaponCritChance(inst, run) * 100);
        const mp = getEffectiveMpCost(inst);

        drawPanel(ctx, wx, wy, slotW, wh, 10, isAct ? 'rgba(34, 22, 62, 0.98)' : 'rgba(20, 14, 38, 0.72)', isAct ? rar.color : hov ? '#ffffff' : 'rgba(255, 255, 255, 0.22)', isAct ? 2.4 : 1.3, false);
        ctx.font = `900 11.5px ${FONT_SANS}`;
        ctx.fillStyle = rar.color;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillText(wd.name, wx + 8, wy + 6, slotW - (isAct ? 44 : 16));

        if (isAct) {
          drawPill(ctx, wx + slotW - 38, wy + 5, 32, 15, rar.color);
          ctx.font = `900 9px ${FONT_SANS}`;
          ctx.fillStyle = '#140d21';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('手持', wx + slotW - 22, wy + 13);
        }

        ctx.font = `800 10px ${FONT_SANS}`;
        ctx.fillStyle = '#f5f8ff';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillText(`攻${dmg} · 速${rate.toFixed(1)}/s · 暴${critPct}%`, wx + 8, wy + 24, slotW - 16);

        ctx.font = `700 9.5px ${FONT_SANS}`;
        ctx.fillStyle = '#c8d6e5';
        const modStr = inst.mods.length > 0 ? inst.mods.map((m) => STAR_CORE_MODS[m].icon).join('') : '空';
        const mpTxt = mp === 0 ? '0蓝' : `${mp}蓝`;
        ctx.fillText(`${rar.label} · ${mpTxt} · 核${inst.mods.length}/2(${modStr})`, wx + 8, wy + 42, slotW - 16);
      } else {
        drawPanel(ctx, wx, wy, slotW, wh, 10, 'rgba(16, 10, 30, 0.45)', 'rgba(255, 255, 255, 0.16)', 1.1, false);
        ctx.font = `700 11px ${FONT_SANS}`;
        ctx.fillStyle = 'rgba(255, 255, 255, 0.36)';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('空武器槽', wx + slotW / 2, wy + wh / 2);
      }
    }

    pushRect(ui, { id: 'shop_swap_weapon', x: swapBtnX, y: 22, w: swapBtnW, h: 58 });
    const swapHov = ui.hoveredId === 'shop_swap_weapon';
    drawPanel(
      ctx,
      swapBtnX,
      22,
      swapBtnW,
      58,
      10,
      run.weapons.length > 1
        ? swapHov
          ? 'rgba(255, 209, 102, 0.28)'
          : 'rgba(255, 209, 102, 0.14)'
        : 'rgba(255, 255, 255, 0.05)',
      run.weapons.length > 1 ? '#ffd166' : 'rgba(255, 255, 255, 0.18)',
      1.5,
      false
    );
    ctx.font = `900 12px ${FONT_SANS}`;
    ctx.fillStyle = run.weapons.length > 1 ? '#ffd166' : 'rgba(255, 255, 255, 0.35)';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (showKeyHints) {
      ctx.fillText('⇄ 切换武器', swapBtnX + swapBtnW / 2, 42);
      ctx.font = `700 10px ${FONT_SANS}`;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
      ctx.fillText('Shift / Q', swapBtnX + swapBtnW / 2, 60);
    } else {
      ctx.fillText('⇄ 切换武器', swapBtnX + swapBtnW / 2, 51);
    }

    showcaseTopY = 104;
  }

  // =========================================================================
  // Action Footer Geometry (Computed First so Showcase Fits Cleanly Above It)
  // =========================================================================
  const actH = mobile ? (tiny ? 36 : 40) : 52;
  const botReserve = showKeyHints ? 46 : mobile ? 8 : 20;
  const footerY = Math.floor(height - botReserve - actH);
  const showcaseH = Math.max(120, footerY - showcaseTopY - (mobile ? 6 : 14));

  // =========================================================================
  // Merchant Item Showcase
  // =========================================================================
  const count = ui.shopItems.length;
  if (portrait) {
    // Portrait phone: 2-column grid
    const cols = 2;
    const rows = Math.max(1, Math.ceil(count / cols));
    const gap = 8;
    const cardW = Math.floor((contentW - gap) / cols);
    const cardH = Math.min(280, Math.floor((showcaseH - gap * (rows - 1)) / rows));
    const totalGridH = cardH * rows + gap * (rows - 1);
    const startY = showcaseTopY + Math.max(0, Math.floor((showcaseH - totalGridH) / 2));

    for (let i = 0; i < count; i++) {
      const col = i % cols;
      const row = Math.floor(i / cols);
      drawShopItemCard(
        ctx,
        ui.shopItems[i],
        i,
        run,
        ui,
        margin + col * (cardW + gap),
        startY + row * (cardH + gap),
        cardW,
        cardH,
        true
      );
    }
  } else if (mobile) {
    // Mobile landscape: Full-width single-row cards directly in middle band
    if (count > 0) {
      const cardGap = tiny ? 6 : 10;
      const cardW = Math.floor((contentW - cardGap * (count - 1)) / count);
      const cardH = Math.min(showcaseH, 266);
      const totalRowW = cardW * count + cardGap * (count - 1);
      const startX = Math.floor(width / 2 - totalRowW / 2);
      const cardY = Math.floor(showcaseTopY + (showcaseH - cardH) * 0.5);

      for (let i = 0; i < count; i++) {
        drawShopItemCard(
          ctx,
          ui.shopItems[i],
          i,
          run,
          ui,
          startX + i * (cardW + cardGap),
          cardY,
          cardW,
          cardH,
          true
        );
      }
    }
  } else {
    // Desktop framed showcase
    drawPanel(ctx, margin, showcaseTopY, contentW, showcaseH, 18, 'rgba(14, 8, 28, 0.76)', 'rgba(85, 239, 196, 0.32)', 1.5, false);
    ctx.font = `900 14px ${FONT_SANS}`;
    ctx.fillStyle = '#55efc4';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('今日货架', margin + 18, showcaseTopY + 24);

    if (count > 0) {
      const innerPadX = 24;
      const cardGap = 18;
      const availW = contentW - innerPadX * 2;
      const cardW = clamp(Math.floor((availW - cardGap * (count - 1)) / count), 206, 290);
      const cardH = clamp(showcaseH - 64, 240, 340);
      const totalRowW = cardW * count + cardGap * (count - 1);
      const startX = width / 2 - totalRowW / 2;
      const cardY = showcaseTopY + 46 + Math.max(0, (showcaseH - 58 - cardH) / 2);

      for (let i = 0; i < count; i++) {
        drawShopItemCard(
          ctx,
          ui.shopItems[i],
          i,
          run,
          ui,
          startX + i * (cardW + cardGap),
          cardY,
          cardW,
          cardH,
          false
        );
      }
    }
  }

  // =========================================================================
  // Action Footer Bar: Sell / Reroll / Leave (3 Action Buttons)
  // =========================================================================
  const actionBaseIdx = ui.shopItems.length;
  const sellPrice = activeWeapon ? getWeaponSellPrice(activeWeapon) : 0;
  const canSell = run.weapons.length > 1 && activeWeapon !== undefined;
  const rerollCost = run.shopRerollCost;
  const canReroll = run.diamonds >= rerollCost;

  const actions = [
    {
      id: 'shop_action:sell',
      idx: actionBaseIdx,
      label: canSell ? `卖出 (+${sellPrice}🪙)` : '卖出武器',
      sub: canSell ? '回收当前手持武器' : '需持有两把武器',
      enabled: canSell,
      accent: '#ff9f43',
    },
    {
      id: 'shop_action:reroll',
      idx: actionBaseIdx + 1,
      label: `刷新 (${rerollCost}🪙)`,
      sub: '换一批货品',
      enabled: canReroll,
      accent: '#ffd166',
    },
    {
      id: 'shop_action:leave',
      idx: actionBaseIdx + 2,
      label: '离开商船',
      sub: '回到当前星域',
      enabled: true,
      accent: '#2ed573',
    },
  ];

  const actGap = mobile ? 8 : 14;
  const actW = Math.floor((contentW - actGap * 2) / 3);
  const twoLineFooter = actH >= 46;

  for (let i = 0; i < actions.length; i++) {
    const a = actions[i];
    const ax = margin + i * (actW + actGap);
    pushRect(ui, { id: a.id, x: ax, y: footerY, w: actW, h: actH });
    const active = (showKeyHints && ui.selectedIndex === a.idx) || ui.hoveredId === a.id;

    drawPanel(
      ctx,
      ax,
      footerY,
      actW,
      actH,
      mobile ? actH / 2 : 12,
      !a.enabled
        ? 'rgba(18, 12, 30, 0.58)'
        : active
          ? a.accent
          : 'rgba(20, 12, 38, 0.92)',
      !a.enabled ? 'rgba(255, 255, 255, 0.16)' : active ? '#ffffff' : a.accent,
      active ? 2.4 : 1.5,
      active && a.enabled
    );

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (twoLineFooter) {
      ctx.font = `900 13px ${FONT_SANS}`;
      ctx.fillStyle = !a.enabled ? 'rgba(255, 255, 255, 0.36)' : active ? '#140d21' : '#ffffff';
      ctx.fillText(a.label, ax + actW / 2, footerY + 18, actW - 14);
      ctx.font = `700 10.5px ${FONT_SANS}`;
      ctx.fillStyle = !a.enabled ? 'rgba(255, 255, 255, 0.28)' : active ? '#201233' : a.accent;
      ctx.fillText(a.sub, ax + actW / 2, footerY + 37, actW - 14);
    } else {
      ctx.font = `900 ${tiny ? 12 : 13}px ${FONT_SANS}`;
      ctx.fillStyle = !a.enabled ? 'rgba(255, 255, 255, 0.36)' : active ? '#140d21' : '#ffffff';
      ctx.fillText(a.label, ax + actW / 2, footerY + actH / 2 + 0.5, actW - 12);
    }
  }

  if (showKeyHints) {
    drawFooterHint(ctx, width, height, '方向键选择 · Space 购买 · Shift / Q 切武 · Esc 离开');
  }
}

// ============================================================================
// Screen 6: SECTOR3_CHOICE (Main Victory vs Void Abyss True Ending)
// ============================================================================

function renderSector3ChoiceScreen(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  run: RunState,
  ui: UiState,
  time: number
): void {
  const palette = getBiomePalette(2);
  const { portrait, mobile, tiny, showKeyHints } = getViewportMode(width, height, ui);
  drawMenuBackdrop(ctx, width, height, palette, time, 'choice');
  const muteRect = drawGlobalMutePill(ctx, width, ui, mobile);

  const cx = width / 2;
  const char = getCharacter(run.characterId);
  const weaponsText = run.weapons
    .map((w) => `${getWeaponDef(w.weaponId).name}(${RARITY_META[w.rarity].label})`)
    .join(' + ');

  const choices = [
    {
      id: 'sector3:victory',
      idx: 0,
      badge: '凯旋结局',
      title: '荣耀凯旋',
      desc: '满载星辉与战利品归航，为这场旅途画上句号。',
      bullets: ['• 结算本局战绩与星域纪录', '• 带着满舱收获安心收官'],
      accent: '#ffd166',
      bg: 'rgba(38, 26, 18, 0.92)',
    },
    {
      id: 'sector3:abyss',
      idx: 1,
      badge: '真结局挑战',
      title: '跃入虚空深渊',
      desc: '穿越相位星与引力奇点，直面沉睡深空的「噬星古神」。',
      bullets: ['• 护盾重蓄，先带走一项星穹赐福', '• 闯过第 4 星域，解锁真结局'],
      accent: '#ff3ea5',
      bg: 'rgba(34, 10, 46, 0.94)',
    },
  ];
  const selIdx = clamp(ui.selectedIndex, 0, 1);

  let cardsTopY = 0;

  if (mobile) {
    // Compact header clearing mute pill
    const headX = 10;
    const headW = muteRect.x - 16;
    const headY = 6;
    const headH = portrait ? 48 : 30;

    if (portrait) {
      drawPill(ctx, cx - 80, headY, 160, 22, 'rgba(255, 209, 102, 0.2)', '#ffd166', 1.4);
      ctx.font = `900 11px ${FONT_DISPLAY}`;
      ctx.fillStyle = '#ffd166';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('主线星域已征服', cx, headY + 11.5);

      ctx.font = `900 20px ${FONT_SANS}`;
      ctx.fillStyle = '#ffffff';
      ctx.fillText('前方裂开了虚空深渊', cx, headY + 38, width - 24);
    } else {
      const midY = headY + headH / 2;
      const badgeW = 108;
      drawPill(ctx, headX, midY - 11, badgeW, 22, 'rgba(255, 209, 102, 0.2)', '#ffd166', 1.3);
      ctx.font = `900 10.5px ${FONT_DISPLAY}`;
      ctx.fillStyle = '#ffd166';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('主线星域已征服', headX + badgeW / 2, midY + 0.5);

      ctx.font = `900 ${tiny ? 16 : 19}px ${FONT_SANS}`;
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'left';
      ctx.fillText('前方裂开了虚空深渊', headX + badgeW + 10, midY + 0.5, headW - badgeW - 14);
    }

    // Slim build strip
    const sumY = headY + headH + 6;
    const sumH = portrait ? 44 : tiny ? 24 : 28;
    const sumW = width - 20;
    drawPanel(ctx, 10, sumY, sumW, sumH, 9, 'rgba(16, 10, 32, 0.86)', 'rgba(255, 255, 255, 0.22)', 1.2, false);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (portrait) {
      ctx.font = `800 11px ${FONT_SANS}`;
      ctx.fillStyle = '#ffeaa7';
      ctx.fillText(`${char.name} | ♥${run.hp}/${run.maxHp} 🛡${run.shield}/${run.maxShield} 🪙${run.diamonds} | 击杀${run.totalKills}`, cx, sumY + 14, sumW - 16);
      ctx.font = `700 10.5px ${FONT_SANS}`;
      ctx.fillStyle = '#9ceeff';
      ctx.fillText(`武装：${weaponsText}`, cx, sumY + 32, sumW - 16);
    } else {
      ctx.font = `800 ${tiny ? 10 : 11}px ${FONT_SANS}`;
      ctx.fillStyle = '#ffeaa7';
      ctx.fillText(
        `${char.name} · ♥${run.hp}/${run.maxHp} 🛡${run.shield}/${run.maxShield} 🪙${run.diamonds} · 击杀${run.totalKills} · 武装：${weaponsText}`,
        cx,
        sumY + sumH / 2 + 0.5,
        sumW - 16
      );
    }
    cardsTopY = sumY + sumH + 8;
  } else {
    drawPill(ctx, cx - 120, 36, 240, 30, 'rgba(255, 209, 102, 0.2)', '#ffd166', 1.8);
    ctx.font = `900 13px ${FONT_DISPLAY}`;
    ctx.fillStyle = '#ffd166';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('主线星域已征服', cx, 51.5);

    ctx.font = `900 32px ${FONT_SANS}`;
    ctx.fillStyle = '#ffffff';
    ctx.fillText('前方裂开了虚空深渊', cx, 102);

    ctx.font = `700 13.5px ${FONT_SANS}`;
    ctx.fillStyle = 'rgba(245, 239, 250, 0.85)';
    ctx.fillText('就此凯旋，或跃入更深处的星海迎接「噬星古神」', cx, 134);

    const sumW = Math.min(width - 80, 680);
    drawPanel(ctx, cx - sumW / 2, 158, sumW, 54, 14, 'rgba(16, 10, 32, 0.86)', 'rgba(255, 255, 255, 0.22)', 1.4, false);
    ctx.font = `800 12.5px ${FONT_SANS}`;
    ctx.fillStyle = '#ffeaa7';
    ctx.fillText(
      `${char.name}  |  ♥ ${run.hp}/${run.maxHp}  🛡 ${run.shield}/${run.maxShield}  💧 ${Math.floor(run.mp)}/${run.maxMp}  🪙 ${run.diamonds}  |  击杀 ${run.totalKills}`,
      cx,
      176,
      sumW - 24
    );
    ctx.font = `700 11.5px ${FONT_SANS}`;
    ctx.fillStyle = '#9ceeff';
    ctx.fillText(`当前武装：${weaponsText}`, cx, 198, sumW - 24);
    cardsTopY = 232;
  }

  const botReserve = showKeyHints ? 48 : mobile ? 8 : 20;
  const availH = Math.max(150, height - cardsTopY - botReserve);

  if (portrait) {
    const gapY = 12;
    const cardW = width - 24;
    const cardH = Math.min(260, Math.floor((availH - gapY) / 2));
    const startY = cardsTopY + Math.max(0, Math.floor((availH - cardH * 2 - gapY) / 2));

    for (const c of choices) {
      const y = startY + c.idx * (cardH + gapY);
      pushRect(ui, { id: c.id, x: 12, y, w: cardW, h: cardH });
      const active = ui.hoveredId === c.id;
      drawPanel(ctx, 12, y, cardW, cardH, 16, c.bg, active ? '#ffffff' : c.accent, active ? 2.8 : 1.9, true);

      drawPill(ctx, 26, y + 14, 100, 22, `${c.accent}28`, c.accent, 1.2);
      ctx.font = `800 11px ${FONT_SANS}`;
      ctx.fillStyle = c.accent;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(c.badge, 76, y + 25.5);

      ctx.font = `900 19px ${FONT_SANS}`;
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(c.title, 26, y + 44, cardW - 28);

      ctx.font = `700 12.5px ${FONT_SANS}`;
      ctx.fillStyle = '#e8e0f5';
      const descH = drawWrappedText(ctx, c.desc, 26, y + 72, cardW - 28, 17, 'left', 2);

      let by = y + 80 + descH;
      ctx.font = `700 11.5px ${FONT_SANS}`;
      ctx.fillStyle = c.idx === 1 ? '#ffb8e2' : '#ffeaa7';
      for (const b of c.bullets) {
        if (by + 16 < y + cardH - 46) {
          ctx.fillText(b, 26, by, cardW - 28);
          by += 19;
        }
      }

      drawPill(ctx, 26, y + cardH - 42, cardW - 28, 30, active ? c.accent : `${c.accent}28`, active ? '#ffffff' : c.accent, 1.5);
      ctx.font = `900 13px ${FONT_SANS}`;
      ctx.fillStyle = active ? '#140d21' : '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(c.idx === 0 ? '荣耀凯旋' : '进入深渊', cx, y + cardH - 27);
    }
    return;
  }

  // Side-by-Side Choice Cards (Mobile Landscape + Desktop)
  const cardGap = mobile ? (tiny ? 10 : 14) : 28;
  const padX = mobile ? 10 : 60;
  const cardW = mobile
    ? Math.floor((width - padX * 2 - cardGap) / 2)
    : clamp((width - padX * 2 - cardGap) / 2, 290, 420);
  const cardH = mobile ? Math.min(availH, 266) : clamp(availH, 220, 300);
  const cardY = Math.floor(cardsTopY + (availH - cardH) * 0.5);
  const startX = Math.floor(cx - (cardW * 2 + cardGap) / 2);

  for (const c of choices) {
    const x = startX + c.idx * (cardW + cardGap);
    pushRect(ui, { id: c.id, x, y: cardY, w: cardW, h: cardH });
    const active = (showKeyHints && selIdx === c.idx) || ui.hoveredId === c.id;
    const yOff = active ? (mobile ? -2 : -6) : 0;
    const top = cardY + yOff;
    const cp = mobile ? 12 : 20;

    drawPanel(ctx, x, top, cardW, cardH, mobile ? 14 : 18, c.bg, active ? '#ffffff' : c.accent, active ? 2.8 : 1.9, true);

    const badgeW = mobile ? 94 : 122;
    const badgeH = mobile ? 20 : 24;
    drawPill(ctx, x + cp, top + (mobile ? 10 : 20), badgeW, badgeH, `${c.accent}28`, c.accent, 1.2);
    ctx.font = `800 ${mobile ? 10 : 11.5}px ${FONT_SANS}`;
    ctx.fillStyle = c.accent;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(c.badge, x + cp + badgeW / 2, top + (mobile ? 10 : 20) + badgeH / 2 + 0.5);

    const titleY = top + (mobile ? 36 : 58);
    ctx.font = `900 ${mobile ? (tiny ? 16 : 18) : 20}px ${FONT_SANS}`;
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(c.title, x + cp, titleY, cardW - cp * 2);

    const ctaH = mobile ? 30 : 32;
    const ctaY = top + cardH - ctaH - (mobile ? 10 : 16);
    drawPill(ctx, x + cp, ctaY, cardW - cp * 2, ctaH, active ? c.accent : `${c.accent}28`, active ? '#ffffff' : c.accent, 1.5);
    ctx.font = `900 ${mobile ? 12.5 : 13.5}px ${FONT_SANS}`;
    ctx.fillStyle = active ? '#140d21' : '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(c.idx === 0 ? '荣耀凯旋' : '进入深渊', x + cardW / 2, ctaY + ctaH / 2 + 0.5);

    const descY = titleY + (mobile ? 24 : 34);
    ctx.font = `700 ${mobile ? (tiny ? 10.5 : 11.5) : 12.5}px ${FONT_SANS}`;
    ctx.fillStyle = '#e8e0f5';
    const descLH = mobile ? 15 : 18;
    const descH = drawWrappedText(ctx, c.desc, x + cp, descY, cardW - cp * 2, descLH, 'left', mobile ? 2 : 3);

    let by = descY + descH + (mobile ? 6 : 12);
    ctx.font = `700 ${mobile ? (tiny ? 10 : 11) : 12}px ${FONT_SANS}`;
    ctx.fillStyle = c.idx === 1 ? '#ffb8e2' : '#ffeaa7';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    for (const b of c.bullets) {
      if (by + (mobile ? 14 : 18) <= ctaY - 6) {
        ctx.fillText(b, x + cp, by, cardW - cp * 2);
        by += mobile ? 16 : 21;
      }
    }
  }

  if (showKeyHints) {
    drawFooterHint(ctx, width, height, '← / → 选择 · Space / Enter 确认');
  }
}

// ============================================================================
// Screen 7: PAUSED = Full Star Backpack + Settings + Two-Step Confirm
// ============================================================================

function renderPausedOverlay(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  run: RunState | null,
  ui: UiState,
  time: number
): void {
  const { portrait, mobile, tiny, showKeyHints } = getViewportMode(width, height, ui);

  // Translucent dark cosmic scrim over frozen world
  ctx.fillStyle = 'rgba(8, 5, 20, 0.84)';
  ctx.fillRect(0, 0, width, height);

  const compact = mobile;
  const confirmActive = ui.pauseConfirmAction !== null;

  const padX = mobile ? 8 : clamp(Math.floor(width * 0.036), 22, 52);
  const padY = mobile ? 6 : clamp(Math.floor(height * 0.04), 18, 36);
  const footerReserve = showKeyHints ? 44 : mobile ? 6 : 18;

  const boxX = padX;
  const boxY = padY;
  const boxW = Math.max(280, width - padX * 2);
  const boxH = Math.max(220, height - padY - footerReserve);

  // Outer Backpack Frame
  drawPanel(
    ctx,
    boxX,
    boxY,
    boxW,
    boxH,
    mobile ? 13 : 20,
    'rgba(15, 9, 32, 0.96)',
    '#5cf2ff',
    2,
    true
  );

  // -------------------------------------------------------------------------
  // Header Strip
  // -------------------------------------------------------------------------
  const headerH = mobile ? (tiny ? 28 : 32) : 44;
  ctx.save();
  ctx.font = `900 ${mobile ? (tiny ? 13.5 : 15) : 20}px ${FONT_SANS}`;
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  const titleLabel = '背包与暂停';
  const headPadX = mobile ? 10 : 20;
  ctx.fillText(titleLabel, boxX + headPadX, boxY + headerH / 2 + 0.5);

  if (run) {
    const pal = getBiomePalette(run.sectorIndex);
    const stageText = `第 ${formatStageCode(run.sectorIndex, run.stageIndex)} 关 · ${pal.name}`;
    const titleW = ctx.measureText(titleLabel).width;
    ctx.font = `800 ${mobile ? 9.5 : 11.5}px ${FONT_SANS}`;
    const pillW = Math.min(mobile ? 136 : 180, ctx.measureText(stageText).width + 14);
    const pillH = mobile ? 18 : 22;
    const pillX = boxX + headPadX + titleW + 8;
    const pillY = boxY + (headerH - pillH) / 2;
    const rightGuard = boxX + boxW - (mobile ? (portrait ? 110 : 210) : 190);
    if (pillX + pillW < rightGuard) {
      drawPill(ctx, pillX, pillY, pillW, pillH, `${pal.accent}24`, pal.accent, 1.1);
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.fillText(stageText, pillX + pillW / 2, pillY + pillH / 2 + 0.5, pillW - 8);

      if (!run.isTutorial) {
        const slotText = `槽位 ${(run.saveSlotIndex ?? ui.activeSaveSlot) + 1}`;
        const slotW = Math.min(64, ctx.measureText(slotText).width + 12);
        const slotX = pillX + pillW + 6;
        if (slotX + slotW < rightGuard) {
          drawPill(ctx, slotX, pillY, slotW, pillH, 'rgba(56, 239, 125, 0.16)', '#38ef7d', 1.1);
          ctx.fillStyle = '#c8ffe0';
          ctx.fillText(slotText, slotX + slotW / 2, pillY + pillH / 2 + 0.5, slotW - 6);
        }
      }
    }

    // On mobile, show compact live vitals right in the header!
    if (mobile) {
      ctx.font = `800 ${tiny ? 9.5 : 10.5}px ${FONT_DISPLAY}`;
      ctx.fillStyle = '#ffeaa7';
      ctx.textAlign = 'right';
      ctx.fillText(
        `♥${run.hp}/${run.maxHp}  🛡${run.shield}/${run.maxShield}  💧${Math.floor(run.mp)}  🪙${run.diamonds}`,
        boxX + boxW - headPadX,
        boxY + headerH / 2 + 0.5,
        Math.min(200, boxW * 0.45)
      );
    }
  }

  if (!mobile) {
    ctx.font = `700 11.5px ${FONT_SANS}`;
    ctx.fillStyle = 'rgba(205, 224, 255, 0.78)';
    ctx.textAlign = 'right';
    ctx.fillText(
      showKeyHints ? '点击武器卡切武 · Esc 继续' : '点击武器卡切换手持',
      boxX + boxW - headPadX,
      boxY + headerH / 2 + 0.5
    );
  }

  ctx.strokeStyle = 'rgba(92, 242, 255, 0.24)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(boxX + 8, boxY + headerH);
  ctx.lineTo(boxX + boxW - 8, boxY + headerH);
  ctx.stroke();
  ctx.restore();

  // -------------------------------------------------------------------------
  // Body Layout: Portrait (Top/Bottom) | Mobile Landscape (58%/42%) | Desktop (68%/32%)
  // -------------------------------------------------------------------------
  const innerPadX = mobile ? 8 : 18;
  const innerPadY = mobile ? 6 : 14;
  const bodyX = boxX + innerPadX;
  const bodyY = boxY + headerH + innerPadY;
  const bodyW = boxW - innerPadX * 2;
  const bodyH = boxH - headerH - innerPadY * 2;

  const colGap = mobile ? 8 : 16;
  const leftW = portrait
    ? bodyW
    : Math.floor((bodyW - colGap) * (mobile ? 0.58 : 0.68));
  const leftH = portrait ? Math.floor((bodyH - 10) * 0.54) : bodyH;
  const rightX = portrait ? bodyX : bodyX + leftW + colGap;
  const rightY = portrait ? bodyY + leftH + 10 : bodyY;
  const rightW = portrait ? bodyW : bodyW - colGap - leftW;
  const rightH = portrait ? bodyH - leftH - 10 : bodyH;

  // =========================================================================
  // BACKPACK AREA (Weapons / Skills / Talents)
  // =========================================================================
  const secGap = mobile ? 5 : 10;
  const weaponsSecH = Math.floor(leftH * (mobile ? 0.43 : 0.37));
  const charSecH = Math.floor(leftH * (mobile ? 0.29 : 0.25));
  const talentSecH = Math.max(40, leftH - weaponsSecH - charSecH - secGap * 2);

  const weaponsY = bodyY;
  const charY = weaponsY + weaponsSecH + secGap;
  const talentY = charY + charSecH + secGap;

  if (run) {
    // Section 1: Equipped Weapons
    const secHeadH = mobile ? 14 : 20;
    ctx.font = `800 ${mobile ? 10 : 12.5}px ${FONT_SANS}`;
    ctx.fillStyle = '#5cf2ff';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText('持有武器（点击切换手持）', bodyX + 2, weaponsY);

    const wGap = mobile ? 6 : 12;
    const wCardW = Math.floor((leftW - wGap) / 2);
    const wCardY = weaponsY + secHeadH;
    const wCardH = Math.max(40, weaponsSecH - secHeadH);

    for (let slot = 0; slot < 2; slot++) {
      const wx = bodyX + slot * (wCardW + wGap);
      const inst = run.weapons[slot];
      const slotId = `pause:swap_weapon:${slot}`;
      const isActive = slot === run.activeWeaponIdx && inst !== undefined;
      if (inst && !confirmActive) {
        pushRect(ui, { id: slotId, x: wx, y: wCardY, w: wCardW, h: wCardH });
      }
      const isHov = !confirmActive && ui.hoveredId === slotId;

      if (!inst) {
        drawPanel(ctx, wx, wCardY, wCardW, wCardH, mobile ? 9 : 14, 'rgba(22, 14, 42, 0.5)', 'rgba(255, 255, 255, 0.14)', 1.1, false);
        ctx.font = `800 ${mobile ? 10.5 : 13}px ${FONT_SANS}`;
        ctx.fillStyle = 'rgba(255, 255, 255, 0.38)';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('空武器槽', wx + wCardW / 2, wCardY + wCardH * 0.44);
        ctx.font = `700 ${mobile ? 8.5 : 11}px ${FONT_SANS}`;
        ctx.fillStyle = 'rgba(255, 255, 255, 0.26)';
        ctx.fillText('探索中可拾取或购买', wx + wCardW / 2, wCardY + wCardH * 0.68, wCardW - 12);
        continue;
      }

      const wd = getWeaponDef(inst.weaponId);
      const rar = RARITY_META[inst.rarity];
      const dmg = getWeaponDamage(inst);
      const rate = getWeaponFireRate(inst, run);
      const critPct = Math.round(getWeaponCritChance(inst, run) * 100);
      const mp = getEffectiveMpCost(inst);
      const mpTxt = mp === 0 ? '0蓝' : wd.continuous ? `${mp}蓝/s` : `${mp}蓝`;

      drawPanel(
        ctx,
        wx,
        wCardY,
        wCardW,
        wCardH,
        mobile ? 9 : 14,
        isActive ? 'rgba(34, 21, 64, 0.96)' : 'rgba(20, 13, 38, 0.84)',
        isActive ? rar.color : isHov ? '#ffffff' : 'rgba(255, 255, 255, 0.2)',
        isActive ? 2.2 : isHov ? 1.8 : 1.2,
        isActive
      );

      // Clip inside weapon card so nothing ever bleeds outside
      ctx.save();
      roundRectPath(ctx, wx + 1, wCardY + 1, wCardW - 2, wCardH - 2, mobile ? 8 : 13);
      ctx.clip();

      const cp = mobile ? 6 : 12;
      let cy = wCardY + (mobile ? 5 : 10);

      const activeBadgeW = isActive ? (mobile ? 34 : 60) : 0;
      const rarBadgeW = mobile ? 26 : 40;
      const rightBadgesW = rarBadgeW + (isActive ? activeBadgeW + 3 : 0) + 4;

      ctx.font = `900 ${mobile ? 11 : 15}px ${FONT_SANS}`;
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(
        `${wd.melee ? '⚔' : '🔫'}${wd.name}`,
        wx + cp,
        cy + (mobile ? 7 : 9),
        Math.max(40, wCardW - cp * 2 - rightBadgesW)
      );

      const badgeH = mobile ? 14 : 18;
      let rx = wx + wCardW - cp;
      if (isActive) {
        rx -= activeBadgeW;
        drawPill(ctx, rx, cy, activeBadgeW, badgeH, rar.color);
        ctx.font = `900 ${mobile ? 8 : 10}px ${FONT_SANS}`;
        ctx.fillStyle = '#140d21';
        ctx.textAlign = 'center';
        ctx.fillText(mobile ? '手持' : '当前手持', rx + activeBadgeW / 2, cy + badgeH / 2 + 0.5);
        rx -= 3;
      }
      rx -= rarBadgeW;
      drawPill(ctx, rx, cy, rarBadgeW, badgeH, `${rar.color}28`, rar.color, 1);
      ctx.font = `800 ${mobile ? 8 : 10}px ${FONT_SANS}`;
      ctx.fillStyle = rar.color;
      ctx.textAlign = 'center';
      ctx.fillText(rar.label, rx + rarBadgeW / 2, cy + badgeH / 2 + 0.5);

      cy += mobile ? 17 : 25;

      const statBarH = mobile ? 16 : 24;
      roundRectPath(ctx, wx + cp, cy, wCardW - cp * 2, statBarH, 5);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.font = `800 ${mobile ? 8.8 : 11.5}px ${FONT_SANS}`;
      ctx.fillStyle = '#eef7ff';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      const statsStr = mobile
        ? `攻${dmg} · 速${rate.toFixed(1)} · ${mpTxt} · 暴${critPct}%`
        : `伤害 ${dmg} · 射速 ${rate.toFixed(1)}/s · ${mpTxt} · 暴击 ${critPct}%`;
      ctx.fillText(statsStr, wx + cp + 5, cy + statBarH / 2 + 0.5, wCardW - cp * 2 - 10);

      cy += statBarH + (mobile ? 3 : 7);

      if (cy + 12 < wCardY + wCardH - 2) {
        ctx.font = `700 ${mobile ? 8.8 : 11.5}px ${FONT_SANS}`;
        ctx.fillStyle = '#ffeaa7';
        const synLH = mobile ? 11.5 : 15;
        const synUsed = drawWrappedText(ctx, `跳联: ${wd.jumpSynergy}`, wx + cp, cy, wCardW - cp * 2, synLH, 'left', mobile ? 1 : 2);
        cy += synUsed + (mobile ? 3 : 6);
      }

      const remainH = wCardY + wCardH - cy - 3;
      if (remainH >= 11) {
        if (inst.mods.length === 0) {
          ctx.font = `700 ${mobile ? 8.5 : 10.5}px ${FONT_SANS}`;
          ctx.fillStyle = 'rgba(186, 200, 230, 0.55)';
          ctx.textAlign = 'left';
          ctx.textBaseline = 'top';
          ctx.fillText('未镶嵌星核', wx + cp, cy, wCardW - cp * 2);
        } else {
          const modRowH = mobile ? 13 : 21;
          for (let m = 0; m < inst.mods.length; m++) {
            const my = cy + m * (modRowH + (mobile ? 2 : 4));
            if (my + modRowH > wCardY + wCardH - 2) break;
            const mod = STAR_CORE_MODS[inst.mods[m]];
            roundRectPath(ctx, wx + cp, my, wCardW - cp * 2, modRowH, 5);
            ctx.fillStyle = `${mod.color}1e`;
            ctx.fill();
            ctx.strokeStyle = `${mod.color}66`;
            ctx.lineWidth = 1;
            ctx.stroke();

            ctx.font = `800 ${mobile ? 8.5 : 11}px ${FONT_SANS}`;
            ctx.fillStyle = mod.color;
            ctx.textAlign = 'left';
            ctx.textBaseline = 'middle';
            const prefix = `${mod.icon}${mod.name}`;
            ctx.fillText(prefix, wx + cp + 4, my + modRowH / 2 + 0.5);
            const prefixW = ctx.measureText(prefix).width;

            const descX = wx + cp + 4 + prefixW + 4;
            const descAvailW = wx + wCardW - cp - 4 - descX;
            if (descAvailW > 32) {
              ctx.font = `700 ${mobile ? 8 : 10.5}px ${FONT_SANS}`;
              ctx.fillStyle = '#e8f1ff';
              ctx.fillText(`· ${mod.desc}`, descX, my + modRowH / 2 + 0.5, descAvailW);
            }
          }
        }
      }
      ctx.restore();
    }

    // Section 2: Character & Skills
    const ch = getCharacter(run.characterId);
    drawPanel(ctx, bodyX, charY, leftW, charSecH, mobile ? 9 : 14, 'rgba(20, 12, 38, 0.88)', `${ch.accentColor}88`, 1.4, false);

    ctx.save();
    roundRectPath(ctx, bodyX + 1, charY + 1, leftW - 2, charSecH - 2, mobile ? 8 : 13);
    ctx.clip();

    const portraitZoneW = mobile ? (tiny ? 76 : 88) : 148;
    const pScale = mobile ? (tiny ? 0.48 : 0.54) : 0.86;
    drawCharacterPortrait(ctx, ch, bodyX + (mobile ? 21 : 38), charY + charSecH / 2, pScale, time, true);

    const nameX = bodyX + (mobile ? 40 : 70);
    const nameMaxW = Math.max(34, portraitZoneW - (mobile ? 42 : 74));
    ctx.font = `900 ${mobile ? 11 : 16}px ${FONT_SANS}`;
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(ch.name, nameX, charY + charSecH * 0.36, nameMaxW);
    ctx.font = `800 ${mobile ? 8.5 : 11}px ${FONT_SANS}`;
    ctx.fillStyle = ch.accentColor;
    ctx.fillText(ch.title, nameX, charY + charSecH * 0.67, nameMaxW);

    const skillStartX = bodyX + portraitZoneW + (mobile ? 5 : 12);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(skillStartX - (mobile ? 3 : 8), charY + 6);
    ctx.lineTo(skillStartX - (mobile ? 3 : 8), charY + charSecH - 6);
    ctx.stroke();

    const skillsW = bodyX + leftW - skillStartX - (mobile ? 6 : 14);
    const halfSkillGap = mobile ? 8 : 14;

    if (!mobile) {
      const colW = Math.floor((skillsW - halfSkillGap) / 2);
      ctx.font = `900 12.5px ${FONT_SANS}`;
      ctx.fillStyle = ch.accentColor;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(`✦ 主动技能 · ${ch.tacticalSkillName} (CD ${ch.tacticalSkillCooldown}s)`, skillStartX, charY + 11, colW);
      ctx.font = `700 11.5px ${FONT_SANS}`;
      ctx.fillStyle = '#eef2ff';
      drawWrappedText(ctx, ch.tacticalSkillDesc, skillStartX, charY + 32, colW, 17, 'left', 4);

      const passX = skillStartX + colW + halfSkillGap;
      ctx.font = `900 12.5px ${FONT_SANS}`;
      ctx.fillStyle = '#ffd166';
      ctx.fillText(`◈ 被动技能 · ${ch.passiveName}`, passX, charY + 11, colW);
      ctx.font = `700 11.5px ${FONT_SANS}`;
      ctx.fillStyle = '#fff3cf';
      drawWrappedText(ctx, ch.passiveDesc, passX, charY + 32, colW, 17, 'left', 4);
    } else {
      const rowH = Math.floor((charSecH - 8) / 2);
      const r1Y = charY + 4;
      const r2Y = r1Y + rowH + 1;
      const maxDescLines = rowH >= 34 ? 2 : 1;

      ctx.font = `800 9.5px ${FONT_SANS}`;
      ctx.fillStyle = ch.accentColor;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(`✦ 主动·${ch.tacticalSkillName} (${ch.tacticalSkillCooldown}s)`, skillStartX, r1Y, skillsW);
      ctx.font = `700 9px ${FONT_SANS}`;
      ctx.fillStyle = '#eef2ff';
      drawWrappedText(ctx, ch.tacticalSkillDesc, skillStartX, r1Y + 12, skillsW, 11, 'left', maxDescLines);

      ctx.font = `800 9.5px ${FONT_SANS}`;
      ctx.fillStyle = '#ffd166';
      ctx.fillText(`◈ 被动·${ch.passiveName}`, skillStartX, r2Y, skillsW);
      ctx.font = `700 9px ${FONT_SANS}`;
      ctx.fillStyle = '#fff3cf';
      drawWrappedText(ctx, ch.passiveDesc, skillStartX, r2Y + 12, skillsW, 11, 'left', maxDescLines);
    }
    ctx.restore();

    // Section 3: Awakened Talents (safely clipped inside panel!)
    drawPanel(ctx, bodyX, talentY, leftW, talentSecH, mobile ? 9 : 14, 'rgba(18, 11, 34, 0.86)', 'rgba(162, 155, 254, 0.42)', 1.3, false);

    ctx.save();
    roundRectPath(ctx, bodyX + 1, talentY + 1, leftW - 2, talentSecH - 2, mobile ? 8 : 13);
    ctx.clip();

    const ownedRelics: RelicDef[] = [];
    for (const [relicId, cnt] of Object.entries(run.relicCounts)) {
      if (cnt > 0) {
        const def = getRelicById(relicId);
        if (def) ownedRelics.push(def);
      }
    }

    const tHeadH = mobile ? 16 : 26;
    ctx.font = `800 ${mobile ? 10 : 12.5}px ${FONT_SANS}`;
    ctx.fillStyle = '#c77dff';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      ownedRelics.length > 0 ? `已觉醒天赋 (${ownedRelics.length})` : '已觉醒天赋',
      bodyX + (mobile ? 8 : 14),
      talentY + tHeadH / 2 + 2
    );

    const gridX = bodyX + (mobile ? 6 : 12);
    const gridY = talentY + tHeadH + (mobile ? 2 : 4);
    const gridW = leftW - (mobile ? 12 : 24);
    const gridH = Math.max(20, talentSecH - tHeadH - (mobile ? 6 : 12));

    if (ownedRelics.length === 0) {
      ctx.font = `700 ${mobile ? 10.5 : 13}px ${FONT_SANS}`;
      ctx.fillStyle = 'rgba(215, 205, 240, 0.56)';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('暂无天赋', bodyX + leftW / 2, gridY + gridH / 2);
    } else {
      const cols = mobile ? (ownedRelics.length <= 2 ? 2 : 3) : ownedRelics.length <= 4 ? 2 : 3;
      const cellGapX = mobile ? 4 : 9;
      const cellGapY = mobile ? 3 : 8;
      const minCellH = mobile ? 20 : 52;
      const maxRows = Math.max(1, Math.floor((gridH + cellGapY) / (minCellH + cellGapY)));
      const maxVisible = cols * maxRows;
      const shownCount = Math.min(ownedRelics.length, maxVisible);
      const rows = Math.max(1, Math.min(maxRows, Math.ceil(shownCount / cols)));
      const cellW = Math.floor((gridW - cellGapX * (cols - 1)) / cols);
      const cellH = Math.floor((gridH - cellGapY * (rows - 1)) / rows);

      for (let i = 0; i < shownCount; i++) {
        const relic = ownedRelics[i];
        const col = i % cols;
        const row = Math.floor(i / cols);
        const rx = gridX + col * (cellW + cellGapX);
        const ry = gridY + row * (cellH + cellGapY);

        roundRectPath(ctx, rx, ry, cellW, cellH, mobile ? 6 : 10);
        ctx.fillStyle = `${relic.color}16`;
        ctx.fill();
        ctx.strokeStyle = `${relic.color}66`;
        ctx.lineWidth = 1;
        ctx.stroke();

        const pad = mobile ? 4 : 8;
        if (mobile && cellH < 30) {
          // Ultra-compact chip: Icon + Name centered vertically
          ctx.font = `800 9.5px ${FONT_SANS}`;
          ctx.fillStyle = '#ffffff';
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          ctx.fillText(`${relic.icon} ${relic.name}`, rx + pad, ry + cellH / 2 + 0.5, cellW - pad * 2);
        } else {
          ctx.font = `800 ${mobile ? 9.5 : 12}px ${FONT_SANS}`;
          ctx.fillStyle = '#ffffff';
          ctx.textAlign = 'left';
          ctx.textBaseline = 'top';
          const tagW = mobile ? 34 : 50;
          ctx.fillText(`${relic.icon} ${relic.name}`, rx + pad, ry + (mobile ? 3 : 6), Math.max(28, cellW - pad * 2 - tagW - 3));

          const pillH = mobile ? 12 : 16;
          drawPill(ctx, rx + cellW - pad - tagW, ry + (mobile ? 2.5 : 5), tagW, pillH, `${relic.color}2a`, relic.color, 0.9);
          ctx.font = `700 ${mobile ? 7.5 : 9}px ${FONT_SANS}`;
          ctx.fillStyle = relic.color;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(relic.tag, rx + cellW - pad - tagW / 2, ry + (mobile ? 2.5 : 5) + pillH / 2 + 0.5, tagW - 4);

          const descTop = ry + (mobile ? 15 : 24);
          const descAvailH = ry + cellH - descTop - 2;
          if (descAvailH >= 10) {
            const lh = mobile ? 10.5 : 14;
            const maxL = Math.max(1, Math.min(mobile ? 2 : 3, Math.floor(descAvailH / lh)));
            ctx.font = `700 ${mobile ? 8.5 : 10.5}px ${FONT_SANS}`;
            ctx.fillStyle = '#e5def5';
            drawWrappedText(ctx, relic.desc, rx + pad, descTop, cellW - pad * 2, lh, 'left', maxL);
          }
        }
      }

      if (ownedRelics.length > shownCount) {
        ctx.font = `800 9.5px ${FONT_SANS}`;
        ctx.fillStyle = '#ffd166';
        ctx.textAlign = 'right';
        ctx.textBaseline = 'middle';
        ctx.fillText(`+${ownedRelics.length - shownCount} 项`, bodyX + leftW - (mobile ? 8 : 14), talentY + tHeadH / 2 + 2);
      }
    }
    ctx.restore();
  } else {
    drawPanel(ctx, bodyX, bodyY, leftW, leftH, 14, 'rgba(18, 11, 34, 0.85)', 'rgba(255, 255, 255, 0.16)', 1.3, false);
    ctx.font = `800 15px ${FONT_SANS}`;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('冒险尚未开始', bodyX + leftW / 2, bodyY + leftH / 2);
  }

  // =========================================================================
  // CONTROLS AREA (2-Col Tappable Grid on Mobile | Single-Col on Desktop)
  // =========================================================================
  const canManualSave = Boolean(run && !run.isTutorial);
  const slotNum = run ? (run.saveSlotIndex ?? ui.activeSaveSlot) + 1 : ui.activeSaveSlot + 1;
  const swapLabel = ui.weaponSlotsSwapped ? '⇄ 武器位置：2下1中' : '⇄ 武器位置：1下2中';
  const swapCompactLabel = ui.weaponSlotsSwapped ? '⇄ 2下1中' : '⇄ 1下2中';

  const pauseButtons: {
    id: string;
    label: string;
    compactLabel?: string;
    sub?: string;
    color: string;
  }[] = [
    { id: 'pause:resume', label: '▶ 继续游戏', color: '#2ed573' },
    ...(canManualSave
      ? [
          {
            id: 'pause:save',
            label: '💾 保存进度',
            compactLabel: `💾 保存 · 槽${slotNum}`,
            sub: `槽位 ${slotNum}`,
            color: '#38ef7d',
          },
        ]
      : []),
    {
      id: 'pause:layout',
      label: '⚙ UI 布局设置',
      compactLabel: '⚙ UI 布局',
      sub: '自定义按键布局',
      color: '#5cf2ff',
    },
    {
      id: 'pause:swap_weapon_pos',
      label: swapLabel,
      compactLabel: swapCompactLabel,
      sub: '互换武器键位',
      color: '#74b9ff',
    },
    {
      id: 'pause:mute',
      label: ui.muted ? '🔇 音效：关' : '🔊 音效：开',
      color: ui.muted ? '#ff6b81' : '#a29bfe',
    },
    { id: 'pause:dev', label: '🛠 调试面板', color: '#feca57' },
    { id: 'pause:retry', label: '↻ 重开本关', color: '#ffd166' },
    { id: 'pause:abandon', label: '✕ 放弃本局', color: '#ff6b81' },
  ];

  const selIdx = clamp(ui.selectedIndex, 0, pauseButtons.length - 1);

  if (mobile) {
    // Mobile: 5-row structured 2-column grid -> every button is >= 40px tall & super tappable!
    const btnById = new Map(pauseButtons.map((b, idx) => [b.id, { b, idx }]));
    const rows: string[][] = [
      ['pause:resume'],
      canManualSave ? ['pause:save', 'pause:layout'] : ['pause:layout'],
      ['pause:swap_weapon_pos', 'pause:mute'],
      ['pause:dev', 'pause:retry'],
      ['pause:abandon'],
    ];
    const rowGap = tiny ? 5 : 7;
    const colBtnGap = tiny ? 5 : 7;
    const rowH = Math.min(54, Math.floor((rightH - rowGap * (rows.length - 1)) / rows.length));
    const totalGridH = rowH * rows.length + rowGap * (rows.length - 1);
    const startY = rightY + Math.max(0, Math.floor((rightH - totalGridH) / 2));
    const btnRadius = Math.min(12, Math.floor(rowH / 2));

    for (let r = 0; r < rows.length; r++) {
      const ids = rows[r];
      const by = startY + r * (rowH + rowGap);
      const colsInRow = ids.length;
      const bw = Math.floor((rightW - colBtnGap * (colsInRow - 1)) / colsInRow);

      for (let c = 0; c < colsInRow; c++) {
        const entry = btnById.get(ids[c]);
        if (!entry) continue;
        const { b, idx } = entry;
        const bx = rightX + c * (bw + colBtnGap);
        const wActual = c === colsInRow - 1 ? rightX + rightW - bx : bw;

        if (!confirmActive) {
          pushRect(ui, { id: b.id, x: bx, y: by, w: wActual, h: rowH });
        }
        const active = !confirmActive && ((showKeyHints && selIdx === idx) || ui.hoveredId === b.id);
        const isPrimary = b.id === 'pause:resume';

        drawPanel(
          ctx,
          bx,
          by,
          wActual,
          rowH,
          btnRadius,
          active ? b.color : isPrimary ? 'rgba(46, 213, 115, 0.22)' : 'rgba(255, 255, 255, 0.08)',
          active ? '#ffffff' : b.color,
          active ? 2.2 : isPrimary ? 1.8 : 1.3,
          active || isPrimary
        );

        const displayLabel = colsInRow > 1 && b.compactLabel ? b.compactLabel : b.label;
        ctx.font = `900 ${isPrimary ? (tiny ? 13 : 14.5) : tiny ? 10.5 : 12}px ${FONT_SANS}`;
        ctx.fillStyle = active ? '#140d21' : '#ffffff';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(displayLabel, bx + wActual / 2, by + rowH / 2 + 0.5, wActual - 10);
      }
    }
  } else {
    // Desktop: Vitals card + single-column action buttons
    const vitalsH = 72;
    drawPanel(ctx, rightX, rightY, rightW, vitalsH, 14, 'rgba(22, 13, 44, 0.92)', 'rgba(255, 209, 102, 0.45)', 1.4, false);

    if (run) {
      const pal = getBiomePalette(run.sectorIndex);
      ctx.font = `800 12px ${FONT_SANS}`;
      ctx.fillStyle = '#9ceeff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`第 ${formatStageCode(run.sectorIndex, run.stageIndex)} 关 · ${pal.name}`, rightX + rightW / 2, rightY + 20, rightW - 14);

      const rowY = rightY + 49;
      const segW = (rightW - 12) / 4;
      const vitals = [
        { label: `♥${run.hp}/${run.maxHp}`, color: '#ff6b81' },
        { label: `🛡${run.shield}/${run.maxShield}`, color: '#74f2ff' },
        { label: `💧${Math.floor(run.mp)}`, color: '#70a1ff' },
        { label: `🪙${run.diamonds}`, color: '#ffd166' },
      ];
      ctx.font = `800 12px ${FONT_DISPLAY}`;
      for (let i = 0; i < vitals.length; i++) {
        ctx.fillStyle = vitals[i].color;
        ctx.fillText(vitals[i].label, rightX + 6 + segW * (i + 0.5), rowY, segW - 2);
      }
    } else {
      ctx.font = `800 12px ${FONT_SANS}`;
      ctx.fillStyle = '#9ceeff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('⏸ 暂停中', rightX + rightW / 2, rightY + vitalsH / 2);
    }

    const btnStartY = rightY + vitalsH + 8;
    const btnAreaH = Math.max(120, rightY + rightH - btnStartY);
    const btnGap = pauseButtons.length >= 8 ? 6 : pauseButtons.length >= 7 ? 7 : 9;
    const btnH = Math.min(54, Math.floor((btnAreaH - btnGap * (pauseButtons.length - 1)) / pauseButtons.length));
    const totalBtnsH = btnH * pauseButtons.length + btnGap * (pauseButtons.length - 1);
    const offsetY = btnStartY + Math.max(0, Math.floor((btnAreaH - totalBtnsH) / 2));
    const allowTwoLine = btnH >= 40;
    const btnRadius = Math.min(14, Math.floor(btnH / 2));

    for (let i = 0; i < pauseButtons.length; i++) {
      const b = pauseButtons[i];
      const by = offsetY + i * (btnH + btnGap);
      if (!confirmActive) {
        pushRect(ui, { id: b.id, x: rightX, y: by, w: rightW, h: btnH });
      }
      const active = !confirmActive && (selIdx === i || ui.hoveredId === b.id);

      drawPanel(ctx, rightX, by, rightW, btnH, btnRadius, active ? b.color : 'rgba(255, 255, 255, 0.07)', active ? '#ffffff' : b.color, active ? 2.4 : 1.4, active);

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      if (b.sub && allowTwoLine) {
        ctx.font = `900 14px ${FONT_SANS}`;
        ctx.fillStyle = active ? '#140d21' : '#ffffff';
        ctx.fillText(b.label, rightX + rightW / 2, by + btnH * 0.36, rightW - 14);
        ctx.font = `700 10.5px ${FONT_SANS}`;
        ctx.fillStyle = active ? 'rgba(20, 13, 33, 0.85)' : 'rgba(195, 232, 255, 0.82)';
        ctx.fillText(b.sub, rightX + rightW / 2, by + btnH * 0.72, rightW - 14);
      } else {
        const displayLabel = !allowTwoLine && b.compactLabel ? b.compactLabel : b.label;
        ctx.font = `900 14.5px ${FONT_SANS}`;
        ctx.fillStyle = active ? '#140d21' : '#ffffff';
        ctx.fillText(displayLabel, rightX + rightW / 2, by + btnH / 2 + 0.5, rightW - 14);
      }
    }
  }

  // =========================================================================
  // TWO-STEP CONFIRMATION MODAL OVERLAY (Retry / Abandon)
  // =========================================================================
  if (ui.pauseConfirmAction === 'retry' || ui.pauseConfirmAction === 'abandon') {
    const isRetry = ui.pauseConfirmAction === 'retry';
    const accent = isRetry ? '#ffd166' : '#ff4757';
    const title = isRetry ? '重开这一关？' : '放弃本次冒险？';
    const subtext = isRetry ? '将回到本关起点重新开始' : '当前进度不会保留';
    const confirmId = isRetry ? 'pause:confirm_retry' : 'pause:confirm_abandon';
    const cancelId = 'pause:cancel_confirm';

    ctx.fillStyle = 'rgba(6, 3, 14, 0.72)';
    ctx.fillRect(0, 0, width, height);

    const modalW = clamp(width - 28, 280, 420);
    const modalH = clamp(height - 32, 162, mobile ? 174 : 216);
    const mx = Math.floor((width - modalW) / 2);
    const my = Math.floor((height - modalH) / 2);

    drawPanel(ctx, mx, my, modalW, modalH, mobile ? 16 : 20, 'rgba(22, 11, 38, 0.98)', accent, 2.5, true);

    const iconY = my + (mobile ? 28 : 38);
    ctx.beginPath();
    ctx.arc(mx + modalW / 2, iconY, mobile ? 15 : 20, 0, Math.PI * 2);
    ctx.fillStyle = `${accent}26`;
    ctx.fill();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.font = `900 ${mobile ? 15 : 20}px ${FONT_SANS}`;
    ctx.fillStyle = accent;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(isRetry ? '↻' : '⚠', mx + modalW / 2, iconY + 1);

    ctx.font = `900 ${mobile ? 16.5 : 21}px ${FONT_SANS}`;
    ctx.fillStyle = '#ffffff';
    ctx.fillText(title, mx + modalW / 2, my + (mobile ? 62 : 82));

    ctx.font = `700 ${mobile ? 11.5 : 13.5}px ${FONT_SANS}`;
    ctx.fillStyle = isRetry ? '#ffeaa7' : '#ffb8c6';
    ctx.fillText(subtext, mx + modalW / 2, my + (mobile ? 86 : 110), modalW - 28);

    const mBtnGap = 12;
    const mBtnW = Math.floor((modalW - 36 - mBtnGap) / 2);
    const mBtnH = mobile ? 38 : 46;
    const mBtnY = my + modalH - mBtnH - (mobile ? 18 : 30);
    const confirmX = mx + 18;
    const cancelX = confirmX + mBtnW + mBtnGap;

    pushRect(ui, { id: confirmId, x: confirmX, y: mBtnY, w: mBtnW, h: mBtnH });
    pushRect(ui, { id: cancelId, x: cancelX, y: mBtnY, w: mBtnW, h: mBtnH });

    const confirmHov = ui.hoveredId === confirmId;
    const cancelHov = ui.hoveredId === cancelId;

    drawPanel(ctx, confirmX, mBtnY, mBtnW, mBtnH, mBtnH / 2, confirmHov ? '#ffffff' : accent, '#ffffff', confirmHov ? 2.4 : 1.7, true);
    ctx.font = `900 ${mobile ? 13 : 15}px ${FONT_SANS}`;
    ctx.fillStyle = isRetry || confirmHov ? '#140d21' : '#ffffff';
    ctx.fillText('✓ 确认', confirmX + mBtnW / 2, mBtnY + mBtnH / 2 + 0.5);

    drawPanel(ctx, cancelX, mBtnY, mBtnW, mBtnH, mBtnH / 2, cancelHov ? 'rgba(255, 255, 255, 0.22)' : 'rgba(255, 255, 255, 0.08)', cancelHov ? '#ffffff' : 'rgba(255, 255, 255, 0.36)', cancelHov ? 2.2 : 1.4, false);
    ctx.font = `900 ${mobile ? 13 : 15}px ${FONT_SANS}`;
    ctx.fillStyle = '#ffffff';
    ctx.fillText('取消', cancelX + mBtnW / 2, mBtnY + mBtnH / 2 + 0.5);

    if (showKeyHints) {
      ctx.font = `700 11px ${FONT_SANS}`;
      ctx.fillStyle = 'rgba(220, 214, 240, 0.65)';
      ctx.fillText('Enter 确认 · Esc 取消', mx + modalW / 2, my + modalH - 11);
    }
  }

  if (showKeyHints) {
    drawFooterHint(
      ctx,
      width,
      height,
      confirmActive ? 'Enter 确认 · Esc 取消' : '↑ / ↓ 选择 · Enter 确认 · Esc 继续'
    );
  }
  void compact;
}

// ============================================================================
// Screen 8: VICTORY & GAME_OVER
// ============================================================================

function renderEndScreen(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  victory: boolean,
  run: RunState | null,
  ui: UiState,
  time: number
): void {
  const palette = getBiomePalette(run ? run.sectorIndex : 0);
  const { portrait, mobile, tiny, showKeyHints } = getViewportMode(width, height, ui);
  const isTrue = victory && ui.trueVictory;
  drawMenuBackdrop(
    ctx,
    width,
    height,
    palette,
    time,
    isTrue ? 'true_victory' : victory ? 'victory' : 'gameover'
  );
  const muteRect = drawGlobalMutePill(ctx, width, ui, mobile);

  const cx = width / 2;
  const accent = isTrue ? '#ff3ea5' : victory ? '#ffd166' : '#ff6b81';
  const badgeText = isTrue ? '真结局 · 虚空深渊' : victory ? '凯旋通关' : '旅途暂歇';
  const headlineText = isTrue
    ? '噬星古神已被喂饱，群星归于安宁'
    : victory
      ? '巨兽心满意足，星海为你闪耀'
      : '巨兽还在等下一顿星际大餐';

  const btns = victory
    ? [
        { id: 'end:new_run', label: '再来一局', color: '#2ed573' },
        { id: 'end:title', label: '返回标题', color: '#5cf2ff' },
      ]
    : [
        { id: 'end:retry_stage', label: '重开本关', color: '#ffd166' },
        { id: 'end:new_run', label: '重新开始', color: '#2ed573' },
        { id: 'end:title', label: '返回标题', color: '#5cf2ff' },
      ];
  const selIdx = clamp(ui.selectedIndex, 0, btns.length - 1);

  const ownedRelics: RelicDef[] = [];
  if (run) {
    for (const [relicId, cnt] of Object.entries(run.relicCounts)) {
      if (cnt > 0) {
        const def = getRelicById(relicId);
        if (def) ownedRelics.push(def);
      }
    }
  }

  // =========================================================================
  // MOBILE LANDSCAPE: Compact Header + 2-Column Recap Card + Bottom Buttons
  // =========================================================================
  if (mobile && !portrait) {
    const padX = 10;
    const headY = 6;
    const headH = 30;
    const headMaxW = muteRect.x - padX - 8;

    const badgeW = isTrue ? 116 : 82;
    drawPill(ctx, padX, headY + 4, badgeW, 22, 'rgba(18, 10, 34, 0.88)', accent, 1.5);
    ctx.font = `900 10.5px ${FONT_DISPLAY}`;
    ctx.fillStyle = accent;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(badgeText, padX + badgeW / 2, headY + 15.5);

    ctx.font = `900 ${tiny ? 15 : 18}px ${FONT_SANS}`;
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'left';
    ctx.fillText(headlineText, padX + badgeW + 10, headY + 15.5, Math.max(120, headMaxW - badgeW - 12));

    const btnH = tiny ? 36 : 42;
    const btnY = height - 8 - btnH;
    const cardY = headY + headH + 6;
    const cardH = Math.max(150, btnY - cardY - 8);
    const cardW = Math.min(width - padX * 2, 780);
    const cardX = Math.floor(cx - cardW / 2);

    drawPanel(ctx, cardX, cardY, cardW, cardH, 15, 'rgba(16, 10, 30, 0.92)', accent, 2, true);

    if (run) {
      const ch = getCharacter(run.characterId);
      const cp = tiny ? 10 : 14;
      const colGap = tiny ? 10 : 16;
      const innerW = cardW - cp * 2;
      const leftW = Math.floor((innerW - colGap) * 0.49);
      const rightW = innerW - colGap - leftW;
      const leftX = cardX + cp;
      const rightX = leftX + leftW + colGap;

      // Vertical divider
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(rightX - colGap / 2, cardY + 10);
      ctx.lineTo(rightX - colGap / 2, cardY + cardH - 10);
      ctx.stroke();

      // LEFT: Portrait + Identity + Progress + 2x2 Stats Grid
      const portR = tiny ? 20 : 24;
      drawCharacterPortrait(ctx, ch, leftX + portR + 2, cardY + cp + portR, tiny ? 0.68 : 0.82, time, victory);
      const idX = leftX + portR * 2 + 10;
      const idW = Math.max(60, leftX + leftW - idX);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.font = `900 ${tiny ? 14.5 : 17}px ${FONT_SANS}`;
      ctx.fillStyle = '#ffffff';
      ctx.fillText(`${ch.name} · ${ch.title}`, idX, cardY + cp + 2, idW);
      ctx.font = `700 ${tiny ? 10 : 11.5}px ${FONT_SANS}`;
      ctx.fillStyle = accent;
      ctx.fillText(
        `第 ${run.sectorIndex + 1} 星域 ${formatStageCode(run.sectorIndex, run.stageIndex)} · ${getBiomePalette(run.sectorIndex).name}`,
        idX,
        cardY + cp + (tiny ? 22 : 26),
        idW
      );

      const relicTotal = Object.values(run.relicCounts).reduce((a, b) => a + b, 0);
      const statItems = [
        { label: '通过关卡', value: `${run.stagesCleared}`, color: '#5cf2ff' },
        { label: '击退敌人', value: `${run.totalKills}`, color: '#ff6b81' },
        { label: '结余金币', value: `🪙 ${run.diamonds}`, color: '#ffd166' },
        { label: '觉醒天赋', value: `${relicTotal}`, color: '#a29bfe' },
      ];
      const statsTop = cardY + cp + portR * 2 + (tiny ? 8 : 12);
      const statsAvailH = Math.max(72, cardY + cardH - cp - statsTop);
      const sGap = 6;
      const sCellW = Math.floor((leftW - sGap) / 2);
      const sCellH = Math.min(54, Math.floor((statsAvailH - sGap) / 2));

      for (let i = 0; i < statItems.length; i++) {
        const st = statItems[i];
        const sx = leftX + (i % 2) * (sCellW + sGap);
        const sy = statsTop + Math.floor(i / 2) * (sCellH + sGap);
        drawPanel(ctx, sx, sy, sCellW, sCellH, 9, 'rgba(255, 255, 255, 0.06)', st.color, 1.2, false);
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = `700 ${tiny ? 9.5 : 10.5}px ${FONT_SANS}`;
        ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
        ctx.fillText(st.label, sx + sCellW / 2, sy + sCellH * 0.3);
        ctx.font = `900 ${tiny ? 14 : 16.5}px ${FONT_DISPLAY}`;
        ctx.fillStyle = st.color;
        ctx.fillText(st.value, sx + sCellW / 2, sy + sCellH * 0.7, sCellW - 8);
      }

      // RIGHT: Final Weapons + Talents Recap + Best Record Footer
      let ry = cardY + cp;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.font = `800 ${tiny ? 10.5 : 11.5}px ${FONT_SANS}`;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
      ctx.fillText('携带武器', rightX, ry);
      ry += tiny ? 16 : 19;

      const wPillH = tiny ? 22 : 25;
      for (const w of run.weapons.slice(0, 2)) {
        const wd = getWeaponDef(w.weaponId);
        const rar = RARITY_META[w.rarity];
        const modTxt =
          w.mods.length > 0
            ? ` [${w.mods.map((m) => STAR_CORE_MODS[m].icon + STAR_CORE_MODS[m].name.slice(0, 2)).join(' ')}]`
            : '';
        const txt = `${wd.name} (${rar.label})${modTxt}`;
        drawPill(ctx, rightX, ry, rightW, wPillH, `${rar.color}18`, rar.color, 1.2);
        ctx.font = `800 ${tiny ? 10.5 : 11.5}px ${FONT_SANS}`;
        ctx.fillStyle = rar.color;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(txt, rightX + rightW / 2, ry + wPillH / 2 + 0.5, rightW - 14);
        ry += wPillH + 5;
      }

      ry += 4;
      const bestFootY = cardY + cardH - cp;
      if (ry + 30 < bestFootY) {
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.font = `800 ${tiny ? 10 : 11}px ${FONT_SANS}`;
        ctx.fillStyle = '#c7a4ff';
        ctx.fillText(`觉醒天赋 (${ownedRelics.length})`, rightX, ry);
        ry += 16;

        const chipAreaH = bestFootY - 18 - ry;
        if (ownedRelics.length === 0) {
          ctx.font = `700 10.5px ${FONT_SANS}`;
          ctx.fillStyle = 'rgba(220, 214, 240, 0.5)';
          ctx.fillText('本局未获取天赋', rightX, ry);
        } else if (chipAreaH >= 18) {
          const cols = 2;
          const cGap = 5;
          const chipW = Math.floor((rightW - cGap) / cols);
          const chipH = 19;
          const maxRows = Math.max(1, Math.min(3, Math.floor((chipAreaH + cGap) / (chipH + cGap))));
          const maxChips = Math.min(ownedRelics.length, cols * maxRows);
          for (let i = 0; i < maxChips; i++) {
            const rel = ownedRelics[i];
            const cxChip = rightX + (i % cols) * (chipW + cGap);
            const cyChip = ry + Math.floor(i / cols) * (chipH + cGap);
            drawPill(ctx, cxChip, cyChip, chipW, chipH, `${rel.color}1e`, `${rel.color}88`, 1);
            ctx.font = `800 9.5px ${FONT_SANS}`;
            ctx.fillStyle = '#ffffff';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(`${rel.icon} ${rel.name}`, cxChip + chipW / 2, cyChip + chipH / 2 + 0.5, chipW - 8);
          }
        }
      }

      ctx.font = `700 ${tiny ? 10 : 11}px ${FONT_SANS}`;
      ctx.fillStyle = '#ffeaa7';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'bottom';
      ctx.fillText(`历史最佳：星域 ${ui.bestSector} · ${ui.bestStages} 关`, cardX + cardW - cp, bestFootY);
    }

    // Bottom Action Buttons
    const btnGap = 10;
    const btnW = Math.floor((cardW - btnGap * (btns.length - 1)) / btns.length);
    for (let i = 0; i < btns.length; i++) {
      const b = btns[i];
      const bx = cardX + i * (btnW + btnGap);
      pushRect(ui, { id: b.id, x: bx, y: btnY, w: btnW, h: btnH });
      const active = ui.hoveredId === b.id;
      drawPanel(ctx, bx, btnY, btnW, btnH, btnH / 2, active ? b.color : 'rgba(18, 10, 34, 0.9)', active ? '#ffffff' : b.color, active ? 2.4 : 1.7, true);
      ctx.font = `900 ${tiny ? 13 : 14.5}px ${FONT_SANS}`;
      ctx.fillStyle = active ? '#140d21' : '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(b.label, bx + btnW / 2, btnY + btnH / 2 + 0.5, btnW - 14);
    }
    return;
  }

  // =========================================================================
  // MOBILE PORTRAIT: Stacked Recap + Action Buttons
  // =========================================================================
  if (portrait) {
    const padX = 14;
    const innerW = width - padX * 2;
    drawPill(ctx, cx - 84, muteRect.y + muteRect.h + 8, 168, 24, 'rgba(18, 10, 34, 0.88)', accent, 1.6);
    ctx.font = `900 11.5px ${FONT_DISPLAY}`;
    ctx.fillStyle = accent;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(badgeText, cx, muteRect.y + muteRect.h + 20.5);

    ctx.font = `900 21px ${FONT_SANS}`;
    ctx.fillStyle = '#ffffff';
    ctx.fillText(headlineText, cx, muteRect.y + muteRect.h + 52, innerW);

    const btnH = 44;
    const btnGap = 10;
    const btnBlockH = btns.length * btnH + (btns.length - 1) * btnGap;
    const btnsStartY = height - 18 - btnBlockH;

    const cardY = muteRect.y + muteRect.h + 74;
    const cardH = Math.max(220, btnsStartY - cardY - 14);
    drawPanel(ctx, padX, cardY, innerW, cardH, 16, 'rgba(16, 10, 30, 0.92)', accent, 2, true);

    if (run) {
      const ch = getCharacter(run.characterId);
      drawCharacterPortrait(ctx, ch, padX + 42, cardY + 42, 0.9, time, victory);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.font = `900 18px ${FONT_SANS}`;
      ctx.fillStyle = '#ffffff';
      ctx.fillText(`${ch.name} · ${ch.title}`, padX + 82, cardY + 18, innerW - 94);
      ctx.font = `700 12px ${FONT_SANS}`;
      ctx.fillStyle = accent;
      ctx.fillText(`第 ${run.sectorIndex + 1} 星域 ${formatStageCode(run.sectorIndex, run.stageIndex)}`, padX + 82, cardY + 46, innerW - 94);

      const relicTotal = Object.values(run.relicCounts).reduce((a, b) => a + b, 0);
      const statItems = [
        { label: '通过关卡', value: `${run.stagesCleared}`, color: '#5cf2ff' },
        { label: '击退敌人', value: `${run.totalKills}`, color: '#ff6b81' },
        { label: '结余金币', value: `🪙 ${run.diamonds}`, color: '#ffd166' },
        { label: '觉醒天赋', value: `${relicTotal}`, color: '#a29bfe' },
      ];
      const sGap = 8;
      const sW = Math.floor((innerW - 28 - sGap) / 2);
      const sH = 54;
      for (let i = 0; i < statItems.length; i++) {
        const st = statItems[i];
        const sx = padX + 14 + (i % 2) * (sW + sGap);
        const sy = cardY + 86 + Math.floor(i / 2) * (sH + sGap);
        drawPanel(ctx, sx, sy, sW, sH, 10, 'rgba(255, 255, 255, 0.06)', st.color, 1.3, false);
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = `700 11px ${FONT_SANS}`;
        ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
        ctx.fillText(st.label, sx + sW / 2, sy + 16);
        ctx.font = `900 18px ${FONT_DISPLAY}`;
        ctx.fillStyle = st.color;
        ctx.fillText(st.value, sx + sW / 2, sy + 38);
      }

      let wy = cardY + 216;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.font = `800 12px ${FONT_SANS}`;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
      ctx.fillText('携带武器', padX + 14, wy);
      wy += 20;
      for (const w of run.weapons.slice(0, 2)) {
        const wd = getWeaponDef(w.weaponId);
        const rar = RARITY_META[w.rarity];
        drawPill(ctx, padX + 14, wy, innerW - 28, 26, `${rar.color}18`, rar.color, 1.2);
        ctx.font = `800 12px ${FONT_SANS}`;
        ctx.fillStyle = rar.color;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`${wd.name} (${rar.label})`, cx, wy + 13.5, innerW - 44);
        wy += 32;
      }

      ctx.font = `700 11.5px ${FONT_SANS}`;
      ctx.fillStyle = '#ffeaa7';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillText(`历史最佳：星域 ${ui.bestSector} · ${ui.bestStages} 关`, cx, cardY + cardH - 12);
    }

    for (let i = 0; i < btns.length; i++) {
      const b = btns[i];
      const by = btnsStartY + i * (btnH + btnGap);
      pushRect(ui, { id: b.id, x: padX, y: by, w: innerW, h: btnH });
      const active = ui.hoveredId === b.id;
      drawPanel(ctx, padX, by, innerW, btnH, btnH / 2, active ? b.color : 'rgba(18, 10, 34, 0.9)', active ? '#ffffff' : b.color, active ? 2.6 : 1.8, true);
      ctx.font = `900 15px ${FONT_SANS}`;
      ctx.fillStyle = active ? '#140d21' : '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(b.label, cx, by + btnH / 2 + 0.5);
    }
    return;
  }

  // =========================================================================
  // DESKTOP: Grand Celebratory Banner + Summary Card + Bottom Buttons
  // =========================================================================
  drawPill(ctx, cx - 120, 38, 240, 30, 'rgba(18, 10, 34, 0.88)', accent, 2);
  ctx.font = `900 13px ${FONT_DISPLAY}`;
  ctx.fillStyle = accent;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(badgeText, cx, 53.5);

  ctx.font = `900 34px ${FONT_SANS}`;
  ctx.fillStyle = '#ffffff';
  ctx.fillText(headlineText, cx, 108, width - 64);

  const btnH = 50;
  const footerReserve = showKeyHints ? 48 : 22;
  const maxBtnY = height - footerReserve - btnH;
  const cardW = Math.min(width - 64, 720);
  const cardY = 148;
  const cardH = Math.min(290, Math.max(220, maxBtnY - cardY - 24));
  const cardX = cx - cardW / 2;

  drawPanel(ctx, cardX, cardY, cardW, cardH, 20, 'rgba(16, 10, 30, 0.9)', accent, 2.2, true);

  if (run) {
    const ch = getCharacter(run.characterId);
    drawCharacterPortrait(ctx, ch, cardX + 76, cardY + 72, 1.15, time, victory);

    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.font = `900 22px ${FONT_SANS}`;
    ctx.fillStyle = '#ffffff';
    ctx.fillText(`${ch.name} · ${ch.title}`, cardX + 138, cardY + 34, cardW - 156);

    ctx.font = `700 13px ${FONT_SANS}`;
    ctx.fillStyle = accent;
    ctx.fillText(
      `到达进度：第 ${run.sectorIndex + 1} 星域 ${formatStageCode(run.sectorIndex, run.stageIndex)} (${getBiomePalette(run.sectorIndex).name})`,
      cardX + 138,
      cardY + 66,
      cardW - 156
    );

    const relicTotal = Object.values(run.relicCounts).reduce((a, b) => a + b, 0);
    const statItems = [
      { label: '通过关卡', value: `${run.stagesCleared}`, color: '#5cf2ff' },
      { label: '击退敌人', value: `${run.totalKills}`, color: '#ff6b81' },
      { label: '结余金币', value: `🪙 ${run.diamonds}`, color: '#ffd166' },
      { label: '天赋', value: `${relicTotal}`, color: '#a29bfe' },
    ];

    const statW = (cardW - 48 - 30) / 4;
    for (let i = 0; i < statItems.length; i++) {
      const st = statItems[i];
      const sx = cardX + 24 + i * (statW + 10);
      const sy = cardY + 120;
      drawPanel(ctx, sx, sy, statW, 66, 12, 'rgba(255, 255, 255, 0.06)', st.color, 1.4, false);
      ctx.font = `700 11px ${FONT_SANS}`;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText(st.label, sx + statW / 2, sy + 12);
      ctx.font = `900 20px ${FONT_DISPLAY}`;
      ctx.fillStyle = st.color;
      ctx.fillText(st.value, sx + statW / 2, sy + 32);
    }

    ctx.textAlign = 'left';
    ctx.font = `800 12px ${FONT_SANS}`;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
    ctx.fillText('携带武器', cardX + 24, cardY + 204);

    let wx = cardX + 24;
    for (const w of run.weapons) {
      const wd = getWeaponDef(w.weaponId);
      const rar = RARITY_META[w.rarity];
      const modTxt =
        w.mods.length > 0
          ? ` [${w.mods.map((m) => STAR_CORE_MODS[m].icon + STAR_CORE_MODS[m].name.slice(0, 2)).join(' ')}]`
          : '';
      const txt = `${wd.name} (${rar.label})${modTxt}`;
      ctx.font = `800 12px ${FONT_SANS}`;
      const pw = Math.min(cardW / 2 - 30, ctx.measureText(txt).width + 20);
      drawPill(ctx, wx, cardY + 226, pw, 26, 'rgba(255, 255, 255, 0.08)', rar.color, 1.3);
      ctx.fillStyle = rar.color;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(txt, wx + pw / 2, cardY + 239.5, pw - 10);
      wx += pw + 10;
    }

    ctx.font = `700 11.5px ${FONT_SANS}`;
    ctx.fillStyle = '#ffeaa7';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'bottom';
    ctx.fillText(`历史最佳：星域 ${ui.bestSector} · ${ui.bestStages} 关`, cardX + cardW - 22, cardY + cardH - 12);
  }

  const btnGap = 18;
  const btnW = victory ? 220 : Math.min(200, Math.floor((width - 80 - btnGap * 2) / 3));
  const btnY = Math.min(maxBtnY, cardY + cardH + 28);
  const totalBtnsW = btnW * btns.length + btnGap * (btns.length - 1);
  const startBtnX = cx - totalBtnsW / 2;

  for (let i = 0; i < btns.length; i++) {
    const b = btns[i];
    const bx = startBtnX + i * (btnW + btnGap);
    pushRect(ui, { id: b.id, x: bx, y: btnY, w: btnW, h: btnH });
    const active = selIdx === i || ui.hoveredId === b.id;

    drawPanel(ctx, bx, btnY, btnW, btnH, 25, active ? b.color : 'rgba(18, 10, 34, 0.88)', active ? '#ffffff' : b.color, active ? 2.8 : 1.8, true);
    ctx.font = `900 15px ${FONT_SANS}`;
    ctx.fillStyle = active ? '#140d21' : '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(b.label, bx + btnW / 2, btnY + btnH / 2 + 0.5, btnW - 18);
  }

  if (showKeyHints) {
    drawFooterHint(
      ctx,
      width,
      height,
      victory
        ? 'Enter 再来一局 · Esc 返回标题'
        : '← / → 选择 · Enter 确认 · Esc 返回标题'
    );
  }
}

// ============================================================================
// Main Menu Screen Router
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
  // Always rebuild clickable button regions cleanly each frame
  ui.clickRects.length = 0;

  ctx.save();
  switch (screen) {
    case 'TITLE':
      renderTitleScreen(ctx, width, height, ui, time);
      break;
    case 'CHAR_SELECT':
      renderCharSelectScreen(ctx, width, height, ui, time);
      break;
    case 'SAVES':
      renderSavesScreen(ctx, width, height, ui, time);
      break;
    case 'HISTORY':
      renderHistoryScreen(ctx, width, height, ui, time);
      break;
    case 'TUTORIAL_DONE':
      renderTutorialDoneScreen(ctx, width, height, ui, time);
      break;
    case 'REWARD':
      if (run) renderRewardScreen(ctx, width, height, run, ui, time);
      else renderTitleScreen(ctx, width, height, ui, time);
      break;
    case 'SHOP':
      if (run) renderShopScreen(ctx, width, height, run, ui, time);
      else renderTitleScreen(ctx, width, height, ui, time);
      break;
    case 'SACRIFICE':
      if (run) renderSacrificeScreen(ctx, width, height, run, ui, time);
      else renderTitleScreen(ctx, width, height, ui, time);
      break;
    case 'SECTOR3_CHOICE':
      if (run) renderSector3ChoiceScreen(ctx, width, height, run, ui, time);
      else renderTitleScreen(ctx, width, height, ui, time);
      break;
    case 'PAUSED':
      renderPausedOverlay(ctx, width, height, run, ui, time);
      break;
    case 'VICTORY':
      renderEndScreen(ctx, width, height, true, run, ui, time);
      break;
    case 'GAME_OVER':
      renderEndScreen(ctx, width, height, false, run, ui, time);
      break;
    case 'PLAYING':
      break;
  }
  drawSaveToast(ctx, width, ui);
  ctx.restore();
}
