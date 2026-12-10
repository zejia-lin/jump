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

function drawGlobalMutePill(
  ctx: CanvasRenderingContext2D,
  width: number,
  ui: UiState
): void {
  const w = 82;
  const h = 28;
  const x = width - w - 16;
  const y = 14;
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
  ctx.font = `800 11.5px ${FONT_SANS}`;
  ctx.fillStyle = ui.muted ? '#ffb8c2' : '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(ui.muted ? '🔇 静音' : '🔊 音效', x + w / 2, y + h / 2 + 0.5);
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
  drawMenuBackdrop(ctx, width, height, palette, time, 'normal');
  drawGlobalMutePill(ctx, width, ui);

  const cx = width / 2;
  const compact = height < 500 || width < 820;
  const recentSave = getMostRecentSaveSlot(ui.saveSlots);
  const saveCount = ui.saveSlots.filter((s): s is SaveSlotData => s !== null).length;
  const historyCount = ui.clearHistory.length;
  const pulse = 0.5 + 0.5 * Math.sin(time * 4.5);

  // Title Header
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const titleSize = compact
    ? clamp(width * 0.042, 23, 34)
    : clamp(width * 0.044, 36, 54);
  const titleY = compact ? 30 : 62;
  ctx.font = `900 ${titleSize}px ${FONT_DISPLAY}`;
  ctx.fillStyle = 'rgba(20, 12, 36, 0.72)';
  ctx.fillText('THEY NEED TO BE FED', cx + 3.5, titleY + 3.5);
  ctx.fillStyle = '#ffffff';
  ctx.fillText('THEY NEED TO BE FED', cx, titleY);

  // Tagline Pill
  const tagline = '跃入引力海，喂饱星际巨兽';
  ctx.font = `800 ${compact ? 11.5 : 13.5}px ${FONT_SANS}`;
  const tagH = compact ? 22 : 28;
  const tagY = compact ? 50 : 94;
  const badgeW = Math.min(width - 40, Math.max(compact ? 196 : 240, ctx.measureText(tagline).width + 38));
  drawPill(ctx, cx - badgeW / 2, tagY, badgeW, tagH, 'rgba(20, 12, 36, 0.88)', '#5cf2ff', 1.7);
  ctx.fillStyle = '#5cf2ff';
  ctx.fillText(tagline, cx, tagY + tagH / 2 + 0.5);
  ctx.restore();

  // Bottom Anchor Calculations (zero overlap on 660x360 and 1280x720)
  const showDesktopGuide = !ui.isTouchUi && height >= 560;
  const bottomReserve = ui.isTouchUi
    ? compact
      ? 12
      : 24
    : showDesktopGuide
      ? 92
      : 42;

  // Secondary Row: 3 sleek compact buttons (新手引导 / 存档槽 / 通关记录)
  const secH = compact ? 34 : 42;
  const secGap = compact ? 10 : 14;
  const secBtnW = compact
    ? clamp(Math.floor((width - 48 - secGap * 2) / 3), 114, 158)
    : 162;
  const secTotalW = secBtnW * 3 + secGap * 2;
  const secStartX = Math.floor(cx - secTotalW / 2);
  const secY = Math.floor(height - bottomReserve - secH);

  // Primary Row directly above Secondary Row
  const rowGap = compact ? 9 : 14;
  const priH = compact ? (recentSave ? 48 : 44) : recentSave ? 58 : 54;
  const priY = secY - rowGap - priH;

  // Animated Diorama fitted cleanly between Tagline and Primary Row
  const bestPillH = ui.bestSector > 0 ? (compact ? 22 : 26) : 0;
  const bestPillGap = bestPillH > 0 ? (compact ? 7 : 12) : 0;
  const availTop = tagY + tagH + (compact ? 6 : 12);
  const availBottom = priY - bestPillH - bestPillGap - (compact ? 6 : 12);
  const availH = Math.max(66, availBottom - availTop);
  const dioramaR = clamp(availH / 3.35, 32, 78);
  const dioramaY = availTop + availH * 0.5;

  drawMiniTitleDiorama(ctx, cx, dioramaY, dioramaR, palette, time);

  // Best Record Pill (if exists)
  if (ui.bestSector > 0) {
    const recText = `最佳旅程：第 ${ui.bestSector} 星域 · 通关 ${ui.bestStages} 关`;
    ctx.font = `800 ${compact ? 11 : 12.5}px ${FONT_SANS}`;
    const rw = Math.min(width - 40, ctx.measureText(recText).width + 28);
    const ry = priY - bestPillGap - bestPillH;
    drawPill(
      ctx,
      cx - rw / 2,
      ry,
      rw,
      bestPillH,
      'rgba(20, 12, 36, 0.86)',
      '#ffd166',
      1.5
    );
    ctx.fillStyle = '#ffeaa7';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(recText, cx, ry + bestPillH / 2 + 0.5, rw - 16);
  }

  // Render Primary Row
  if (recentSave) {
    const priGap = compact ? 10 : 16;
    const contW = compact ? clamp(Math.floor(width * 0.37), 204, 248) : 292;
    const newW = compact ? clamp(Math.floor(width * 0.22), 124, 152) : 172;
    const totalPriW = contW + priGap + newW;
    const contX = Math.floor(cx - totalPriW / 2);
    const newX = contX + contW + priGap;

    const recentChar = getCharacter(recentSave.run.characterId);
    const contSub = `${recentChar.name} · 第 ${formatStageCode(recentSave.run.sectorIndex, recentSave.run.stageIndex)} 关`;

    // Primary: 继续星旅 (title:continue)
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
    ctx.font = `900 ${compact ? 15.5 : 18.5}px ${FONT_SANS}`;
    ctx.fillStyle = contHov ? '#140c24' : '#ffffff';
    ctx.fillText('继续星旅', contX + contW / 2, priY + priH * 0.37, contW - 24);
    ctx.font = `700 ${compact ? 10 : 11.5}px ${FONT_SANS}`;
    ctx.fillStyle = contHov ? 'rgba(20, 12, 36, 0.85)' : '#9ceeff';
    ctx.fillText(contSub, contX + contW / 2, priY + priH * 0.74, contW - 24);

    // Secondary Primary: 新的冒险 (title:start)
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
    ctx.font = `900 ${compact ? 14.5 : 17}px ${FONT_SANS}`;
    ctx.fillStyle = newHov ? '#140c24' : '#ffeaa7';
    ctx.fillText('新的冒险', newX + newW / 2, priY + priH / 2 + 0.5, newW - 18);
  } else {
    const startW = compact ? 236 : 300;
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
    ctx.font = `900 ${compact ? 16.5 : 19}px ${FONT_SANS}`;
    ctx.fillStyle = startHov ? '#140c24' : '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('开始冒险', cx, priY + priH / 2 + 0.5);
  }

  // Render Secondary Row (3 buttons)
  const secondaryBtns: {
    id: string;
    label: string;
    accent: string;
    badge?: string;
    highlightNew?: boolean;
  }[] = [
    {
      id: 'title:tutorial',
      label: '新手引导',
      accent: !ui.tutorialCompleted ? '#ffd166' : '#a29bfe',
      highlightNew: !ui.tutorialCompleted,
    },
    {
      id: 'title:saves',
      label: '存档槽',
      accent: '#5cf2ff',
      badge: saveCount > 0 ? `${saveCount}/${SAVE_SLOT_COUNT}` : undefined,
    },
    {
      id: 'title:history',
      label: '通关记录',
      accent: '#ffd166',
      badge: historyCount > 0 ? `${historyCount}` : undefined,
    },
  ];

  for (let i = 0; i < secondaryBtns.length; i++) {
    const btn = secondaryBtns[i];
    const bx = secStartX + i * (secBtnW + secGap);
    const hov = ui.hoveredId === btn.id;
    pushRect(ui, { id: btn.id, x: bx, y: secY, w: secBtnW, h: secH });

    ctx.save();
    if (btn.highlightNew && !hov) {
      ctx.shadowColor = `rgba(255, 209, 102, ${0.28 + pulse * 0.28})`;
      ctx.shadowBlur = 14;
    }
    drawPanel(
      ctx,
      bx,
      secY,
      secBtnW,
      secH,
      secH / 2,
      hov
        ? btn.accent
        : btn.highlightNew
          ? 'rgba(42, 27, 20, 0.9)'
          : 'rgba(20, 12, 36, 0.86)',
      hov ? '#ffffff' : btn.highlightNew ? '#ffd166' : 'rgba(255, 255, 255, 0.28)',
      hov ? 2.4 : btn.highlightNew ? 1.8 + pulse * 0.6 : 1.5,
      false
    );
    ctx.restore();

    ctx.font = `800 ${compact ? 12 : 13.5}px ${FONT_SANS}`;
    const labelW = ctx.measureText(btn.label).width;

    if (btn.badge) {
      ctx.font = `900 ${compact ? 9.5 : 10.5}px ${FONT_DISPLAY}`;
      const badgeTextW = ctx.measureText(btn.badge).width;
      const bPillW = Math.max(compact ? 24 : 28, badgeTextW + 12);
      const bPillH = compact ? 16 : 19;
      const gap = 6;
      const groupW = labelW + gap + bPillW;
      const groupX = bx + (secBtnW - groupW) / 2;

      ctx.font = `800 ${compact ? 12 : 13.5}px ${FONT_SANS}`;
      ctx.fillStyle = hov ? '#140c24' : '#ffffff';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(btn.label, groupX, secY + secH / 2 + 0.5);

      const pillX = groupX + labelW + gap;
      const pillY = secY + (secH - bPillH) / 2;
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
      ctx.font = `900 ${compact ? 9.5 : 10.5}px ${FONT_DISPLAY}`;
      ctx.fillStyle = hov ? '#140c24' : btn.accent;
      ctx.textAlign = 'center';
      ctx.fillText(btn.badge, pillX + bPillW / 2, pillY + bPillH / 2 + 0.5);
    } else if (btn.highlightNew) {
      const starR = compact ? 5.2 : 6.2;
      const gap = 6;
      const groupW = starR * 2 + gap + labelW;
      const groupX = bx + (secBtnW - groupW) / 2;

      drawStarIcon(
        ctx,
        groupX + starR,
        secY + secH / 2,
        starR,
        starR * 0.48,
        5,
        hov ? '#140c24' : '#ffd166'
      );

      ctx.font = `800 ${compact ? 12 : 13.5}px ${FONT_SANS}`;
      ctx.fillStyle = hov ? '#140c24' : '#fff4cf';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(btn.label, groupX + starR * 2 + gap, secY + secH / 2 + 0.5);

      // Subtle warm golden dot indicator on top-right edge
      if (!hov) {
        ctx.save();
        ctx.fillStyle = '#ffd166';
        ctx.strokeStyle = '#140c24';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(bx + secBtnW - 9, secY + 5, 4 + pulse * 0.9, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    } else {
      ctx.font = `800 ${compact ? 12 : 13.5}px ${FONT_SANS}`;
      ctx.fillStyle = hov ? '#140c24' : '#eef2ff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(btn.label, bx + secBtnW / 2, secY + secH / 2 + 0.5, secBtnW - 14);
    }
  }

  // Desktop-only subtle keyboard guide (completely hidden on Touch / Mobile UI)
  if (!ui.isTouchUi) {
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
  drawMenuBackdrop(ctx, width, height, palette, time, 'normal');
  drawGlobalMutePill(ctx, width, ui);

  const cx = width / 2;
  const compact = height < 500 || width < 820;

  // Header
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `900 ${compact ? 21 : 32}px ${FONT_SANS}`;
  ctx.fillStyle = 'rgba(20, 12, 36, 0.7)';
  ctx.fillText('星海存档', cx + 2.5, (compact ? 22 : 44) + 2.5);
  ctx.fillStyle = '#ffffff';
  ctx.fillText('星海存档', cx, compact ? 22 : 44);

  ctx.font = `700 ${compact ? 11 : 13.5}px ${FONT_SANS}`;
  ctx.fillStyle = '#9ceeff';
  ctx.fillText('最多保存 3 份独立旅途', cx, compact ? 42 : 76);
  ctx.restore();

  // Bottom Back Button
  const footerReserve = ui.isTouchUi ? (compact ? 10 : 18) : compact ? 38 : 48;
  const backH = compact ? 34 : 44;
  const backW = compact ? 136 : 184;
  const backX = Math.floor(cx - backW / 2);
  const backY = Math.floor(height - footerReserve - backH);

  // 3 Vertical Cards side-by-side
  const cardsTop = compact ? 58 : 104;
  const cardsBottom = backY - (compact ? 10 : 20);
  const availCardsH = Math.max(180, cardsBottom - cardsTop);
  const cardH = Math.min(availCardsH, compact ? 256 : 436);
  const cardY = Math.floor(cardsTop + (availCardsH - cardH) / 2);

  const cardGap = compact ? 10 : 22;
  const maxRowW = compact ? width - 24 : Math.min(width - 80, 1060);
  const cardW = Math.floor((maxRowW - cardGap * (SAVE_SLOT_COUNT - 1)) / SAVE_SLOT_COUNT);
  const rowStartX = Math.floor(cx - (cardW * SAVE_SLOT_COUNT + cardGap * (SAVE_SLOT_COUNT - 1)) / 2);

  for (let idx = 0; idx < SAVE_SLOT_COUNT; idx++) {
    const slot = ui.saveSlots[idx] ?? null;
    const x = rowStartX + idx * (cardW + cardGap);
    const pad = compact ? 9 : 16;

    if (!slot) {
      // Empty Slot: sleek dashed cosmic card
      ctx.save();
      roundRectPath(ctx, x, cardY, cardW, cardH, compact ? 14 : 18);
      ctx.fillStyle = 'rgba(20, 12, 36, 0.74)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(92, 242, 255, 0.36)';
      ctx.lineWidth = 2;
      ctx.setLineDash([8, 6]);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      // Slot Label Pill
      const tagW = compact ? 64 : 78;
      const tagH = compact ? 20 : 24;
      drawPill(ctx, x + pad, cardY + pad, tagW, tagH, 'rgba(92, 242, 255, 0.12)', 'rgba(92, 242, 255, 0.42)', 1.2);
      ctx.font = `800 ${compact ? 10 : 11.5}px ${FONT_SANS}`;
      ctx.fillStyle = '#9ceeff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`存档槽 ${idx + 1}`, x + pad + tagW / 2, cardY + pad + tagH / 2 + 0.5);

      // Subtle Orbit Ring + Empty Label
      const midY = cardY + cardH * 0.43;
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
      ctx.lineWidth = 1.8;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.arc(x + cardW / 2, midY - (compact ? 12 : 18), compact ? 18 : 26, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      drawStarIcon(ctx, x + cardW / 2, midY - (compact ? 12 : 18), compact ? 7 : 10, compact ? 3.2 : 4.5, 4, 'rgba(92, 242, 255, 0.45)');
      ctx.restore();

      ctx.font = `800 ${compact ? 13 : 16}px ${FONT_SANS}`;
      ctx.fillStyle = 'rgba(235, 232, 255, 0.62)';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('空槽位', x + cardW / 2, midY + (compact ? 22 : 28));

      // Glowing 新建冒险 button
      const btnId = `saves:new:${idx}`;
      const btnH = compact ? 36 : 46;
      const btnW = cardW - pad * 2;
      const btnX = x + pad;
      const btnY = cardY + cardH - pad - btnH;
      const hov = ui.hoveredId === btnId;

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
        hov ? 2.6 : 2,
        true
      );
      ctx.font = `900 ${compact ? 12.5 : 15}px ${FONT_SANS}`;
      ctx.fillStyle = hov ? '#140c24' : '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('新建冒险', btnX + btnW / 2, btnY + btnH / 2 + 0.5);
      continue;
    }

    // Occupied Slot Card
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
      compact ? 14 : 18,
      'rgba(20, 12, 36, 0.94)',
      isConfirming ? '#ff4757' : isActiveSlot ? '#ffd166' : ch.accentColor,
      isConfirming ? 2.5 : 2,
      true
    );

    let y = cardY + pad;

    // Row 1: Header (存档槽 X + formatted timestamp)
    const headH = compact ? 18 : 24;
    ctx.font = `900 ${compact ? 10.5 : 12.5}px ${FONT_SANS}`;
    ctx.fillStyle = isActiveSlot ? '#ffd166' : '#9ceeff';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(`存档槽 ${idx + 1}`, x + pad, y + headH / 2);

    ctx.font = `700 ${compact ? 9.5 : 11}px ${FONT_SANS}`;
    ctx.fillStyle = 'rgba(218, 214, 245, 0.72)';
    ctx.textAlign = 'right';
    ctx.fillText(formatSaveDate(slot.savedAt), x + cardW - pad, y + headH / 2, cardW * 0.56);

    y += headH + (compact ? 4 : 8);

    // Subtle divider
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x + pad, y);
    ctx.lineTo(x + cardW - pad, y);
    ctx.stroke();
    y += compact ? 6 : 12;

    // Row 2: Character Emblem + Name + Stage Pill
    const portraitR = compact ? 17 : 26;
    const portraitCX = x + pad + portraitR;
    const portraitCY = y + portraitR;
    drawCharacterPortrait(ctx, ch, portraitCX, portraitCY, compact ? 0.54 : 0.84, time, isActiveSlot);

    const infoX = portraitCX + portraitR + (compact ? 8 : 14);
    const infoW = Math.max(60, x + cardW - pad - infoX);

    ctx.font = `900 ${compact ? 13 : 17}px ${FONT_SANS}`;
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(ch.name, infoX, y + (compact ? 10 : 14), infoW);

    const stageLabel = `第 ${formatStageCode(slot.run.sectorIndex, slot.run.stageIndex)} 关`;
    const stPillH = compact ? 17 : 22;
    ctx.font = `800 ${compact ? 9.5 : 11}px ${FONT_SANS}`;
    const stPillW = Math.min(infoW, ctx.measureText(stageLabel).width + (compact ? 14 : 18));
    const stPillY = y + (compact ? 21 : 30);
    drawPill(ctx, infoX, stPillY, stPillW, stPillH, `${pal.accent}24`, pal.accent, 1.2);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.fillText(stageLabel, infoX + stPillW / 2, stPillY + stPillH / 2 + 0.5, stPillW - 8);

    y += portraitR * 2 + (compact ? 7 : 14);

    // Row 3: Compact Vitals Strip
    const vitalsH = compact ? 24 : 34;
    roundRectPath(ctx, x + pad, y, cardW - pad * 2, vitalsH, 8);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.lineWidth = 1;
    ctx.stroke();

    const vitals: { text: string; color: string }[] = [
      { text: `♥${slot.run.hp}/${slot.run.maxHp}`, color: '#ff6b81' },
      { text: `🛡${slot.run.shield}/${slot.run.maxShield}`, color: '#74f2ff' },
      { text: `💧${Math.floor(slot.run.mp)}/${slot.run.maxMp}`, color: '#70a1ff' },
      { text: `🪙${slot.run.diamonds}`, color: '#ffd166' },
    ];
    const segW = (cardW - pad * 2 - 4) / 4;
    ctx.font = `800 ${compact ? 8.8 : 11}px ${FONT_DISPLAY}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let v = 0; v < vitals.length; v++) {
      ctx.fillStyle = vitals[v].color;
      ctx.fillText(
        vitals[v].text,
        x + pad + 2 + segW * (v + 0.5),
        y + vitalsH / 2 + 0.5,
        segW - 2
      );
    }

    y += vitalsH + (compact ? 6 : 12);

    // Row 4: Weapons Line (colored by rarity)
    const weapH = compact ? 22 : 28;
    const weapons = slot.run.weapons.slice(0, 2);
    if (weapons.length > 0) {
      const wGap = compact ? 5 : 8;
      const availW = cardW - pad * 2;
      const pillW = weapons.length === 1 ? availW : Math.floor((availW - wGap) / 2);
      for (let wi = 0; wi < weapons.length; wi++) {
        const w = weapons[wi];
        const wd = getWeaponDef(w.weaponId);
        const rar = RARITY_META[w.rarity];
        const wx = x + pad + wi * (pillW + wGap);
        drawPill(ctx, wx, y, pillW, weapH, `${rar.color}1e`, rar.color, 1.15);
        ctx.font = `800 ${compact ? 9.5 : 11.5}px ${FONT_SANS}`;
        ctx.fillStyle = rar.color;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(wd.name, wx + pillW / 2, y + weapH / 2 + 0.5, pillW - 10);
      }
    }

    y += weapH + (compact ? 5 : 10);

    // Row 5: Talents count & Elapsed duration
    const talentCount = Object.values(slot.run.relicCounts ?? {}).reduce((a, b) => a + b, 0);
    ctx.font = `700 ${compact ? 9.5 : 12}px ${FONT_SANS}`;
    ctx.fillStyle = '#c7a4ff';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(`天赋 × ${talentCount}`, x + pad, y + (compact ? 7 : 10));

    ctx.fillStyle = 'rgba(230, 236, 255, 0.8)';
    ctx.textAlign = 'right';
    ctx.fillText(
      `用时 ${formatDuration(slot.run.runElapsedSec ?? 0)}`,
      x + cardW - pad,
      y + (compact ? 7 : 10)
    );

    // Bottom Action Zone (anchored cleanly at bottom of card)
    const actionAreaW = cardW - pad * 2;
    if (isConfirming) {
      const confBtnH = compact ? 30 : 38;
      const confBoxH = compact ? 60 : 84;
      const confBoxY = cardY + cardH - pad - confBoxH;

      roundRectPath(ctx, x + pad, confBoxY, actionAreaW, confBoxH, 10);
      ctx.fillStyle = 'rgba(255, 71, 87, 0.14)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 71, 87, 0.55)';
      ctx.lineWidth = 1.3;
      ctx.stroke();

      ctx.font = `800 ${compact ? 10.5 : 13}px ${FONT_SANS}`;
      ctx.fillStyle = '#ffb8c4';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('确认删除此存档？', x + cardW / 2, confBoxY + (compact ? 13 : 20), actionAreaW - 10);

      const pairGap = compact ? 6 : 10;
      const innerPad = compact ? 5 : 8;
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

      drawPanel(
        ctx,
        confirmX,
        btnY,
        halfW,
        confBtnH,
        confBtnH / 2,
        confHov ? '#ffffff' : '#ff4757',
        '#ffffff',
        confHov ? 2.2 : 1.5,
        false
      );
      ctx.font = `900 ${compact ? 10.5 : 12.5}px ${FONT_SANS}`;
      ctx.fillStyle = confHov ? '#140c24' : '#ffffff';
      ctx.fillText('确认删除', confirmX + halfW / 2, btnY + confBtnH / 2 + 0.5, halfW - 8);

      drawPanel(
        ctx,
        cancelX,
        btnY,
        halfW,
        confBtnH,
        confBtnH / 2,
        cancHov ? 'rgba(255, 255, 255, 0.24)' : 'rgba(255, 255, 255, 0.1)',
        cancHov ? '#ffffff' : 'rgba(255, 255, 255, 0.36)',
        1.4,
        false
      );
      ctx.fillStyle = '#ffffff';
      ctx.fillText('取消', cancelX + halfW / 2, btnY + confBtnH / 2 + 0.5, halfW - 8);
    } else {
      const subBtnH = compact ? 25 : 34;
      const mainBtnH = compact ? 32 : 44;
      const btnGapY = compact ? 5 : 9;
      const subY = cardY + cardH - pad - subBtnH;
      const mainY = subY - btnGapY - mainBtnH;

      // Primary: 继续旅途 (saves:load:idx)
      const loadId = `saves:load:${idx}`;
      const loadHov = ui.hoveredId === loadId;
      pushRect(ui, { id: loadId, x: x + pad, y: mainY, w: actionAreaW, h: mainBtnH });
      drawPanel(
        ctx,
        x + pad,
        mainY,
        actionAreaW,
        mainBtnH,
        mainBtnH / 2,
        loadHov ? '#ffd166' : '#5cf2ff',
        '#ffffff',
        loadHov ? 2.4 : 1.6,
        true
      );
      ctx.font = `900 ${compact ? 12 : 15}px ${FONT_SANS}`;
      ctx.fillStyle = '#140c24';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('继续旅途', x + cardW / 2, mainY + mainBtnH / 2 + 0.5);

      // Compact Bottom Pair: 覆盖新开 & 删除
      const pairGap = compact ? 6 : 10;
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

      drawPanel(
        ctx,
        overwriteX,
        subY,
        overwriteW,
        subBtnH,
        subBtnH / 2,
        newHov ? '#ffd166' : 'rgba(255, 209, 102, 0.12)',
        newHov ? '#ffffff' : 'rgba(255, 209, 102, 0.55)',
        1.3,
        false
      );
      ctx.font = `800 ${compact ? 10 : 12}px ${FONT_SANS}`;
      ctx.fillStyle = newHov ? '#140c24' : '#ffeaa7';
      ctx.fillText('覆盖新开', overwriteX + overwriteW / 2, subY + subBtnH / 2 + 0.5, overwriteW - 8);

      drawPanel(
        ctx,
        delX,
        subY,
        delW,
        subBtnH,
        subBtnH / 2,
        delHov ? '#ff4757' : 'rgba(255, 107, 129, 0.12)',
        delHov ? '#ffffff' : 'rgba(255, 107, 129, 0.55)',
        1.3,
        false
      );
      ctx.fillStyle = delHov ? '#ffffff' : '#ff9aa8';
      ctx.fillText('删除', delX + delW / 2, subY + subBtnH / 2 + 0.5, delW - 8);
    }
  }

  // Render Bottom Center Back Button (saves:back)
  const backHov = ui.hoveredId === 'saves:back';
  pushRect(ui, { id: 'saves:back', x: backX, y: backY, w: backW, h: backH });
  drawPanel(
    ctx,
    backX,
    backY,
    backW,
    backH,
    backH / 2,
    backHov ? '#5cf2ff' : 'rgba(20, 12, 36, 0.88)',
    backHov ? '#ffffff' : 'rgba(255, 255, 255, 0.36)',
    backHov ? 2.4 : 1.6,
    true
  );
  ctx.font = `900 ${compact ? 13 : 15}px ${FONT_SANS}`;
  ctx.fillStyle = backHov ? '#140c24' : '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('返回', backX + backW / 2, backY + backH / 2 + 0.5);

  if (!ui.isTouchUi) {
    drawFooterHint(ctx, width, height, '点击存档槽继续或新建 · Esc 返回');
  }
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
  drawMenuBackdrop(ctx, width, height, palette, time, 'normal');
  drawGlobalMutePill(ctx, width, ui);

  const cx = width / 2;
  const compact = height < 500 || width < 820;
  const stats = getClearHistoryStats(ui.clearHistory);

  // Title
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `900 ${compact ? 20 : 30}px ${FONT_SANS}`;
  ctx.fillStyle = 'rgba(20, 12, 36, 0.72)';
  ctx.fillText('航行日志 · 通关记录', cx + 2.5, (compact ? 21 : 40) + 2.5);
  ctx.fillStyle = '#ffffff';
  ctx.fillText('航行日志 · 通关记录', cx, compact ? 21 : 40);
  ctx.restore();

  const contentW = compact ? width - 24 : Math.min(width - 80, 980);
  const contentX = Math.floor((width - contentW) / 2);

  // Top Stats Summary Strip (4 sleek mini stat badges)
  const statsY = compact ? 38 : 70;
  const statsH = compact ? 38 : 56;
  const statGap = compact ? 8 : 14;
  const statW = Math.floor((contentW - statGap * 3) / 4);
  const statBadges: { label: string; value: string; color: string }[] = [
    { label: '通关次数', value: `${stats.totalClears}`, color: '#5cf2ff' },
    { label: '深渊征服', value: `${stats.abyssClears}`, color: '#e066ff' },
    {
      label: '最快通关',
      value: stats.fastestSec !== null ? formatDuration(stats.fastestSec) : '--',
      color: '#ffd166',
    },
    { label: '累计击败', value: `${stats.totalKills}`, color: '#ff6b81' },
  ];

  for (let i = 0; i < statBadges.length; i++) {
    const st = statBadges[i];
    const sx = contentX + i * (statW + statGap);
    drawPanel(
      ctx,
      sx,
      statsY,
      statW,
      statsH,
      compact ? 10 : 14,
      'rgba(20, 12, 36, 0.9)',
      st.color,
      1.6,
      false
    );
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `700 ${compact ? 9.5 : 11.5}px ${FONT_SANS}`;
    ctx.fillStyle = 'rgba(235, 232, 255, 0.75)';
    ctx.fillText(st.label, sx + statW / 2, statsY + (compact ? 11 : 17));
    ctx.font = `900 ${compact ? 14 : 20}px ${FONT_DISPLAY}`;
    ctx.fillStyle = st.color;
    ctx.fillText(st.value, sx + statW / 2, statsY + (compact ? 26 : 39));
  }

  // Bottom Pagination + Back Bar
  const footerReserve = ui.isTouchUi ? (compact ? 10 : 18) : compact ? 36 : 46;
  const barH = compact ? 34 : 42;
  const barY = Math.floor(height - footerReserve - barH);

  const pageSize = 5;
  const totalPages = Math.max(1, Math.ceil(ui.clearHistory.length / pageSize));
  const page = clamp(ui.historyPage, 0, totalPages - 1);
  const pageRecords: ClearRecord[] = ui.clearHistory.slice(
    page * pageSize,
    page * pageSize + pageSize
  );

  // Records Area
  const listTop = statsY + statsH + (compact ? 8 : 14);
  const listBottom = barY - (compact ? 8 : 14);
  const listH = Math.max(120, listBottom - listTop);

  if (ui.clearHistory.length === 0) {
    const emptyW = Math.min(contentW, compact ? 420 : 540);
    const emptyH = Math.min(listH, compact ? 156 : 220);
    const ex = Math.floor(cx - emptyW / 2);
    const ey = Math.floor(listTop + (listH - emptyH) / 2);

    drawPanel(
      ctx,
      ex,
      ey,
      emptyW,
      emptyH,
      compact ? 16 : 20,
      'rgba(20, 12, 36, 0.88)',
      'rgba(92, 242, 255, 0.36)',
      1.8,
      true
    );
    drawStarIcon(
      ctx,
      cx,
      ey + emptyH * 0.3,
      compact ? 16 : 22,
      compact ? 7.5 : 10,
      5,
      '#ffd166'
    );
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `900 ${compact ? 16 : 21}px ${FONT_SANS}`;
    ctx.fillStyle = '#ffffff';
    ctx.fillText('还没有通关记录', cx, ey + emptyH * 0.58);
    ctx.font = `700 ${compact ? 12 : 14}px ${FONT_SANS}`;
    ctx.fillStyle = '#9ceeff';
    ctx.fillText('去星海里喂饱第一只巨兽吧', cx, ey + emptyH * 0.77);
  } else {
    const rowGap = compact ? 5 : 10;
    const rowH = Math.min(
      compact ? 42 : 76,
      Math.floor((listH - rowGap * (pageSize - 1)) / pageSize)
    );
    const usedListH = rowH * pageRecords.length + rowGap * Math.max(0, pageRecords.length - 1);
    const startY = listTop + Math.max(0, Math.floor((listH - usedListH) / 2));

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
        compact ? 10 : 14,
        'rgba(20, 12, 36, 0.92)',
        isAbyss ? 'rgba(217, 70, 239, 0.55)' : 'rgba(92, 242, 255, 0.36)',
        1.5,
        false
      );

      // Left character accent stripe
      ctx.save();
      roundRectPath(ctx, contentX + 4, ry + 5, 4, rowH - 10, 2);
      ctx.fillStyle = ch.accentColor;
      ctx.fill();
      ctx.restore();

      const padX = compact ? 14 : 18;
      const topRowY = ry + (rowH >= 56 ? rowH * 0.32 : rowH * 0.34);
      const botRowY = ry + (rowH >= 56 ? rowH * 0.7 : rowH * 0.72);

      // Character Color Badge + Name
      const dotR = compact ? 5.5 : 7;
      ctx.save();
      ctx.fillStyle = ch.accentColor;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(contentX + padX + dotR, topRowY, dotR, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      let curX = contentX + padX + dotR * 2 + 7;
      ctx.font = `900 ${compact ? 11.5 : 14.5}px ${FONT_SANS}`;
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(ch.name, curX, topRowY);
      curX += ctx.measureText(ch.name).width + (compact ? 8 : 12);

      // Ending Badge: 深渊征服 (violet-gold) or 星域通关 (cyan-gold)
      const endLabel = isAbyss ? '深渊征服' : '星域通关';
      ctx.font = `900 ${compact ? 9 : 10.5}px ${FONT_SANS}`;
      const endW = ctx.measureText(endLabel).width + (compact ? 12 : 16);
      const endH = compact ? 15 : 20;
      drawPill(
        ctx,
        curX,
        topRowY - endH / 2,
        endW,
        endH,
        isAbyss ? 'rgba(217, 70, 239, 0.24)' : 'rgba(92, 242, 255, 0.2)',
        isAbyss ? '#ffd166' : endBorder,
        1.2
      );
      ctx.fillStyle = isAbyss ? '#ffe4ff' : '#d8fbff';
      ctx.textAlign = 'center';
      ctx.fillText(endLabel, curX + endW / 2, topRowY + 0.5);
      curX += endW + (compact ? 10 : 16);

      // Right-aligned Date
      const dateStr = formatSaveDate(rec.clearedAt);
      ctx.font = `700 ${compact ? 9.5 : 11.5}px ${FONT_SANS}`;
      ctx.fillStyle = 'rgba(218, 214, 245, 0.68)';
      ctx.textAlign = 'right';
      ctx.fillText(dateStr, contentX + contentW - (compact ? 10 : 16), topRowY);
      const dateReserve = ctx.measureText(dateStr).width + (compact ? 18 : 28);

      // Stats on Top Row: 用时 / 击败 / 🪙
      const statsStr = `用时 ${formatDuration(rec.durationSec)}  ·  击败 ${rec.totalKills}  ·  🪙 ${rec.diamonds}`;
      ctx.font = `800 ${compact ? 10 : 12.5}px ${FONT_SANS}`;
      ctx.fillStyle = '#ffeaa7';
      ctx.textAlign = 'left';
      const maxStatsW = Math.max(80, contentX + contentW - dateReserve - curX);
      ctx.fillText(statsStr, curX, topRowY, maxStatsW);

      // Bottom Row: Final 1-2 Weapons (colored by rarity) + Talent count
      let wx = contentX + padX;
      const shownWeapons = rec.weapons.slice(0, 2);
      ctx.font = `800 ${compact ? 9.5 : 11.5}px ${FONT_SANS}`;
      for (let wi = 0; wi < shownWeapons.length; wi++) {
        const w = shownWeapons[wi];
        const wd = getWeaponDef(w.weaponId);
        const rar = RARITY_META[w.rarity];
        const wText = wd.name;
        const wpW = Math.min(compact ? 115 : 165, ctx.measureText(wText).width + (compact ? 12 : 16));
        const wpH = compact ? 15 : 20;
        drawPill(ctx, wx, botRowY - wpH / 2, wpW, wpH, `${rar.color}1e`, rar.color, 1);
        ctx.fillStyle = rar.color;
        ctx.textAlign = 'center';
        ctx.fillText(wText, wx + wpW / 2, botRowY + 0.5, wpW - 8);
        wx += wpW + (compact ? 6 : 8);
      }

      ctx.font = `700 ${compact ? 9.5 : 11.5}px ${FONT_SANS}`;
      ctx.fillStyle = '#c7a4ff';
      ctx.textAlign = 'right';
      ctx.fillText(
        `天赋 × ${rec.talents.length}`,
        contentX + contentW - (compact ? 10 : 16),
        botRowY
      );
    }
  }

  // Render Bottom Bar Controls (上一页 | 第 X / Y 页 | 下一页 | 返回)
  const navBtnW = compact ? 84 : 112;
  const backBtnW = compact ? 100 : 140;
  const pageIndW = compact ? 92 : 118;
  const barGap = compact ? 8 : 14;
  const hasPrev = page > 0;
  const hasNext = page < totalPages - 1;

  if (ui.clearHistory.length === 0) {
    const bx = Math.floor(cx - backBtnW / 2);
    const backHov = ui.hoveredId === 'history:back';
    pushRect(ui, { id: 'history:back', x: bx, y: barY, w: backBtnW, h: barH });
    drawPanel(
      ctx,
      bx,
      barY,
      backBtnW,
      barH,
      barH / 2,
      backHov ? '#5cf2ff' : 'rgba(20, 12, 36, 0.88)',
      backHov ? '#ffffff' : 'rgba(255, 255, 255, 0.36)',
      backHov ? 2.4 : 1.6,
      true
    );
    ctx.font = `900 ${compact ? 13 : 15}px ${FONT_SANS}`;
    ctx.fillStyle = backHov ? '#140c24' : '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('返回', bx + backBtnW / 2, barY + barH / 2 + 0.5);
  } else {
    const totalBarW = navBtnW + barGap + pageIndW + barGap + navBtnW + barGap * 1.5 + backBtnW;
    let bx = Math.floor(cx - totalBarW / 2);

    // 上一页 (history:prev)
    if (hasPrev) {
      pushRect(ui, { id: 'history:prev', x: bx, y: barY, w: navBtnW, h: barH });
    }
    const prevHov = hasPrev && ui.hoveredId === 'history:prev';
    drawPanel(
      ctx,
      bx,
      barY,
      navBtnW,
      barH,
      barH / 2,
      prevHov ? '#5cf2ff' : hasPrev ? 'rgba(20, 12, 36, 0.88)' : 'rgba(20, 12, 36, 0.45)',
      prevHov ? '#ffffff' : hasPrev ? '#5cf2ff' : 'rgba(255, 255, 255, 0.14)',
      prevHov ? 2.2 : 1.4,
      false
    );
    ctx.font = `800 ${compact ? 11.5 : 13.5}px ${FONT_SANS}`;
    ctx.fillStyle = prevHov ? '#140c24' : hasPrev ? '#ffffff' : 'rgba(255, 255, 255, 0.34)';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('上一页', bx + navBtnW / 2, barY + barH / 2 + 0.5);
    bx += navBtnW + barGap;

    // Page indicator: 第 X / Y 页
    drawPill(
      ctx,
      bx,
      barY + 3,
      pageIndW,
      barH - 6,
      'rgba(20, 12, 36, 0.82)',
      'rgba(255, 255, 255, 0.2)',
      1.2
    );
    ctx.font = `800 ${compact ? 11 : 13}px ${FONT_SANS}`;
    ctx.fillStyle = '#ffeaa7';
    ctx.fillText(`第 ${page + 1} / ${totalPages} 页`, bx + pageIndW / 2, barY + barH / 2 + 0.5);
    bx += pageIndW + barGap;

    // 下一页 (history:next)
    if (hasNext) {
      pushRect(ui, { id: 'history:next', x: bx, y: barY, w: navBtnW, h: barH });
    }
    const nextHov = hasNext && ui.hoveredId === 'history:next';
    drawPanel(
      ctx,
      bx,
      barY,
      navBtnW,
      barH,
      barH / 2,
      nextHov ? '#5cf2ff' : hasNext ? 'rgba(20, 12, 36, 0.88)' : 'rgba(20, 12, 36, 0.45)',
      nextHov ? '#ffffff' : hasNext ? '#5cf2ff' : 'rgba(255, 255, 255, 0.14)',
      nextHov ? 2.2 : 1.4,
      false
    );
    ctx.font = `800 ${compact ? 11.5 : 13.5}px ${FONT_SANS}`;
    ctx.fillStyle = nextHov ? '#140c24' : hasNext ? '#ffffff' : 'rgba(255, 255, 255, 0.34)';
    ctx.fillText('下一页', bx + navBtnW / 2, barY + barH / 2 + 0.5);
    bx += navBtnW + Math.floor(barGap * 1.5);

    // 返回 (history:back)
    const backHov = ui.hoveredId === 'history:back';
    pushRect(ui, { id: 'history:back', x: bx, y: barY, w: backBtnW, h: barH });
    drawPanel(
      ctx,
      bx,
      barY,
      backBtnW,
      barH,
      barH / 2,
      backHov ? '#ffd166' : 'rgba(20, 12, 36, 0.88)',
      backHov ? '#ffffff' : 'rgba(255, 255, 255, 0.38)',
      backHov ? 2.4 : 1.6,
      true
    );
    ctx.font = `900 ${compact ? 12 : 14}px ${FONT_SANS}`;
    ctx.fillStyle = backHov ? '#140c24' : '#ffffff';
    ctx.fillText('返回', bx + backBtnW / 2, barY + barH / 2 + 0.5);
  }

  if (!ui.isTouchUi) {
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
  drawMenuBackdrop(ctx, width, height, palette, time, 'normal');
  drawGlobalMutePill(ctx, width, ui);

  const cx = width / 2;
  const compact = height < 500 || width < 820;
  const pulse = 0.5 + 0.5 * Math.sin(time * 3.8);

  // Subtle celebratory cosmic aura behind card
  ctx.save();
  const aura = ctx.createRadialGradient(
    cx,
    height * 0.48,
    24,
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

  const cardW = clamp(width - 40, 340, 620);
  const cardH = compact ? 252 : 332;
  const cardX = Math.floor(cx - cardW / 2);
  const cardY = Math.floor((height - (ui.isTouchUi ? 0 : 28) - cardH) / 2);

  drawPanel(
    ctx,
    cardX,
    cardY,
    cardW,
    cardH,
    compact ? 20 : 26,
    'rgba(20, 12, 36, 0.94)',
    '#ffd166',
    2.6,
    true
  );

  // Starlight Emblem
  const embY = cardY + (compact ? 52 : 74);
  ctx.save();
  ctx.translate(cx, embY);
  ctx.rotate(time * 0.7);
  ctx.strokeStyle = 'rgba(92, 242, 255, 0.55)';
  ctx.lineWidth = 2;
  ctx.setLineDash([7, 6]);
  ctx.beginPath();
  ctx.arc(0, 0, compact ? 28 : 38, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  // Orbiting mini sparkles around starlight emblem
  for (let i = 0; i < 3; i++) {
    const a = -time * 1.15 + (i * Math.PI * 2) / 3;
    const dist = compact ? 32 : 44;
    drawStarIcon(
      ctx,
      cx + Math.cos(a) * dist,
      embY + Math.sin(a) * dist * 0.65,
      compact ? 4.5 : 6,
      compact ? 2 : 2.8,
      4,
      i === 0 ? '#5cf2ff' : '#ffeaa7'
    );
  }

  ctx.save();
  ctx.shadowColor = 'rgba(255, 209, 102, 0.65)';
  ctx.shadowBlur = 18 + pulse * 8;
  drawStarIcon(
    ctx,
    cx,
    embY,
    compact ? 20 : 28,
    compact ? 9.5 : 13,
    5,
    '#ffd166'
  );
  ctx.restore();

  // Title: 启航准备就绪
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `900 ${compact ? 24 : 34}px ${FONT_SANS}`;
  ctx.fillStyle = '#ffffff';
  ctx.fillText('启航准备就绪', cx, cardY + (compact ? 108 : 148));

  // Warm 1-line subtitle
  const subText = '你已熟悉星海引力、弹弓、弹簧与巨兽喂食，正式旅途随时开启';
  ctx.font = `700 ${compact ? 12 : 14.5}px ${FONT_SANS}`;
  ctx.fillStyle = '#cceeff';
  drawWrappedText(
    ctx,
    subText,
    cx,
    cardY + (compact ? 132 : 178),
    cardW - (compact ? 36 : 64),
    compact ? 17 : 22,
    'center',
    2
  );

  // 2 Crisp Side-by-Side Buttons
  const btns: { id: string; label: string; accent: string; primary?: boolean }[] = [
    { id: 'tutorial:start_run', label: '开始冒险', accent: '#ffd166', primary: true },
    { id: 'tutorial:title', label: '返回标题', accent: '#5cf2ff' },
  ];
  const btnGap = compact ? 14 : 20;
  const padX = compact ? 26 : 56;
  const btnW = Math.floor((cardW - padX * 2 - btnGap) / 2);
  const btnH = compact ? 42 : 52;
  const btnY = cardY + cardH - (compact ? 22 : 34) - btnH;
  const selIdx = clamp(ui.selectedIndex, 0, btns.length - 1);

  for (let i = 0; i < btns.length; i++) {
    const b = btns[i];
    const bx = cardX + padX + i * (btnW + btnGap);
    pushRect(ui, { id: b.id, x: bx, y: btnY, w: btnW, h: btnH });
    const hov = ui.hoveredId === b.id;
    const active = hov || (!ui.isTouchUi && selIdx === i);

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
    ctx.font = `900 ${compact ? 14.5 : 17}px ${FONT_SANS}`;
    ctx.fillStyle = b.primary || active ? '#140c24' : '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(b.label, bx + btnW / 2, btnY + btnH / 2 + 0.5);
  }

  if (!ui.isTouchUi) {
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
  drawMenuBackdrop(ctx, width, height, palette, time, 'normal');
  drawGlobalMutePill(ctx, width, ui);

  const cx = width / 2;

  // Header
  ctx.font = `900 26px ${FONT_SANS}`;
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('选择冒险者', cx, 32);

  ctx.font = `700 12px ${FONT_SANS}`;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.fillText('挑一位顺手的伙伴，踏入第一片星域', cx, 55);

  // Back button top-left
  const backRect: ClickRect = { id: 'char:back', x: 18, y: 16, w: 78, h: 30 };
  pushRect(ui, backRect);
  const backHov = ui.hoveredId === backRect.id;
  drawPill(
    ctx,
    backRect.x,
    backRect.y,
    backRect.w,
    backRect.h,
    backHov ? 'rgba(255, 255, 255, 0.2)' : 'rgba(16, 10, 30, 0.82)',
    backHov ? '#ffffff' : 'rgba(255, 255, 255, 0.3)',
    1.5
  );
  ctx.font = `800 12px ${FONT_SANS}`;
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.fillText('← 返回', backRect.x + backRect.w / 2, backRect.y + backRect.h / 2 + 0.5);

  // Responsive 4 + 3 card layout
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

  const focusedIdx = clamp(ui.selectedIndex, 0, CHARACTERS.length - 1);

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

    // Top row inside card: Portrait on left, Name + Title + 3D Stats on right
    const portraitScale = cardH < 190 ? 0.8 : 0.92;
    drawCharacterPortrait(
      ctx,
      ch,
      x + 42,
      cardTop + 44,
      portraitScale,
      time,
      active
    );

    const infoX = x + 82;
    const infoW = cardW - 92;

    ctx.font = `900 16px ${FONT_SANS}`;
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(ch.name, infoX, cardTop + 12, infoW);

    // Role Title pill
    ctx.font = `800 10.5px ${FONT_SANS}`;
    const titleW = Math.min(infoW, ctx.measureText(ch.title).width + 14);
    drawPill(
      ctx,
      infoX,
      cardTop + 34,
      titleW,
      18,
      `${ch.accentColor}28`,
      ch.accentColor,
      1.1
    );
    ctx.fillStyle = ch.accentColor;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(ch.title, infoX + titleW / 2, cardTop + 43.5);

    // 3D Stat Badges (HP / Shield / MP)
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

    // Divider
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x + 12, cardTop + 84);
    ctx.lineTo(x + cardW - 12, cardTop + 84);
    ctx.stroke();

    // Weapon + Active Skill + Passive compact summary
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
    ctx.fillText(
      `技能: ${ch.tacticalSkillName} (${ch.tacticalSkillCooldown}s)`,
      x + 12,
      ty,
      cardW - 24
    );
    ty += 16;

    ctx.font = `700 10.5px ${FONT_SANS}`;
    ctx.fillStyle = '#dfe6e9';
    ctx.fillText(`被动: ${ch.passiveName}`, x + 12, ty, cardW - 24);

    if (isSelected) {
      drawPill(
        ctx,
        x + cardW - 56,
        cardTop + 10,
        46,
        18,
        ch.accentColor,
        '#ffffff',
        1
      );
      ctx.font = `900 10px ${FONT_SANS}`;
      ctx.fillStyle = '#140d21';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('已选中', x + cardW - 33, cardTop + 19.5);
    }
  }

  // Bottom Focused Hero Detail & Confirm Bar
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

  const barW = Math.min(width - 36, row1TotalW);
  const barH = 82;
  const barX = (width - barW) / 2;
  const barY = height - barH - 42;

  drawPanel(
    ctx,
    barX,
    barY,
    barW,
    barH,
    14,
    'rgba(16, 10, 32, 0.92)',
    focusedChar.accentColor,
    2,
    true
  );

  const confirmW = 196;
  const detailW = barW - confirmW - 34;

  // Row 1: Hero & Skill Title + Starter Weapon 4-Stat Badge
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
  drawPill(
    ctx,
    pillX,
    barY + 7,
    pillW,
    20,
    'rgba(255, 209, 102, 0.14)',
    '#ffd166',
    1.1
  );
  ctx.fillStyle = '#ffeaa7';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(starterStatsTxt, pillX + pillW / 2, barY + 17.5, pillW - 12);

  // Row 2: Tactical Skill Description
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.font = `700 11.5px ${FONT_SANS}`;
  ctx.fillStyle = '#f5effa';
  ctx.fillText(focusedChar.tacticalSkillDesc, barX + 14, barY + 34, detailW);

  // Row 3: Passive Description
  ctx.fillStyle = '#ffeaa7';
  ctx.fillText(
    `被动「${focusedChar.passiveName}」：${focusedChar.passiveDesc}`,
    barX + 14,
    barY + 55,
    detailW
  );

  // Confirm Button
  const cBtnX = barX + barW - confirmW - 12;
  const cBtnY = barY + 18;
  const cBtnH = barH - 36;
  const cHov = ui.hoveredId === 'char:confirm';
  pushRect(ui, { id: 'char:confirm', x: cBtnX, y: cBtnY, w: confirmW, h: cBtnH });
  drawPanel(
    ctx,
    cBtnX,
    cBtnY,
    confirmW,
    cBtnH,
    23,
    cHov ? '#ffffff' : focusedChar.accentColor,
    '#ffffff',
    2,
    false
  );
  ctx.font = `900 16px ${FONT_SANS}`;
  ctx.fillStyle = '#140d21';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('出发', cBtnX + confirmW / 2, cBtnY + cBtnH / 2 + 0.5);

  if (!ui.isTouchUi) {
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
  drawMenuBackdrop(ctx, width, height, palette, time, 'normal');
  drawGlobalMutePill(ctx, width, ui);

  const cx = width / 2;
  const titleText = ui.rewardTitle ?? '星穹赐福';
  const subtitleText = ui.rewardSubtitle ?? '选一项带走';
  const showLoot =
    ui.lastStageSummary !== null &&
    !subtitleText.includes('祭坛') &&
    !titleText.includes('[DEV]');

  // Clean Celebratory Header
  const headerW = Math.min(width - 48, 780);
  const headerH = showLoot ? 116 : 86;
  const headerX = cx - headerW / 2;
  const headerY = 24;

  drawPanel(
    ctx,
    headerX,
    headerY,
    headerW,
    headerH,
    18,
    'rgba(16, 10, 32, 0.92)',
    '#5cf2ff',
    2,
    true
  );

  // Title
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `900 23px ${FONT_SANS}`;
  ctx.fillStyle = '#ffffff';
  const titleY = headerY + 30;
  ctx.fillText(titleText, cx, titleY, headerW - 80);

  // Subtle decorative stars flanking header
  const starPulse = 1 + 0.12 * Math.sin(time * 5.2);
  drawStarIcon(ctx, headerX + 34, titleY, 8.5 * starPulse, 3.8 * starPulse, 4, '#5cf2ff');
  drawStarIcon(
    ctx,
    headerX + headerW - 34,
    titleY,
    8.5 * starPulse,
    3.8 * starPulse,
    4,
    '#5cf2ff'
  );

  // Flat-tier Talent Subtitle
  ctx.font = `700 12.5px ${FONT_SANS}`;
  ctx.fillStyle = '#d8e9ff';
  ctx.fillText(subtitleText, cx, headerY + 58, headerW - 44);

  // Optional Compact Stage Loot & Kills Pill
  if (showLoot && ui.lastStageSummary) {
    const sum = ui.lastStageSummary;
    const pillText = `本关收获 +${sum.diamondsEarned} 🪙  ·  击杀 ${sum.kills}`;
    ctx.font = `800 12px ${FONT_SANS}`;
    const pillW = Math.min(headerW - 48, Math.max(220, ctx.measureText(pillText).width + 36));
    const pillH = 24;
    const pillX = cx - pillW / 2;
    const pillY = headerY + 78;
    drawPill(
      ctx,
      pillX,
      pillY,
      pillW,
      pillH,
      'rgba(255, 209, 102, 0.16)',
      '#ffd166',
      1.3
    );
    ctx.fillStyle = '#ffeaa7';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(pillText, cx, pillY + pillH / 2 + 0.5, pillW - 16);
  }

  // 3 Talent Cards
  const choices = ui.rewardChoices;
  if (choices.length === 0) {
    const bw = 220;
    const bh = 50;
    pushRect(ui, { id: 'reward:skip', x: cx - bw / 2, y: height / 2, w: bw, h: bh });
    drawPanel(ctx, cx - bw / 2, height / 2, bw, bh, 25, '#5cf2ff', '#ffffff', 2, true);
    ctx.font = `900 16px ${FONT_SANS}`;
    ctx.fillStyle = '#140d21';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('继续前进', cx, height / 2 + bh / 2);
    if (!ui.isTouchUi) {
      drawFooterHint(ctx, width, height, '已集齐全部天赋 · Space 继续');
    }
    return;
  }

  const cardGap = 22;
  const cardW = clamp(Math.floor((width - 100 - cardGap * 2) / 3), 232, 294);
  const cardH = clamp(height - headerY - headerH - 114, 248, 326);
  const totalW = cardW * choices.length + cardGap * (choices.length - 1);
  const startX = cx - totalW / 2;
  const cardY = headerY + headerH + 26;
  const selIdx = clamp(ui.selectedIndex, 0, choices.length - 1);

  for (let i = 0; i < choices.length; i++) {
    const relic = choices[i];
    const x = startX + i * (cardW + cardGap);
    const id = `reward:${i}`;
    pushRect(ui, { id, x, y: cardY, w: cardW, h: cardH });

    const isSelected = i === selIdx;
    const isHovered = ui.hoveredId === id;
    const active = isSelected || isHovered;
    const yOff = active ? -8 : 0;

    drawPanel(
      ctx,
      x,
      cardY + yOff,
      cardW,
      cardH,
      18,
      active ? 'rgba(26, 16, 48, 0.96)' : 'rgba(16, 10, 30, 0.88)',
      active ? '#ffffff' : relic.color,
      active ? 3 : 1.8,
      true
    );

    // Top-left Category Tag Pill (引力机动 / 弹幕生存 / 运动联动 / 技能续航)
    ctx.font = `800 11px ${FONT_SANS}`;
    const tagW = Math.max(70, ctx.measureText(relic.tag).width + 18);
    drawPill(
      ctx,
      x + 16,
      cardY + yOff + 16,
      tagW,
      22,
      `${relic.color}26`,
      relic.color,
      1.3
    );
    ctx.fillStyle = relic.color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(relic.tag, x + 16 + tagW / 2, cardY + yOff + 27.5);

    // Big Talent Emblem
    const iconCy = cardY + yOff + 96;
    ctx.beginPath();
    ctx.arc(x + cardW / 2, iconCy, 36, 0, Math.PI * 2);
    ctx.fillStyle = `${relic.color}24`;
    ctx.fill();
    ctx.strokeStyle = relic.color;
    ctx.lineWidth = 2.4;
    ctx.stroke();

    ctx.font = `900 32px ${FONT_SANS}`;
    ctx.fillStyle = '#ffffff';
    ctx.fillText(relic.icon, x + cardW / 2, iconCy + 2);

    // Name
    ctx.font = `900 19px ${FONT_SANS}`;
    ctx.fillStyle = '#ffffff';
    ctx.fillText(relic.name, x + cardW / 2, cardY + yOff + 152, cardW - 24);

    // Subtle divider
    ctx.strokeStyle = `${relic.color}40`;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(x + 28, cardY + yOff + 170);
    ctx.lineTo(x + cardW - 28, cardY + yOff + 170);
    ctx.stroke();

    // Description
    ctx.font = `700 13px ${FONT_SANS}`;
    ctx.fillStyle = '#eae3f7';
    drawWrappedText(
      ctx,
      relic.desc,
      x + 20,
      cardY + yOff + 182,
      cardW - 40,
      20,
      'left',
      4
    );

    // Select cue at bottom
    if (active || ui.isTouchUi) {
      drawPill(
        ctx,
        x + 26,
        cardY + yOff + cardH - 40,
        cardW - 52,
        28,
        active ? relic.color : `${relic.color}28`,
        active ? '#ffffff' : relic.color,
        1.2
      );
      ctx.font = `900 12.5px ${FONT_SANS}`;
      ctx.fillStyle = active ? '#140d21' : '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('选择', x + cardW / 2, cardY + yOff + cardH - 26);
    }
  }

  if (!ui.isTouchUi) {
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
  scrim.addColorStop(0, 'rgba(48, 8, 42, 0.8)');
  scrim.addColorStop(0.62, 'rgba(20, 5, 30, 0.88)');
  scrim.addColorStop(1, 'rgba(9, 2, 16, 0.95)');
  ctx.fillStyle = scrim;
  ctx.fillRect(0, 0, width, height);

  // Rotating occult runic altar rings in background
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

  drawGlobalMutePill(ctx, width, ui);

  const cx = width / 2;
  const headerW = Math.min(width - 48, 780);
  const headerH = 98;
  const headerX = cx - headerW / 2;
  const headerY = 20;

  drawPanel(
    ctx,
    headerX,
    headerY,
    headerW,
    headerH,
    18,
    'rgba(28, 8, 34, 0.94)',
    '#ff4757',
    2.2,
    true
  );

  // Header Title & Subtitle
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `900 23px ${FONT_SANS}`;
  ctx.fillStyle = '#ffffff';
  ctx.fillText('暗星祭坛', cx, headerY + 27);

  ctx.font = `700 12px ${FONT_SANS}`;
  ctx.fillStyle = '#ffb8d0';
  ctx.fillText('付出一点代价，换取虚空的馈赠', cx, headerY + 51, headerW - 36);

  // Compact Current Vitals Bar inside Header
  const vitalsText = `第 ${formatStageCode(run.sectorIndex, run.stageIndex)} 关  ·  ♥ ${run.hp}/${run.maxHp}  ·  🛡 ${run.shield}/${run.maxShield}  ·  💧 ${Math.floor(run.mp)}/${run.maxMp}  ·  🪙 ${run.diamonds}  ·  持械 ${run.weapons.length}/2`;
  ctx.font = `800 11.5px ${FONT_SANS}`;
  const vPillW = Math.min(headerW - 36, Math.max(380, ctx.measureText(vitalsText).width + 30));
  drawPill(
    ctx,
    cx - vPillW / 2,
    headerY + 66,
    vPillW,
    24,
    'rgba(255, 71, 87, 0.14)',
    'rgba(255, 159, 243, 0.52)',
    1.2
  );
  ctx.fillStyle = '#ffeef4';
  ctx.fillText(vitalsText, cx, headerY + 78.5, vPillW - 14);

  const choice: SacrificeChoice | undefined = ui.sacrificeChoices[0];
  const btnAreaH = 104;
  const cardW = clamp(width - 96, 480, 740);
  const cardH = clamp(height - headerY - headerH - btnAreaH - 36, 260, 352);
  const cardX = cx - cardW / 2;
  const cardY = headerY + headerH + 20;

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

    // Dramatic Centered Crimson-Violet Runic Contract Card
    drawPanel(
      ctx,
      cardX,
      cardY,
      cardW,
      cardH,
      22,
      choice.canAfford ? 'rgba(34, 10, 42, 0.96)' : 'rgba(22, 10, 28, 0.86)',
      choice.canAfford ? choice.color : 'rgba(255, 107, 129, 0.45)',
      choice.canAfford ? 2.6 + pulse * 0.6 : 1.8,
      choice.canAfford
    );

    // Corner Runic Accents
    ctx.save();
    ctx.strokeStyle = choice.canAfford ? 'rgba(255, 159, 243, 0.35)' : 'rgba(255, 255, 255, 0.1)';
    ctx.lineWidth = 1.4;
    roundRectPath(ctx, cardX + 10, cardY + 10, cardW - 20, cardH - 20, 15);
    ctx.stroke();
    ctx.restore();

    // Top Emblem + Dramatic Altar Title
    const emblemR = 30;
    const emblemCx = cx;
    const emblemCy = cardY + 50;
    ctx.save();
    ctx.beginPath();
    ctx.arc(emblemCx, emblemCy, emblemR + 5, 0, Math.PI * 2);
    ctx.strokeStyle = choice.canAfford ? `${choice.color}66` : 'rgba(255, 255, 255, 0.14)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([5, 5]);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.beginPath();
    ctx.arc(emblemCx, emblemCy, emblemR, 0, Math.PI * 2);
    ctx.fillStyle = choice.canAfford ? `${choice.color}2b` : 'rgba(255, 255, 255, 0.05)';
    ctx.fill();
    ctx.strokeStyle = choice.canAfford ? choice.color : 'rgba(255, 255, 255, 0.24)';
    ctx.lineWidth = 2.4;
    ctx.stroke();
    ctx.restore();

    ctx.font = `900 28px ${FONT_SANS}`;
    ctx.fillStyle = choice.canAfford ? '#ffffff' : 'rgba(255, 255, 255, 0.45)';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(choice.icon, emblemCx, emblemCy + 2);

    ctx.font = `900 23px ${FONT_SANS}`;
    ctx.fillStyle = choice.canAfford ? '#ffffff' : 'rgba(255, 255, 255, 0.56)';
    ctx.fillText(`「 ${choice.title} 」`, cx, cardY + 102, cardW - 48);

    // Split Visual Banner: 献祭代价 (Crimson) -> 神秘回报 (Cyan / Gold)
    const bannerY = cardY + 124;
    const bannerH = 74;
    const arrowW = 48;
    const sidePad = 28;
    const halfBoxW = (cardW - sidePad * 2 - arrowW) / 2;
    const costBoxX = cardX + sidePad;
    const rewardBoxX = costBoxX + halfBoxW + arrowW;

    // Left Box: 献祭代价
    roundRectPath(ctx, costBoxX, bannerY, halfBoxW, bannerH, 14);
    ctx.fillStyle = 'rgba(255, 56, 86, 0.2)';
    ctx.fill();
    ctx.strokeStyle = choice.canAfford ? '#ff4757' : 'rgba(255, 71, 87, 0.5)';
    ctx.lineWidth = 1.8;
    ctx.stroke();

    drawPill(
      ctx,
      costBoxX + halfBoxW / 2 - 44,
      bannerY + 9,
      88,
      20,
      'rgba(255, 56, 86, 0.34)',
      '#ff6b81',
      1.1
    );
    ctx.font = `800 10.5px ${FONT_SANS}`;
    ctx.fillStyle = '#ffd1dc';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('代价', costBoxX + halfBoxW / 2, bannerY + 19.5);

    ctx.font = `900 16px ${FONT_SANS}`;
    ctx.fillStyle = '#ff9eb5';
    ctx.fillText(choice.costText, costBoxX + halfBoxW / 2, bannerY + 50, halfBoxW - 18);

    // Center Arrow
    ctx.font = `900 26px ${FONT_SANS}`;
    ctx.fillStyle = choice.canAfford ? '#ffd166' : 'rgba(255, 255, 255, 0.35)';
    ctx.fillText('➔', cx, bannerY + bannerH / 2 + 1);

    // Right Box: 馈赠
    roundRectPath(ctx, rewardBoxX, bannerY, halfBoxW, bannerH, 14);
    ctx.fillStyle = `${rewardAccent}1f`;
    ctx.fill();
    ctx.strokeStyle = choice.canAfford ? rewardAccent : 'rgba(255, 255, 255, 0.2)';
    ctx.lineWidth = 1.8;
    ctx.stroke();

    drawPill(
      ctx,
      rewardBoxX + halfBoxW / 2 - 44,
      bannerY + 9,
      88,
      20,
      `${rewardAccent}30`,
      rewardAccent,
      1.1
    );
    ctx.font = `800 10.5px ${FONT_SANS}`;
    ctx.fillStyle = '#ffffff';
    ctx.fillText('馈赠', rewardBoxX + halfBoxW / 2, bannerY + 19.5);

    ctx.font = `900 16px ${FONT_SANS}`;
    ctx.fillStyle = choice.canAfford ? rewardAccent : 'rgba(255, 255, 255, 0.45)';
    ctx.fillText(choice.rewardText, rewardBoxX + halfBoxW / 2, bannerY + 50, halfBoxW - 18);

    // Full Description Text
    const descY = bannerY + bannerH + 18;
    ctx.font = `700 13.5px ${FONT_SANS}`;
    ctx.fillStyle = choice.canAfford ? '#f2e8fc' : 'rgba(242, 232, 252, 0.56)';
    drawWrappedText(
      ctx,
      choice.desc,
      cardX + 34,
      descY,
      cardW - 68,
      21,
      'center',
      3
    );

    // Unaffordable Warning Banner
    if (!choice.canAfford) {
      const warnW = Math.min(cardW - 64, 460);
      const warnH = 30;
      const warnY = cardY + cardH - warnH - 16;
      drawPill(
        ctx,
        cx - warnW / 2,
        warnY,
        warnW,
        warnH,
        'rgba(255, 56, 86, 0.24)',
        '#ff6b81',
        1.4
      );
      ctx.font = `800 12px ${FONT_SANS}`;
      ctx.fillStyle = '#ffb8c6';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(
        choice.disabledReason ?? '条件不足，稍后再来',
        cx,
        warnY + warnH / 2 + 0.5,
        warnW - 20
      );
    }
  }

  // Two Side-by-Side Action Buttons: [接受献祭] & [离开]
  const btnGap = 22;
  const btnW = clamp(Math.floor((cardW - btnGap) / 2), 210, 290);
  const btnH = 48;
  const btnY = Math.min(height - 86, cardY + cardH + 20);
  const acceptX = cx - btnW - btnGap / 2;
  const leaveX = cx + btnGap / 2;

  const canAfford = Boolean(choice?.canAfford);
  const acceptId = 'sacrifice:0';
  const leaveId = 'sacrifice:leave';
  pushRect(ui, { id: acceptId, x: acceptX, y: btnY, w: btnW, h: btnH });
  pushRect(ui, { id: leaveId, x: leaveX, y: btnY, w: btnW, h: btnH });

  const acceptActive = ui.selectedIndex === 0 || ui.hoveredId === acceptId;
  const leaveActive = ui.selectedIndex === 1 || ui.hoveredId === leaveId;

  // Accept Sacrifice Button
  drawPanel(
    ctx,
    acceptX,
    btnY,
    btnW,
    btnH,
    24,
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
    acceptActive ? 2.6 : 1.7,
    canAfford && acceptActive
  );
  ctx.font = `900 15px ${FONT_SANS}`;
  ctx.fillStyle = !canAfford
    ? 'rgba(255, 184, 198, 0.48)'
    : acceptActive
      ? '#140d21'
      : '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(
    canAfford ? '接受献祭' : '条件不足',
    acceptX + btnW / 2,
    btnY + btnH / 2 + 0.5
  );

  // Leave Altar Button
  drawPanel(
    ctx,
    leaveX,
    btnY,
    btnW,
    btnH,
    24,
    leaveActive ? '#ff9ff3' : 'rgba(22, 11, 34, 0.92)',
    leaveActive ? '#ffffff' : 'rgba(255, 159, 243, 0.55)',
    leaveActive ? 2.6 : 1.6,
    false
  );
  ctx.font = `900 15px ${FONT_SANS}`;
  ctx.fillStyle = leaveActive ? '#140d21' : '#ffffff';
  ctx.fillText('离开', leaveX + btnW / 2, btnY + btnH / 2 + 0.5);

  if (!ui.isTouchUi) {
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
  h: number
): void {
  const id = `shop_item:${itemIdx}`;
  pushRect(ui, { id, x, y, w, h });

  const isSelected = ui.selectedIndex === itemIdx;
  const isHovered = ui.hoveredId === id;
  const active = isSelected || isHovered;
  const canAfford = run.diamonds >= item.price;
  const activeWeapon = run.weapons[run.activeWeaponIdx];
  const buyable = !item.sold && canAfford;
  const yOff = active && !item.sold ? -6 : 0;
  const top = y + yOff;

  drawPanel(
    ctx,
    x,
    top,
    w,
    h,
    16,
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
    active ? 2.8 : 1.6,
    active && !item.sold
  );

  // Sold overlay badge
  if (item.sold) {
    ctx.font = `900 18px ${FONT_SANS}`;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.36)';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('已售罄', x + w / 2, top + h / 2);
    return;
  }

  // Top row: Tag pill (+ Category tag for weapons) + Price pill
  ctx.font = `800 10.5px ${FONT_SANS}`;
  const tagLabel =
    item.shelf === 'weapon' && item.weapon
      ? `${item.tag}·${CATEGORY_LABEL[getWeaponDef(item.weapon.weaponId).category]}`
      : item.tag;
  const tagW = Math.min(w - 92, Math.max(54, ctx.measureText(tagLabel).width + 16));
  drawPill(ctx, x + 12, top + 12, tagW, 22, `${item.color}26`, item.color, 1.2);
  ctx.fillStyle = item.color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(tagLabel, x + 12 + tagW / 2, top + 23.5, tagW - 8);

  const priceTxt = `🪙 ${item.price}`;
  ctx.font = `900 13px ${FONT_DISPLAY}`;
  const priceW = Math.max(62, ctx.measureText(priceTxt).width + 16);
  drawPill(
    ctx,
    x + w - priceW - 12,
    top + 11,
    priceW,
    24,
    canAfford ? 'rgba(255, 209, 102, 0.2)' : 'rgba(255, 71, 87, 0.24)',
    canAfford ? '#ffd166' : '#ff4757',
    1.3
  );
  ctx.fillStyle = canAfford ? '#ffeaa7' : '#ff9eb5';
  ctx.fillText(priceTxt, x + w - priceW / 2 - 12, top + 23.5);

  let bodyY = top + 46;

  if (item.shelf === 'weapon' && item.weapon) {
    // Weapon Title
    ctx.font = `900 17px ${FONT_SANS}`;
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(`${item.icon} ${item.name}`, x + 14, bodyY, w - 28);
    bodyY += 28;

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

    const boxX = x + 12;
    const boxW = w - 24;
    const boxH = 48;
    roundRectPath(ctx, boxX, bodyY, boxW, boxH, 9);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.lineWidth = 1;
    ctx.stroke();

    const halfW = boxW / 2;
    const drawStatCell = (
      cx: number,
      cy: number,
      maxW: number,
      baseText: string,
      baseColor: string,
      deltaText: string,
      deltaColor: string
    ) => {
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.font = `800 11.5px ${FONT_SANS}`;
      ctx.fillStyle = baseColor;
      ctx.fillText(baseText, cx, cy, deltaText ? maxW - 40 : maxW);
      if (deltaText) {
        const bw = Math.min(ctx.measureText(baseText).width, maxW - 40);
        ctx.font = `800 10px ${FONT_SANS}`;
        ctx.fillStyle = deltaColor;
        ctx.fillText(deltaText, cx + bw + 4, cy, Math.max(26, maxW - bw - 4));
      }
    };

    const row1Y = bodyY + 14;
    const row2Y = bodyY + 34;
    const cellPad = 8;
    const cellW = halfW - cellPad * 1.5;

    drawStatCell(
      boxX + cellPad,
      row1Y,
      cellW,
      `攻 ${dmg}`,
      '#ffffff',
      dmgDiff !== 0 ? (dmgDiff > 0 ? `▲+${dmgDiff}` : `▼${dmgDiff}`) : '',
      dmgDiff > 0 ? '#2ed573' : '#ff6b81'
    );
    drawStatCell(
      boxX + halfW + 2,
      row1Y,
      cellW,
      `速 ${rate.toFixed(1)}/s`,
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
      `暴 ${critPct}%`,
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

    bodyY += boxH + 10;

    if (item.weapon.mods.length > 0) {
      ctx.font = `800 11px ${FONT_SANS}`;
      ctx.fillStyle = '#a8f9ff';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      const modTxt = item.weapon.mods
        .map((m) => `${STAR_CORE_MODS[m].icon}${STAR_CORE_MODS[m].name}`)
        .join(' ');
      ctx.fillText(`附带星核: ${modTxt}`, x + 14, bodyY, w - 28);
      bodyY += 18;
    }

    ctx.font = `700 11.5px ${FONT_SANS}`;
    ctx.fillStyle = '#ffeaa7';
    const synH = drawWrappedText(ctx, item.desc, x + 14, bodyY, w - 28, 16, 'left', 2);
    bodyY += synH + 6;

    if (item.subText) {
      ctx.font = `700 11px ${FONT_SANS}`;
      ctx.fillStyle = '#d8d0ee';
      drawWrappedText(ctx, item.subText, x + 14, bodyY, w - 28, 15, 'left', 2);
    }
  } else {
    // Supply Card: Centered Icon Emblem + Name + Description + Live Subtext
    const iconCy = top + 74;
    ctx.beginPath();
    ctx.arc(x + w / 2, iconCy, 30, 0, Math.PI * 2);
    ctx.fillStyle = `${item.color}22`;
    ctx.fill();
    ctx.strokeStyle = item.color;
    ctx.lineWidth = 2.2;
    ctx.stroke();

    ctx.font = `900 28px ${FONT_SANS}`;
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(item.icon, x + w / 2, iconCy + 2);

    ctx.font = `900 18px ${FONT_SANS}`;
    ctx.fillStyle = '#ffffff';
    ctx.fillText(item.name, x + w / 2, top + 124, w - 24);

    // Subtle divider
    ctx.strokeStyle = `${item.color}44`;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(x + 26, top + 142);
    ctx.lineTo(x + w - 26, top + 142);
    ctx.stroke();

    ctx.font = `700 12.5px ${FONT_SANS}`;
    ctx.fillStyle = '#ebe4f7';
    drawWrappedText(ctx, item.desc, x + 18, top + 154, w - 36, 18, 'left', 3);

    const liveSubText =
      item.supplyKind === 'heal'
        ? `当前生命 ${run.hp}/${run.maxHp}`
        : item.supplyKind === 'mp_refill'
          ? `当前蓝量 ${Math.floor(run.mp)}/${run.maxMp}`
          : item.supplyKind === 'max_shield'
            ? `当前护盾上限 ${run.maxShield}`
            : item.supplyKind === 'max_mp'
              ? `当前蓝量上限 ${run.maxMp}`
              : item.supplyKind === 'max_hp'
                ? `当前生命上限 ${run.maxHp}`
                : item.subText ?? '';

    if (liveSubText) {
      ctx.font = `800 11.5px ${FONT_SANS}`;
      ctx.fillStyle = item.color;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillText(liveSubText, x + w / 2, top + h - 48, w - 24);
    }
  }

  // Bottom Purchase CTA Pill
  const ctaY = top + h - 38;
  drawPill(
    ctx,
    x + 16,
    ctaY,
    w - 32,
    26,
    !buyable
      ? 'rgba(255, 71, 87, 0.16)'
      : active
        ? item.color
        : `${item.color}26`,
    !buyable ? 'rgba(255, 107, 129, 0.45)' : active ? '#ffffff' : item.color,
    1.3
  );
  ctx.font = `900 11.5px ${FONT_SANS}`;
  ctx.fillStyle = !buyable ? '#ff9eb5' : active ? '#140d21' : '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(buyable ? '购买' : '金币不足', x + w / 2, ctaY + 13.5);
}

function renderShopScreen(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  run: RunState,
  ui: UiState,
  _time: number
): void {
  // Translucent dark cosmic scrim over the live planetary stage behind
  ctx.fillStyle = 'rgba(10, 6, 26, 0.84)';
  ctx.fillRect(0, 0, width, height);
  drawGlobalMutePill(ctx, width, ui);

  const margin = 18;
  const contentW = width - margin * 2;
  const activeWeapon = run.weapons[run.activeWeaponIdx] ?? run.weapons[0];

  // =========================================================================
  // Top Bar: Diamonds, Vitals, Merchant Caption, Current Weapons & Swap Button
  // =========================================================================
  const topH = 78;
  drawPanel(
    ctx,
    margin,
    12,
    contentW - 106,
    topH,
    14,
    'rgba(16, 10, 32, 0.92)',
    '#55efc4',
    1.8,
    true
  );

  // Right side geometry computed first so left header text never collides
  const swapBtnW = 114;
  const slotW = clamp((contentW - 106 - 370 - swapBtnW) / 2, 148, 220);
  const swapBtnX = margin + contentW - 106 - swapBtnW - 10;
  const slotsStartX = swapBtnX - slotW * 2 - 16;
  const leftMaxW = Math.max(200, slotsStartX - margin - 24);

  // Left: Shop Title + Caption + Diamonds + Vitals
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
    if (inst) {
      pushRect(ui, { id: slotId, x: wx, y: wy, w: slotW, h: wh });
    }
    const hov = ui.hoveredId === slotId;

    if (inst) {
      const wd = getWeaponDef(inst.weaponId);
      const rar = RARITY_META[inst.rarity];
      const dmg = getWeaponDamage(inst);
      const rate = getWeaponFireRate(inst, run);
      const critPct = Math.round(getWeaponCritChance(inst, run) * 100);
      const mp = getEffectiveMpCost(inst);

      drawPanel(
        ctx,
        wx,
        wy,
        slotW,
        wh,
        10,
        isAct ? 'rgba(34, 22, 62, 0.98)' : 'rgba(20, 14, 38, 0.72)',
        isAct ? rar.color : hov ? '#ffffff' : 'rgba(255, 255, 255, 0.22)',
        isAct ? 2.4 : 1.3,
        false
      );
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
      ctx.fillText(
        `攻${dmg} · 速${rate.toFixed(1)}/s · 暴${critPct}%`,
        wx + 8,
        wy + 24,
        slotW - 16
      );

      ctx.font = `700 9.5px ${FONT_SANS}`;
      ctx.fillStyle = '#c8d6e5';
      const modStr =
        inst.mods.length > 0
          ? inst.mods.map((m) => STAR_CORE_MODS[m].icon).join('')
          : '空';
      const mpTxt = mp === 0 ? '0蓝' : `${mp}蓝`;
      ctx.fillText(
        `${rar.label} · ${mpTxt} · 核${inst.mods.length}/2(${modStr})`,
        wx + 8,
        wy + 42,
        slotW - 16
      );
    } else {
      drawPanel(
        ctx,
        wx,
        wy,
        slotW,
        wh,
        10,
        'rgba(16, 10, 30, 0.45)',
        'rgba(255, 255, 255, 0.16)',
        1.1,
        false
      );
      ctx.font = `700 11px ${FONT_SANS}`;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.36)';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('空武器槽', wx + slotW / 2, wy + wh / 2);
    }
  }

  // Swap Active Weapon Button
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
  if (ui.isTouchUi) {
    ctx.fillText('⇄ 切换武器', swapBtnX + swapBtnW / 2, 51);
  } else {
    ctx.fillText('⇄ 切换武器', swapBtnX + swapBtnW / 2, 42);
    ctx.font = `700 10px ${FONT_SANS}`;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.fillText('Shift / Q', swapBtnX + swapBtnW / 2, 60);
  }

  // =========================================================================
  // Centered Single-Row Merchant Showcase (3-4 Items)
  // =========================================================================
  const showcaseTopY = 104;
  const footerY = ui.isTouchUi ? height - 76 : height - 102;
  const showcaseH = footerY - showcaseTopY - 14;

  drawPanel(
    ctx,
    margin,
    showcaseTopY,
    contentW,
    showcaseH,
    18,
    'rgba(14, 8, 28, 0.76)',
    'rgba(85, 239, 196, 0.32)',
    1.5,
    false
  );

  // Showcase Header Banner
  const count = ui.shopItems.length;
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
        cardH
      );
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

  const actions: {
    id: string;
    idx: number;
    label: string;
    sub: string;
    enabled: boolean;
    accent: string;
  }[] = [
    {
      id: 'shop_action:sell',
      idx: actionBaseIdx,
      label: canSell ? `出售 (+${sellPrice} 🪙)` : '出售',
      sub: canSell ? '回收当前手持武器' : '需持有两把武器',
      enabled: canSell,
      accent: '#ff9f43',
    },
    {
      id: 'shop_action:reroll',
      idx: actionBaseIdx + 1,
      label: `刷新 (${rerollCost} 🪙)`,
      sub: '换一批货品',
      enabled: canReroll,
      accent: '#ffd166',
    },
    {
      id: 'shop_action:leave',
      idx: actionBaseIdx + 2,
      label: '返回探索',
      sub: '回到当前星域',
      enabled: true,
      accent: '#2ed573',
    },
  ];

  const actGap = 14;
  const actW = (contentW - actGap * 2) / 3;
  const actH = 52;

  for (let i = 0; i < actions.length; i++) {
    const a = actions[i];
    const ax = margin + i * (actW + actGap);
    pushRect(ui, { id: a.id, x: ax, y: footerY, w: actW, h: actH });
    const isSel = ui.selectedIndex === a.idx;
    const isHov = ui.hoveredId === a.id;
    const active = isSel || isHov;

    drawPanel(
      ctx,
      ax,
      footerY,
      actW,
      actH,
      12,
      !a.enabled
        ? 'rgba(18, 12, 30, 0.58)'
        : active
          ? a.accent
          : 'rgba(20, 12, 38, 0.92)',
      !a.enabled ? 'rgba(255, 255, 255, 0.16)' : active ? '#ffffff' : a.accent,
      active ? 2.5 : 1.6,
      active && a.enabled
    );

    ctx.font = `900 13px ${FONT_SANS}`;
    ctx.fillStyle = !a.enabled
      ? 'rgba(255, 255, 255, 0.36)'
      : active
        ? '#140d21'
        : '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(a.label, ax + actW / 2, footerY + 19, actW - 14);

    ctx.font = `700 10.5px ${FONT_SANS}`;
    ctx.fillStyle = !a.enabled
      ? 'rgba(255, 255, 255, 0.28)'
      : active
        ? '#201233'
        : a.accent;
    ctx.fillText(a.sub, ax + actW / 2, footerY + 38, actW - 14);
  }

  if (!ui.isTouchUi) {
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
  drawMenuBackdrop(ctx, width, height, palette, time, 'choice');
  drawGlobalMutePill(ctx, width, ui);

  const cx = width / 2;
  const char = getCharacter(run.characterId);

  // Celebratory Header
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

  // Current Build Mini Summary
  const sumW = Math.min(width - 80, 680);
  drawPanel(
    ctx,
    cx - sumW / 2,
    158,
    sumW,
    54,
    14,
    'rgba(16, 10, 32, 0.86)',
    'rgba(255, 255, 255, 0.22)',
    1.4,
    false
  );
  const weaponsText = run.weapons
    .map((w) => `${getWeaponDef(w.weaponId).name}(${RARITY_META[w.rarity].label})`)
    .join(' + ');
  ctx.font = `800 12.5px ${FONT_SANS}`;
  ctx.fillStyle = '#ffeaa7';
  ctx.fillText(
    `${char.name}  |  ♥ ${run.hp}/${run.maxHp}  🛡 ${run.shield}/${run.maxShield}  💧 ${Math.floor(run.mp)}/${run.maxMp}  🪙 ${run.diamonds}  |  击杀 ${run.totalKills}`,
    cx,
    176
  );
  ctx.font = `700 11.5px ${FONT_SANS}`;
  ctx.fillStyle = '#9ceeff';
  ctx.fillText(`当前武装：${weaponsText}`, cx, 198, sumW - 24);

  // Two Dramatic Choice Cards
  const cardGap = 28;
  const cardW = clamp((width - 120 - cardGap) / 2, 290, 420);
  const cardH = clamp(height - 320, 230, 300);
  const cardY = 236;

  const choices: {
    id: string;
    idx: number;
    badge: string;
    title: string;
    desc: string;
    bullets: string[];
    accent: string;
    bg: string;
  }[] = [
    {
      id: 'sector3:victory',
      idx: 0,
      badge: '凯旋结局',
      title: '就此凯旋',
      desc: '满载星辉与战利品归航，为这场旅途画上句号。',
      bullets: [
        '• 结算本局战绩与星域纪录',
        '• 带着满舱收获安心收官',
      ],
      accent: '#ffd166',
      bg: 'rgba(38, 26, 18, 0.92)',
    },
    {
      id: 'sector3:abyss',
      idx: 1,
      badge: '真结局挑战',
      title: '跃入虚空深渊',
      desc: '穿越相位星与引力奇点，直面沉睡在深空的「噬星古神」。',
      bullets: [
        '• 护盾重蓄，先带走一项星穹赐福',
        '• 闯过第 4 星域，解锁真结局',
      ],
      accent: '#ff3ea5',
      bg: 'rgba(34, 10, 46, 0.94)',
    },
  ];

  const startX = cx - (cardW * 2 + cardGap) / 2;
  const selIdx = clamp(ui.selectedIndex, 0, 1);

  for (const c of choices) {
    const x = startX + c.idx * (cardW + cardGap);
    pushRect(ui, { id: c.id, x, y: cardY, w: cardW, h: cardH });
    const isSel = selIdx === c.idx;
    const isHov = ui.hoveredId === c.id;
    const active = isSel || isHov;
    const yOff = active ? -6 : 0;

    drawPanel(
      ctx,
      x,
      cardY + yOff,
      cardW,
      cardH,
      18,
      c.bg,
      active ? '#ffffff' : c.accent,
      active ? 3.2 : 2,
      true
    );

    drawPill(ctx, x + 20, cardY + yOff + 20, 122, 24, `${c.accent}28`, c.accent, 1.3);
    ctx.font = `800 11.5px ${FONT_SANS}`;
    ctx.fillStyle = c.accent;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(c.badge, x + 81, cardY + yOff + 32.5);

    ctx.font = `900 20px ${FONT_SANS}`;
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(c.title, x + 20, cardY + yOff + 58, cardW - 40);

    ctx.font = `700 12.5px ${FONT_SANS}`;
    ctx.fillStyle = '#e8e0f5';
    const descH = drawWrappedText(
      ctx,
      c.desc,
      x + 20,
      cardY + yOff + 92,
      cardW - 40,
      18,
      'left',
      3
    );

    let by = cardY + yOff + 104 + descH;
    ctx.font = `700 12px ${FONT_SANS}`;
    ctx.fillStyle = c.idx === 1 ? '#ffb8e2' : '#ffeaa7';
    for (const b of c.bullets) {
      ctx.fillText(b, x + 20, by, cardW - 40);
      by += 21;
    }

    // Bottom CTA pill
    drawPill(
      ctx,
      x + 24,
      cardY + yOff + cardH - 48,
      cardW - 48,
      32,
      active ? c.accent : `${c.accent}28`,
      active ? '#ffffff' : c.accent,
      1.6
    );
    ctx.font = `900 13.5px ${FONT_SANS}`;
    ctx.fillStyle = active ? '#140d21' : '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      c.idx === 0 ? '凯旋归航' : '进入深渊',
      x + cardW / 2,
      cardY + yOff + cardH - 32
    );
  }

  if (!ui.isTouchUi) {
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
  // Translucent dark cosmic scrim over frozen world
  ctx.fillStyle = 'rgba(8, 5, 20, 0.82)';
  ctx.fillRect(0, 0, width, height);

  const compact = width < 920 || height < 520;
  const confirmActive = ui.pauseConfirmAction !== null;

  const padX = compact ? 10 : clamp(Math.floor(width * 0.036), 22, 52);
  const padY = compact ? 8 : clamp(Math.floor(height * 0.04), 18, 36);
  const footerReserve = ui.isTouchUi ? (compact ? 10 : 18) : compact ? 34 : 44;

  const boxX = padX;
  const boxY = padY;
  const boxW = Math.max(300, width - padX * 2);
  const boxH = Math.max(220, height - padY - footerReserve);

  // Outer Backpack Frame
  drawPanel(
    ctx,
    boxX,
    boxY,
    boxW,
    boxH,
    compact ? 14 : 20,
    'rgba(15, 9, 32, 0.96)',
    '#5cf2ff',
    2.2,
    true
  );

  // -------------------------------------------------------------------------
  // Header Strip
  // -------------------------------------------------------------------------
  const headerH = compact ? 32 : 44;
  ctx.save();
  ctx.font = `900 ${compact ? 15 : 20}px ${FONT_SANS}`;
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  const titleLabel = '背包与暂停';
  ctx.fillText(titleLabel, boxX + (compact ? 12 : 20), boxY + headerH / 2 + 0.5);

  if (run) {
    const pal = getBiomePalette(run.sectorIndex);
    const stageText = `第 ${formatStageCode(run.sectorIndex, run.stageIndex)} 关 · ${pal.name}`;
    const titleW = ctx.measureText(titleLabel).width;
    ctx.font = `800 ${compact ? 10 : 11.5}px ${FONT_SANS}`;
    const pillW = Math.min(180, ctx.measureText(stageText).width + 18);
    const pillH = compact ? 19 : 22;
    const pillX = boxX + (compact ? 12 : 20) + titleW + 10;
    const pillY = boxY + (headerH - pillH) / 2;
    const rightGuard = boxX + boxW - (compact ? 120 : 190);
    if (pillX + pillW < rightGuard) {
      drawPill(ctx, pillX, pillY, pillW, pillH, `${pal.accent}24`, pal.accent, 1.2);
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.fillText(stageText, pillX + pillW / 2, pillY + pillH / 2 + 0.5, pillW - 10);

      if (!run.isTutorial) {
        const slotText = `槽位 ${(run.saveSlotIndex ?? ui.activeSaveSlot) + 1}`;
        const slotW = Math.min(72, ctx.measureText(slotText).width + 16);
        const slotX = pillX + pillW + 8;
        if (slotX + slotW < rightGuard) {
          drawPill(ctx, slotX, pillY, slotW, pillH, 'rgba(56, 239, 125, 0.16)', '#38ef7d', 1.1);
          ctx.fillStyle = '#c8ffe0';
          ctx.fillText(slotText, slotX + slotW / 2, pillY + pillH / 2 + 0.5, slotW - 8);
        }
      }
    }
  }

  ctx.font = `700 ${compact ? 10 : 11.5}px ${FONT_SANS}`;
  ctx.fillStyle = 'rgba(205, 224, 255, 0.78)';
  ctx.textAlign = 'right';
  ctx.fillText(
    ui.isTouchUi ? '点击武器卡切换手持' : '点击武器卡切武 · Esc 继续',
    boxX + boxW - (compact ? 12 : 20),
    boxY + headerH / 2 + 0.5
  );

  ctx.strokeStyle = 'rgba(92, 242, 255, 0.24)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(boxX + 10, boxY + headerH);
  ctx.lineTo(boxX + boxW - 10, boxY + headerH);
  ctx.stroke();
  ctx.restore();

  // -------------------------------------------------------------------------
  // Main Two-Column Geometry (~68% Left Backpack | ~30% Right Controls)
  // -------------------------------------------------------------------------
  const innerPadX = compact ? 10 : 18;
  const innerPadY = compact ? 8 : 14;
  const bodyX = boxX + innerPadX;
  const bodyY = boxY + headerH + innerPadY;
  const bodyW = boxW - innerPadX * 2;
  const bodyH = boxH - headerH - innerPadY * 2;

  const colGap = compact ? 10 : 16;
  const leftW = Math.floor((bodyW - colGap) * 0.68);
  const rightW = bodyW - colGap - leftW;
  const rightX = bodyX + leftW + colGap;

  // =========================================================================
  // LEFT MAIN AREA (~68%): 实时背包详情 (武器 / 角色技能 / 已觉醒天赋)
  // =========================================================================
  const secGap = compact ? 6 : 10;
  const weaponsSecH = Math.floor(bodyH * (compact ? 0.41 : 0.37));
  const charSecH = Math.floor(bodyH * (compact ? 0.27 : 0.25));
  const talentSecH = Math.max(48, bodyH - weaponsSecH - charSecH - secGap * 2);

  const weaponsY = bodyY;
  const charY = weaponsY + weaponsSecH + secGap;
  const talentY = charY + charSecH + secGap;

  if (run) {
    // -----------------------------------------------------------------------
    // Section 1: 持有武器（主 / 副槽位）
    // -----------------------------------------------------------------------
    const secHeadH = compact ? 16 : 20;
    ctx.font = `800 ${compact ? 10.5 : 12.5}px ${FONT_SANS}`;
    ctx.fillStyle = '#5cf2ff';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText('武器', bodyX + 2, weaponsY);

    const wGap = compact ? 8 : 12;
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
        drawPanel(
          ctx,
          wx,
          wCardY,
          wCardW,
          wCardH,
          compact ? 10 : 14,
          'rgba(22, 14, 42, 0.5)',
          'rgba(255, 255, 255, 0.14)',
          1.2,
          false
        );
        ctx.font = `800 ${compact ? 11 : 13}px ${FONT_SANS}`;
        ctx.fillStyle = 'rgba(255, 255, 255, 0.38)';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('空武器槽', wx + wCardW / 2, wCardY + wCardH * 0.44);
        ctx.font = `700 ${compact ? 9 : 11}px ${FONT_SANS}`;
        ctx.fillStyle = 'rgba(255, 255, 255, 0.26)';
        ctx.fillText(
          '探索中可拾取或购买',
          wx + wCardW / 2,
          wCardY + wCardH * 0.66,
          wCardW - 16
        );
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
        compact ? 10 : 14,
        isActive ? 'rgba(34, 21, 64, 0.96)' : 'rgba(20, 13, 38, 0.84)',
        isActive ? rar.color : isHov ? '#ffffff' : 'rgba(255, 255, 255, 0.2)',
        isActive ? 2.4 : isHov ? 2 : 1.3,
        isActive
      );

      const cp = compact ? 7 : 12;
      let cy = wCardY + (compact ? 6 : 10);

      // Top row: Name + Rarity Badge + [当前手持]
      const activeBadgeW = isActive ? (compact ? 48 : 60) : 0;
      const rarBadgeW = compact ? 30 : 40;
      const rightBadgesW = rarBadgeW + (isActive ? activeBadgeW + 4 : 0) + 4;

      ctx.font = `900 ${compact ? 12 : 15}px ${FONT_SANS}`;
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(
        `${wd.melee ? '⚔' : '🔫'} ${wd.name}`,
        wx + cp,
        cy + (compact ? 7 : 9),
        Math.max(48, wCardW - cp * 2 - rightBadgesW)
      );

      // Rarity badge
      const badgeH = compact ? 15 : 18;
      let rx = wx + wCardW - cp;
      if (isActive) {
        rx -= activeBadgeW;
        drawPill(ctx, rx, cy, activeBadgeW, badgeH, rar.color);
        ctx.font = `900 ${compact ? 8.5 : 10}px ${FONT_SANS}`;
        ctx.fillStyle = '#140d21';
        ctx.textAlign = 'center';
        ctx.fillText('当前手持', rx + activeBadgeW / 2, cy + badgeH / 2 + 0.5);
        rx -= 4;
      }
      rx -= rarBadgeW;
      drawPill(ctx, rx, cy, rarBadgeW, badgeH, `${rar.color}28`, rar.color, 1.1);
      ctx.font = `800 ${compact ? 8.5 : 10}px ${FONT_SANS}`;
      ctx.fillStyle = rar.color;
      ctx.textAlign = 'center';
      ctx.fillText(rar.label, rx + rarBadgeW / 2, cy + badgeH / 2 + 0.5);

      cy += compact ? 19 : 25;

      // Stats Strip: 伤害 / 射速 / 耗蓝 / 暴击
      const statBarH = compact ? 18 : 24;
      roundRectPath(ctx, wx + cp, cy, wCardW - cp * 2, statBarH, 6);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.font = `800 ${compact ? 9.5 : 11.5}px ${FONT_SANS}`;
      ctx.fillStyle = '#eef7ff';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      const statsStr = `伤害 ${dmg} · 射速 ${rate.toFixed(1)}/s · ${mpTxt} · 暴击 ${critPct}%`;
      ctx.fillText(statsStr, wx + cp + 6, cy + statBarH / 2 + 0.5, wCardW - cp * 2 - 12);

      cy += statBarH + (compact ? 4 : 7);

      // Jump Synergy
      ctx.font = `700 ${compact ? 9.5 : 11.5}px ${FONT_SANS}`;
      ctx.fillStyle = '#ffeaa7';
      const synLH = compact ? 12 : 15;
      const synMaxLines = compact ? 1 : 2;
      const synUsed = drawWrappedText(
        ctx,
        `跳联: ${wd.jumpSynergy}`,
        wx + cp,
        cy,
        wCardW - cp * 2,
        synLH,
        'left',
        synMaxLines
      );
      cy += synUsed + (compact ? 3 : 6);

      // Socketed Star Core Mods
      const remainH = wCardY + wCardH - cy - (compact ? 4 : 7);
      if (remainH >= 12) {
        if (inst.mods.length === 0) {
          ctx.font = `700 ${compact ? 9 : 10.5}px ${FONT_SANS}`;
          ctx.fillStyle = 'rgba(186, 200, 230, 0.55)';
          ctx.textAlign = 'left';
          ctx.textBaseline = 'top';
          ctx.fillText('未镶嵌星核', wx + cp, cy, wCardW - cp * 2);
        } else {
          const modRowH = compact ? 14 : 21;
          for (let m = 0; m < inst.mods.length; m++) {
            const my = cy + m * (modRowH + (compact ? 2 : 4));
            if (my + modRowH > wCardY + wCardH - 3) break;
            const mod = STAR_CORE_MODS[inst.mods[m]];
            roundRectPath(ctx, wx + cp, my, wCardW - cp * 2, modRowH, 6);
            ctx.fillStyle = `${mod.color}1e`;
            ctx.fill();
            ctx.strokeStyle = `${mod.color}66`;
            ctx.lineWidth = 1;
            ctx.stroke();

            ctx.font = `800 ${compact ? 9 : 11}px ${FONT_SANS}`;
            ctx.fillStyle = mod.color;
            ctx.textAlign = 'left';
            ctx.textBaseline = 'middle';
            const prefix = `${mod.icon} ${mod.name}`;
            ctx.fillText(prefix, wx + cp + 5, my + modRowH / 2 + 0.5);
            const prefixW = ctx.measureText(prefix).width;

            const descX = wx + cp + 5 + prefixW + 5;
            const descAvailW = wx + wCardW - cp - 5 - descX;
            if (descAvailW > 36) {
              ctx.font = `700 ${compact ? 8.5 : 10.5}px ${FONT_SANS}`;
              ctx.fillStyle = '#e8f1ff';
              ctx.fillText(`· ${mod.desc}`, descX, my + modRowH / 2 + 0.5, descAvailW);
            }
          }
        }
      }
    }

    // -----------------------------------------------------------------------
    // Section 2: 角色与技能
    // -----------------------------------------------------------------------
    const ch = getCharacter(run.characterId);
    drawPanel(
      ctx,
      bodyX,
      charY,
      leftW,
      charSecH,
      compact ? 10 : 14,
      'rgba(20, 12, 38, 0.88)',
      `${ch.accentColor}88`,
      1.5,
      false
    );

    const portraitZoneW = compact ? 86 : 148;
    const pScale = compact ? 0.56 : 0.86;
    drawCharacterPortrait(
      ctx,
      ch,
      bodyX + (compact ? 24 : 38),
      charY + charSecH / 2,
      pScale,
      time,
      true
    );

    // Character Name + Title next to portrait
    const nameX = bodyX + (compact ? 44 : 70);
    const nameMaxW = Math.max(36, portraitZoneW - (compact ? 46 : 74));
    ctx.font = `900 ${compact ? 12 : 16}px ${FONT_SANS}`;
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(ch.name, nameX, charY + charSecH * 0.36, nameMaxW);

    ctx.font = `800 ${compact ? 9 : 11}px ${FONT_SANS}`;
    ctx.fillStyle = ch.accentColor;
    ctx.fillText(ch.title, nameX, charY + charSecH * 0.66, nameMaxW);

    // Divider between portrait identity & skills
    const skillStartX = bodyX + portraitZoneW + (compact ? 6 : 12);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(skillStartX - (compact ? 4 : 8), charY + 8);
    ctx.lineTo(skillStartX - (compact ? 4 : 8), charY + charSecH - 8);
    ctx.stroke();

    const skillsW = bodyX + leftW - skillStartX - (compact ? 8 : 14);
    const halfSkillGap = compact ? 8 : 14;

    if (!compact) {
      // Desktop: Side-by-side Active Skill & Passive Skill boxes
      const colW = Math.floor((skillsW - halfSkillGap) / 2);

      // Active Skill
      ctx.font = `900 12.5px ${FONT_SANS}`;
      ctx.fillStyle = ch.accentColor;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(
        `✦ 主动技能 · ${ch.tacticalSkillName} (CD ${ch.tacticalSkillCooldown}s)`,
        skillStartX,
        charY + 11,
        colW
      );
      ctx.font = `700 11.5px ${FONT_SANS}`;
      ctx.fillStyle = '#eef2ff';
      drawWrappedText(ctx, ch.tacticalSkillDesc, skillStartX, charY + 32, colW, 17, 'left', 4);

      // Passive Skill
      const passX = skillStartX + colW + halfSkillGap;
      ctx.font = `900 12.5px ${FONT_SANS}`;
      ctx.fillStyle = '#ffd166';
      ctx.fillText(`◈ 被动技能 · ${ch.passiveName}`, passX, charY + 11, colW);
      ctx.font = `700 11.5px ${FONT_SANS}`;
      ctx.fillStyle = '#fff3cf';
      drawWrappedText(ctx, ch.passiveDesc, passX, charY + 32, colW, 17, 'left', 4);
    } else {
      // Compact mobile landscape: Two tidy stacked rows with full descriptions
      const rowH = Math.floor((charSecH - 10) / 2);
      const r1Y = charY + 5;
      const r2Y = r1Y + rowH + 2;

      ctx.font = `800 10px ${FONT_SANS}`;
      ctx.fillStyle = ch.accentColor;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(
        `✦ 主动·${ch.tacticalSkillName} (${ch.tacticalSkillCooldown}s)`,
        skillStartX,
        r1Y,
        skillsW
      );
      ctx.font = `700 9.5px ${FONT_SANS}`;
      ctx.fillStyle = '#eef2ff';
      drawWrappedText(ctx, ch.tacticalSkillDesc, skillStartX, r1Y + 13, skillsW, 11.5, 'left', 2);

      ctx.font = `800 10px ${FONT_SANS}`;
      ctx.fillStyle = '#ffd166';
      ctx.fillText(`◈ 被动·${ch.passiveName}`, skillStartX, r2Y, skillsW);
      ctx.font = `700 9.5px ${FONT_SANS}`;
      ctx.fillStyle = '#fff3cf';
      drawWrappedText(ctx, ch.passiveDesc, skillStartX, r2Y + 13, skillsW, 11.5, 'left', 2);
    }

    // -----------------------------------------------------------------------
    // Section 3: 天赋
    // -----------------------------------------------------------------------
    drawPanel(
      ctx,
      bodyX,
      talentY,
      leftW,
      talentSecH,
      compact ? 10 : 14,
      'rgba(18, 11, 34, 0.86)',
      'rgba(162, 155, 254, 0.42)',
      1.4,
      false
    );

    const ownedRelics: RelicDef[] = [];
    for (const [relicId, cnt] of Object.entries(run.relicCounts)) {
      if (cnt > 0) {
        const def = getRelicById(relicId);
        if (def) ownedRelics.push(def);
      }
    }

    const tHeadH = compact ? 18 : 26;
    ctx.font = `800 ${compact ? 10.5 : 12.5}px ${FONT_SANS}`;
    ctx.fillStyle = '#c77dff';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      ownedRelics.length > 0 ? `天赋 (${ownedRelics.length})` : '天赋',
      bodyX + (compact ? 9 : 14),
      talentY + tHeadH / 2 + 2
    );

    const gridX = bodyX + (compact ? 8 : 12);
    const gridY = talentY + tHeadH + (compact ? 2 : 4);
    const gridW = leftW - (compact ? 16 : 24);
    const gridH = Math.max(24, talentSecH - tHeadH - (compact ? 8 : 12));

    if (ownedRelics.length === 0) {
      ctx.font = `700 ${compact ? 11 : 13}px ${FONT_SANS}`;
      ctx.fillStyle = 'rgba(215, 205, 240, 0.56)';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('暂无天赋', bodyX + leftW / 2, gridY + gridH / 2);
    } else {
      const cols = compact
        ? ownedRelics.length <= 2
          ? 2
          : 3
        : ownedRelics.length <= 4
          ? 2
          : 3;
      const cellGapX = compact ? 5 : 9;
      const cellGapY = compact ? 4 : 8;
      const minCellH = compact ? 26 : 52;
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
        const cx = gridX + col * (cellW + cellGapX);
        const cy = gridY + row * (cellH + cellGapY);

        roundRectPath(ctx, cx, cy, cellW, cellH, compact ? 7 : 10);
        ctx.fillStyle = `${relic.color}16`;
        ctx.fill();
        ctx.strokeStyle = `${relic.color}66`;
        ctx.lineWidth = 1.1;
        ctx.stroke();

        // Top line: Icon + Name + Tag pill
        const pad = compact ? 5 : 8;
        ctx.font = `800 ${compact ? 9.5 : 12}px ${FONT_SANS}`;
        ctx.fillStyle = '#ffffff';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        const tagW = compact ? 38 : 50;
        ctx.fillText(
          `${relic.icon} ${relic.name}`,
          cx + pad,
          cy + (compact ? 3 : 6),
          Math.max(32, cellW - pad * 2 - tagW - 4)
        );

        const pillH = compact ? 12 : 16;
        drawPill(
          ctx,
          cx + cellW - pad - tagW,
          cy + (compact ? 2.5 : 5),
          tagW,
          pillH,
          `${relic.color}2a`,
          relic.color,
          0.9
        );
        ctx.font = `700 ${compact ? 7.5 : 9}px ${FONT_SANS}`;
        ctx.fillStyle = relic.color;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(
          relic.tag,
          cx + cellW - pad - tagW / 2,
          cy + (compact ? 2.5 : 5) + pillH / 2 + 0.5,
          tagW - 4
        );

        // Concise effect description
        const descTop = cy + (compact ? 15 : 24);
        const descAvailH = cy + cellH - descTop - (compact ? 2 : 5);
        if (descAvailH >= 10) {
          const lh = compact ? 10.5 : 14;
          const maxL = Math.max(1, Math.min(compact ? 2 : 3, Math.floor(descAvailH / lh)));
          ctx.font = `700 ${compact ? 8.5 : 10.5}px ${FONT_SANS}`;
          ctx.fillStyle = '#e5def5';
          drawWrappedText(ctx, relic.desc, cx + pad, descTop, cellW - pad * 2, lh, 'left', maxL);
        }
      }

      if (ownedRelics.length > shownCount) {
        const moreTxt = `+${ownedRelics.length - shownCount} 项`;
        ctx.font = `800 10px ${FONT_SANS}`;
        ctx.fillStyle = '#ffd166';
        ctx.textAlign = 'right';
        ctx.textBaseline = 'middle';
        ctx.fillText(moreTxt, bodyX + leftW - (compact ? 9 : 14), talentY + tHeadH / 2 + 2);
      }
    }
  } else {
    drawPanel(
      ctx,
      bodyX,
      bodyY,
      leftW,
      bodyH,
      14,
      'rgba(18, 11, 34, 0.85)',
      'rgba(255, 255, 255, 0.16)',
      1.3,
      false
    );
    ctx.font = `800 15px ${FONT_SANS}`;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('冒险尚未开始', bodyX + leftW / 2, bodyY + bodyH / 2);
  }

  // =========================================================================
  // RIGHT SIDE PANEL (~30%): 紧凑状态栏 + 菜单与设置按钮
  // =========================================================================
  const vitalsH = compact ? 44 : 72;
  drawPanel(
    ctx,
    rightX,
    bodyY,
    rightW,
    vitalsH,
    compact ? 10 : 14,
    'rgba(22, 13, 44, 0.92)',
    'rgba(255, 209, 102, 0.45)',
    1.4,
    false
  );

  if (run) {
    const pal = getBiomePalette(run.sectorIndex);
    ctx.font = `800 ${compact ? 10 : 12}px ${FONT_SANS}`;
    ctx.fillStyle = '#9ceeff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      `第 ${formatStageCode(run.sectorIndex, run.stageIndex)} 关 · ${pal.name}`,
      rightX + rightW / 2,
      bodyY + (compact ? 13 : 20),
      rightW - 14
    );

    // Compact vitals row: HP / Shield / MP / Gold Coins
    const rowY = bodyY + (compact ? 31 : 49);
    const segW = (rightW - 12) / 4;
    const vitals: { label: string; color: string }[] = [
      { label: `♥${run.hp}/${run.maxHp}`, color: '#ff6b81' },
      { label: `🛡${run.shield}/${run.maxShield}`, color: '#74f2ff' },
      { label: `💧${Math.floor(run.mp)}`, color: '#70a1ff' },
      { label: `🪙${run.diamonds}`, color: '#ffd166' },
    ];
    ctx.font = `800 ${compact ? 9.5 : 12}px ${FONT_DISPLAY}`;
    for (let i = 0; i < vitals.length; i++) {
      ctx.fillStyle = vitals[i].color;
      ctx.fillText(
        vitals[i].label,
        rightX + 6 + segW * (i + 0.5),
        rowY,
        segW - 2
      );
    }
  } else {
    ctx.font = `800 12px ${FONT_SANS}`;
    ctx.fillStyle = '#9ceeff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('⏸ 暂停中', rightX + rightW / 2, bodyY + vitalsH / 2);
  }

  // Action Buttons
  const canManualSave = Boolean(run && !run.isTutorial);
  const slotNum = run ? (run.saveSlotIndex ?? ui.activeSaveSlot) + 1 : ui.activeSaveSlot + 1;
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
            compactLabel: `💾 保存进度 · 槽位 ${slotNum}`,
            sub: `槽位 ${slotNum}`,
            color: '#38ef7d',
          },
        ]
      : []),
    {
      id: 'pause:layout',
      label: '⚙ UI 布局设置',
      sub: '自定义按键布局',
      color: '#5cf2ff',
    },
    {
      id: 'pause:swap_weapon_pos',
      label: ui.weaponSlotsSwapped ? '⇄ 武器位置：2上1下' : '⇄ 武器位置：1上2下',
      sub: '互换上下武器键',
      color: '#74b9ff',
    },
    {
      id: 'pause:mute',
      label: ui.muted ? '🔇 音效：关' : '🔊 音效：开',
      color: ui.muted ? '#ff6b81' : '#a29bfe',
    },
    { id: 'pause:dev', label: '🛠 开发者工具', color: '#feca57' },
    { id: 'pause:retry', label: '↻ 重开本关', color: '#ffd166' },
    { id: 'pause:abandon', label: '✕ 放弃本局', color: '#ff6b81' },
  ];

  const btnStartY = bodyY + vitalsH + (compact ? 4 : 8);
  const btnAreaH = Math.max(120, bodyY + bodyH - btnStartY);
  const btnGap = compact
    ? pauseButtons.length >= 8
      ? 3
      : pauseButtons.length >= 7
        ? 4
        : 5
    : pauseButtons.length >= 8
      ? 6
      : pauseButtons.length >= 7
        ? 7
        : 9;
  const btnH = Math.min(
    compact ? 36 : 54,
    Math.floor((btnAreaH - btnGap * (pauseButtons.length - 1)) / pauseButtons.length)
  );
  const totalBtnsH = btnH * pauseButtons.length + btnGap * (pauseButtons.length - 1);
  const offsetY = btnStartY + Math.max(0, Math.floor((btnAreaH - totalBtnsH) / 2));

  const selIdx = clamp(ui.selectedIndex, 0, pauseButtons.length - 1);
  const allowTwoLine = btnH >= 40;
  const btnRadius = Math.min(compact ? 10 : 14, Math.floor(btnH / 2));
  for (let i = 0; i < pauseButtons.length; i++) {
    const b = pauseButtons[i];
    const by = offsetY + i * (btnH + btnGap);
    if (!confirmActive) {
      pushRect(ui, { id: b.id, x: rightX, y: by, w: rightW, h: btnH });
    }
    const active = !confirmActive && (selIdx === i || ui.hoveredId === b.id);

    drawPanel(
      ctx,
      rightX,
      by,
      rightW,
      btnH,
      btnRadius,
      active ? b.color : 'rgba(255, 255, 255, 0.07)',
      active ? '#ffffff' : b.color,
      active ? 2.4 : 1.4,
      active
    );

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (b.sub && allowTwoLine) {
      ctx.font = `900 ${compact ? 11.5 : 14}px ${FONT_SANS}`;
      ctx.fillStyle = active ? '#140d21' : '#ffffff';
      ctx.fillText(b.label, rightX + rightW / 2, by + btnH * 0.36, rightW - 14);

      ctx.font = `700 ${compact ? 8.5 : 10.5}px ${FONT_SANS}`;
      ctx.fillStyle = active ? 'rgba(20, 13, 33, 0.85)' : 'rgba(195, 232, 255, 0.82)';
      ctx.fillText(b.sub, rightX + rightW / 2, by + btnH * 0.72, rightW - 14);
    } else {
      const displayLabel = !allowTwoLine && b.compactLabel ? b.compactLabel : b.label;
      ctx.font = `900 ${compact ? (btnH < 28 ? 10.5 : btnH < 32 ? 11 : 12) : 14.5}px ${FONT_SANS}`;
      ctx.fillStyle = active ? '#140d21' : '#ffffff';
      ctx.fillText(displayLabel, rightX + rightW / 2, by + btnH / 2 + 0.5, rightW - 14);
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

    // Dimming veil over backpack
    ctx.fillStyle = 'rgba(6, 3, 14, 0.72)';
    ctx.fillRect(0, 0, width, height);

    const modalW = clamp(Math.floor(width * 0.44), 300, 440);
    const modalH = compact ? 174 : 216;
    const mx = Math.floor((width - modalW) / 2);
    const my = Math.floor((height - modalH) / 2);

    drawPanel(
      ctx,
      mx,
      my,
      modalW,
      modalH,
      compact ? 16 : 20,
      'rgba(22, 11, 38, 0.98)',
      accent,
      2.6,
      true
    );

    // Icon badge
    const iconY = my + (compact ? 30 : 38);
    ctx.beginPath();
    ctx.arc(mx + modalW / 2, iconY, compact ? 16 : 20, 0, Math.PI * 2);
    ctx.fillStyle = `${accent}26`;
    ctx.fill();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.font = `900 ${compact ? 16 : 20}px ${FONT_SANS}`;
    ctx.fillStyle = accent;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(isRetry ? '↻' : '⚠', mx + modalW / 2, iconY + 1);

    // Title & Consequence Subtext
    ctx.font = `900 ${compact ? 17 : 21}px ${FONT_SANS}`;
    ctx.fillStyle = '#ffffff';
    ctx.fillText(title, mx + modalW / 2, my + (compact ? 66 : 82));

    ctx.font = `700 ${compact ? 11.5 : 13.5}px ${FONT_SANS}`;
    ctx.fillStyle = isRetry ? '#ffeaa7' : '#ffb8c6';
    ctx.fillText(subtext, mx + modalW / 2, my + (compact ? 90 : 110), modalW - 32);

    // Confirm & Cancel Buttons
    const mBtnGap = 14;
    const mBtnW = Math.floor((modalW - 44 - mBtnGap) / 2);
    const mBtnH = compact ? 38 : 46;
    const mBtnY = my + modalH - mBtnH - (compact ? 24 : 30);
    const confirmX = mx + 22;
    const cancelX = confirmX + mBtnW + mBtnGap;

    pushRect(ui, { id: confirmId, x: confirmX, y: mBtnY, w: mBtnW, h: mBtnH });
    pushRect(ui, { id: cancelId, x: cancelX, y: mBtnY, w: mBtnW, h: mBtnH });

    const confirmHov = ui.hoveredId === confirmId;
    const cancelHov = ui.hoveredId === cancelId;

    // High-contrast Confirm button
    drawPanel(
      ctx,
      confirmX,
      mBtnY,
      mBtnW,
      mBtnH,
      mBtnH / 2,
      confirmHov ? '#ffffff' : accent,
      '#ffffff',
      confirmHov ? 2.6 : 1.8,
      true
    );
    ctx.font = `900 ${compact ? 13 : 15}px ${FONT_SANS}`;
    ctx.fillStyle = isRetry || confirmHov ? '#140d21' : '#ffffff';
    ctx.fillText('✓ 确认', confirmX + mBtnW / 2, mBtnY + mBtnH / 2 + 0.5);

    // Cancel button
    drawPanel(
      ctx,
      cancelX,
      mBtnY,
      mBtnW,
      mBtnH,
      mBtnH / 2,
      cancelHov ? 'rgba(255, 255, 255, 0.22)' : 'rgba(255, 255, 255, 0.08)',
      cancelHov ? '#ffffff' : 'rgba(255, 255, 255, 0.36)',
      cancelHov ? 2.2 : 1.5,
      false
    );
    ctx.font = `900 ${compact ? 13 : 15}px ${FONT_SANS}`;
    ctx.fillStyle = '#ffffff';
    ctx.fillText('取消', cancelX + mBtnW / 2, mBtnY + mBtnH / 2 + 0.5);

    // Keyboard shortcut note (desktop only)
    if (!ui.isTouchUi) {
      ctx.font = `700 ${compact ? 9.5 : 11}px ${FONT_SANS}`;
      ctx.fillStyle = 'rgba(220, 214, 240, 0.65)';
      ctx.fillText('Enter 确认 · Esc 取消', mx + modalW / 2, my + modalH - 11);
    }
  }

  if (!ui.isTouchUi) {
    drawFooterHint(
      ctx,
      width,
      height,
      confirmActive ? 'Enter 确认 · Esc 取消' : '↑ / ↓ 选择 · Enter 确认 · Esc 继续'
    );
  }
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
  const isTrue = victory && ui.trueVictory;
  drawMenuBackdrop(
    ctx,
    width,
    height,
    palette,
    time,
    isTrue ? 'true_victory' : victory ? 'victory' : 'gameover'
  );
  drawGlobalMutePill(ctx, width, ui);

  const cx = width / 2;
  const accent = isTrue ? '#ff3ea5' : victory ? '#ffd166' : '#ff6b81';

  // Heroic / Dramatic Banner
  drawPill(ctx, cx - 120, 38, 240, 30, 'rgba(18, 10, 34, 0.88)', accent, 2);
  ctx.font = `900 13px ${FONT_DISPLAY}`;
  ctx.fillStyle = accent;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(
    isTrue ? '真结局 · 虚空深渊' : victory ? '凯旋通关' : '旅途暂歇',
    cx,
    53.5
  );

  ctx.font = `900 34px ${FONT_SANS}`;
  ctx.fillStyle = '#ffffff';
  ctx.fillText(
    isTrue
      ? '噬星古神已被喂饱，群星归于安宁'
      : victory
        ? '巨兽心满意足，星海为你闪耀'
        : '巨兽还在等下一顿星际大餐',
    cx,
    108
  );

  // Full Run Summary Card
  const cardW = Math.min(width - 64, 720);
  const cardH = 290;
  const cardX = cx - cardW / 2;
  const cardY = 148;

  drawPanel(
    ctx,
    cardX,
    cardY,
    cardW,
    cardH,
    20,
    'rgba(16, 10, 30, 0.9)',
    accent,
    2.2,
    true
  );

  if (run) {
    const ch = getCharacter(run.characterId);
    drawCharacterPortrait(ctx, ch, cardX + 76, cardY + 72, 1.15, time, victory);

    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.font = `900 22px ${FONT_SANS}`;
    ctx.fillStyle = '#ffffff';
    ctx.fillText(`${ch.name} · ${ch.title}`, cardX + 138, cardY + 34);

    ctx.font = `700 13px ${FONT_SANS}`;
    ctx.fillStyle = accent;
    ctx.fillText(
      `到达进度：第 ${run.sectorIndex + 1} 星域 ${formatStageCode(run.sectorIndex, run.stageIndex)} (${getBiomePalette(run.sectorIndex).name})`,
      cardX + 138,
      cardY + 66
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
      drawPanel(
        ctx,
        sx,
        sy,
        statW,
        66,
        12,
        'rgba(255, 255, 255, 0.06)',
        st.color,
        1.4,
        false
      );
      ctx.font = `700 11px ${FONT_SANS}`;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText(st.label, sx + statW / 2, sy + 12);
      ctx.font = `900 20px ${FONT_DISPLAY}`;
      ctx.fillStyle = st.color;
      ctx.fillText(st.value, sx + statW / 2, sy + 32);
    }

    // Final Weapons List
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

    // Best record footer inside card
    ctx.font = `700 11.5px ${FONT_SANS}`;
    ctx.fillStyle = '#ffeaa7';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'bottom';
    ctx.fillText(
      `历史最佳：星域 ${ui.bestSector} · ${ui.bestStages} 关`,
      cardX + cardW - 22,
      cardY + cardH - 12
    );
  }

  // Action Buttons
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
  const btnGap = 18;
  const btnW = victory ? 220 : Math.min(200, Math.floor((width - 80 - btnGap * 2) / 3));
  const btnH = 50;
  const btnY = cardY + cardH + 28;
  const totalBtnsW = btnW * btns.length + btnGap * (btns.length - 1);
  const startBtnX = cx - totalBtnsW / 2;
  const selIdx = clamp(ui.selectedIndex, 0, btns.length - 1);

  for (let i = 0; i < btns.length; i++) {
    const b = btns[i];
    const bx = startBtnX + i * (btnW + btnGap);
    pushRect(ui, { id: b.id, x: bx, y: btnY, w: btnW, h: btnH });
    const active = selIdx === i || ui.hoveredId === b.id;

    drawPanel(
      ctx,
      bx,
      btnY,
      btnW,
      btnH,
      25,
      active ? b.color : 'rgba(18, 10, 34, 0.88)',
      active ? '#ffffff' : b.color,
      active ? 2.8 : 1.8,
      true
    );
    ctx.font = `900 15px ${FONT_SANS}`;
    ctx.fillStyle = active ? '#140d21' : '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(b.label, bx + btnW / 2, btnY + btnH / 2 + 0.5, btnW - 18);
  }

  if (!ui.isTouchUi) {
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
