import {
  evaluateFeedingAlchemy,
  getBiomePalette,
  getSectorDifficulty,
  getShopSeasoningSynergyHint,
  SEASONINGS,
} from '../data/biomes';
import { CHARACTERS, getCharacter } from '../data/characters';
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
import { getSelectableNodeIds } from '../mapGen';
import { clamp } from '../math';
import type {
  BiomePalette,
  CharacterDef,
  GameScreen,
  MapNode,
  MapNodeKind,
  RelicRarity,
  RunState,
  ShopItem,
  WeaponInstance,
} from '../types';
import type { ClickRect, UiState } from '../ui';
import {
  CATEGORY_LABEL,
  drawDiamondIcon,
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

const RELIC_RARITY_STYLE: Record<
  RelicRarity,
  { label: string; border: string; bg: string; text: string }
> = {
  common: {
    label: '普通',
    border: '#dfe6e9',
    bg: 'rgba(223, 230, 233, 0.16)',
    text: '#eef2f7',
  },
  rare: {
    label: '稀有',
    border: '#5cf2ff',
    bg: 'rgba(92, 242, 255, 0.2)',
    text: '#8cf6ff',
  },
  epic: {
    label: '史诗',
    border: '#ffbe55',
    bg: 'rgba(255, 190, 85, 0.24)',
    text: '#ffdf96',
  },
};

const NODE_META: Record<
  MapNodeKind,
  { name: string; short: string; icon: string; color: string; desc: string }
> = {
  normal: {
    name: '普通星系',
    short: '普通',
    icon: '✦',
    color: '#5cf2ff',
    desc: '经典绕星跳跃与常规守卫，收集调味料喂食终点巨兽后可获得星际遗物与金币。',
  },
  elite: {
    name: '高危精英星系',
    short: '精英',
    icon: '☠',
    color: '#ff5e7e',
    desc: '招牌精英怪镇守！击败必掉大量蓝球、金币与高概率武器/调味料，稀有遗物爆率大增。',
  },
  treasure: {
    name: '补给星群',
    short: '补给',
    icon: '★',
    color: '#ffd166',
    desc: '富含金币、武器掉落与调味料的富饶星群，低风险高收益，适合整备构筑。',
  },
  shop: {
    name: '星际驿站商店',
    short: '商店',
    icon: '◈',
    color: '#55efc4',
    desc: '五大服务齐聚：买武器、嵌星核芯片、购调味料、生存补给、回收旧武器！',
  },
  boss: {
    name: '星域巨兽首领',
    short: '巨兽',
    icon: '👹',
    color: '#ff9ff3',
    desc: '星域终极巨兽！经历 P1 / P2 多阶段大战破防后，跃入巨口完成喂食处决！',
  },
};

const BOSS_NAMES_BY_SECTOR = [
  '贪食原初巨兽',
  '冰冠巨鲸',
  '锻炉暴君（主线终战）',
  '噬星古神（真结局）',
];

const DIFFICULTY_BADGE_META: Record<number, { color: string; rarityHint: string }> = {
  1: { color: '#55efc4', rarityHint: '精良装备已开启' },
  2: { color: '#74f2ff', rarityHint: '稀有装备已解锁' },
  3: { color: '#ff9f43', rarityHint: '史诗装备已解锁' },
  4: { color: '#ff3ea5', rarityHint: '传说装备爆率拉满' },
};

function pushRect(ui: UiState, rect: ClickRect): void {
  ui.clickRects.push(rect);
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
  const w = 96;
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
  ctx.fillText(ui.muted ? '🔇 静音 [M]' : '🔊 音效 [M]', x + w / 2, y + h / 2 + 0.5);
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

  // Floating seasonings & diamonds around orbit
  for (let i = 0; i < 3; i++) {
    const a = -time * 0.65 + i * ((Math.PI * 2) / 3);
    const ox = Math.cos(a) * radius * 1.32;
    const oy = Math.sin(a) * radius * 1.32;
    if (i === 0) drawStarIcon(ctx, ox, oy, 7, 3.2, 5, '#ffd166');
    else drawDiamondIcon(ctx, ox, oy, 10, palette.diamondColor);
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

  // Title Header
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const titleSize = clamp(width * 0.044, 34, 54);
  ctx.font = `900 ${titleSize}px ${FONT_DISPLAY}`;
  ctx.fillStyle = 'rgba(18, 8, 34, 0.55)';
  ctx.fillText('THEY NEED TO BE FED', cx + 4, 72);
  ctx.fillStyle = '#ffffff';
  ctx.fillText('THEY NEED TO BE FED', cx, 68);

  // ROGUE 2.0 Badge Pill
  const badgeW = 340;
  drawPill(ctx, cx - badgeW / 2, 102, badgeW, 30, 'rgba(20, 10, 38, 0.88)', '#5cf2ff', 2);
  ctx.font = `900 14px ${FONT_DISPLAY}`;
  ctx.fillStyle = '#5cf2ff';
  ctx.fillText('ROGUE 2.0  //  星轨跳跃 × 24 武器 × 7 角色', cx, 117.5);
  ctx.restore();

  // Animated Diorama in Center
  const dioramaR = clamp(Math.min(width, height) * 0.125, 62, 86);
  const dioramaY = height * 0.43;
  drawMiniTitleDiorama(ctx, cx, dioramaY, dioramaR, palette, time);

  // Best Record Pill (if exists)
  if (ui.bestSector > 0) {
    const recText = `最佳纪录：到达星域 ${ui.bestSector} · 单局通关 ${ui.bestStages} 关`;
    ctx.font = `800 12.5px ${FONT_SANS}`;
    const rw = ctx.measureText(recText).width + 32;
    drawPill(
      ctx,
      cx - rw / 2,
      dioramaY + dioramaR + 40,
      rw,
      26,
      'rgba(18, 10, 32, 0.82)',
      '#ffd166',
      1.5
    );
    ctx.fillStyle = '#ffeaa7';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(recText, cx, dioramaY + dioramaR + 53.5);
  }

  // Primary CTA Button
  const btnW = 340;
  const btnH = 54;
  const btnX = cx - btnW / 2;
  const btnY = Math.min(height - 156, dioramaY + dioramaR + (ui.bestSector > 0 ? 78 : 54));
  const hovered = ui.hoveredId === 'title:start';
  const pulse = 0.5 + 0.5 * Math.sin(time * 4.5);

  pushRect(ui, { id: 'title:start', x: btnX, y: btnY, w: btnW, h: btnH });
  drawPanel(
    ctx,
    btnX,
    btnY,
    btnW,
    btnH,
    27,
    hovered ? '#2ed573' : '#180d2c',
    hovered ? '#ffffff' : '#5cf2ff',
    hovered ? 3 : 2.2 + pulse * 0.8,
    true
  );
  ctx.font = `900 17px ${FONT_SANS}`;
  ctx.fillStyle = hovered ? '#140d21' : '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('按 Space / Enter 或点击开始', cx, btnY + btnH / 2 + 1);

  // Dual-Input Reference Strip
  const refW = Math.min(width - 40, 860);
  const refH = 54;
  const refX = cx - refW / 2;
  const refY = height - refH - 36;
  drawPanel(
    ctx,
    refX,
    refY,
    refW,
    refH,
    14,
    'rgba(14, 8, 28, 0.82)',
    'rgba(255, 255, 255, 0.2)',
    1.4,
    false
  );
  ctx.font = `800 12px ${FONT_SANS}`;
  ctx.fillStyle = '#5cf2ff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(
    '双模式无缝操作 · 完全自动锁敌（专注绕星跳跃、劈弹与武器联动）',
    cx,
    refY + 17
  );
  ctx.font = `700 11.5px ${FONT_SANS}`;
  ctx.fillStyle = '#f5effa';
  ctx.fillText(
    'A/D 或 ←/→ 移动  |  Space/W/↑ 跳跃  |  左键/J/Z 攻击  |  右键/K/X 技能  |  Shift/Q/Tab/中键 切武  |  E/F 拾取',
    cx,
    refY + 37,
    refW - 24
  );

  drawFooterHint(ctx, width, height, '按 Space / Enter / 点击开始冒险 · [M] 静音');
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
  ctx.fillText('选择你的星际勇者（7 位可选）', cx, 32);

  ctx.font = `700 12px ${FONT_SANS}`;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.fillText('每位角色拥有独立血/盾/蓝面板、专属跳跃联动初武、主动技能与被动机制', cx, 55);

  // Back button top-left
  const backRect: ClickRect = { id: 'char:back', x: 18, y: 16, w: 94, h: 30 };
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
  ctx.fillText('← 返回 [Esc]', backRect.x + backRect.w / 2, backRect.y + backRect.h / 2 + 0.5);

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
  ctx.font = `900 15px ${FONT_SANS}`;
  ctx.fillStyle = '#140d21';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('出征星海 [Space]', cBtnX + confirmW / 2, cBtnY + cBtnH / 2 + 0.5);

  drawFooterHint(
    ctx,
    width,
    height,
    '方向键 / WASD / 鼠标选择角色 · Space / Enter / 双击出征 · Esc 返回'
  );
}

// ============================================================================
// Screen 3: MAP (4-Sector Star Map)
// ============================================================================

function computeNodePos(
  node: MapNode,
  layerCounts: number[],
  areaX: number,
  areaY: number,
  areaW: number,
  areaH: number
): { x: number; y: number } {
  const numLayers = layerCounts.length;
  const stepX = numLayers > 1 ? areaW / (numLayers - 1) : 0;
  const x = areaX + node.layer * stepX;

  const count = layerCounts[node.layer] || 1;
  const ratio = count === 1 ? 0.5 : (node.lane + 0.5) / count;
  const y = areaY + ratio * areaH;
  return { x, y };
}

function renderMapScreen(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  run: RunState,
  ui: UiState,
  time: number
): void {
  const palette = getBiomePalette(run.sectorIndex);
  const diff = getSectorDifficulty(run.sectorIndex);
  const diffMeta = DIFFICULTY_BADGE_META[diff.level] ?? DIFFICULTY_BADGE_META[1];
  drawMenuBackdrop(ctx, width, height, palette, time, 'normal');
  drawGlobalMutePill(ctx, width, ui);

  const char = getCharacter(run.characterId);
  const map = run.sectorMap;
  const selectableIds = getSelectableNodeIds(map);
  const selIdx = clamp(ui.selectedIndex, 0, Math.max(0, selectableIds.length - 1));
  const selectedNodeId = selectableIds[selIdx] ?? null;

  // Top Run Summary Bar
  const topW = width - 140;
  const topH = 62;
  drawPanel(
    ctx,
    16,
    14,
    topW,
    topH,
    14,
    'rgba(16, 10, 30, 0.88)',
    palette.planetRim,
    1.8,
    true
  );

  // Mini hero portrait + sector title
  drawCharacterPortrait(ctx, char, 48, 45, 0.62, time, false);
  ctx.font = `900 15px ${FONT_SANS}`;
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(
    `${palette.name}  ·  星域 ${run.sectorIndex + 1} / ${run.inVoidAbyss ? 4 : 3}`,
    82,
    22
  );
  ctx.font = `700 11px ${FONT_SANS}`;
  ctx.fillStyle = palette.planetRim;
  ctx.fillText(`${char.name} (${char.title}) · ${palette.subtitle}`, 82, 44);

  // Vitals + Diamonds + Weapons in top bar
  let statX = Math.max(330, topW * 0.34);
  ctx.font = `800 12.5px ${FONT_SANS}`;
  ctx.textBaseline = 'middle';

  // HP
  drawHeart(ctx, statX, 34, 14, true);
  ctx.fillStyle = '#ffb8c2';
  ctx.fillText(`${run.hp}/${run.maxHp}`, statX + 12, 34);
  statX += 66;

  // Shield
  drawShieldIcon(ctx, statX, 34, 13, '#74f2ff', true);
  ctx.fillStyle = '#9ceeff';
  ctx.fillText(`${run.shield}/${run.maxShield}`, statX + 12, 34);
  statX += 66;

  // MP
  ctx.fillStyle = '#70a1ff';
  ctx.fillText(`💧${Math.floor(run.mp)}/${run.maxMp}`, statX, 34);
  statX += 84;

  // Diamonds
  drawDiamondIcon(ctx, statX, 34, 12, palette.diamondColor);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`${run.diamonds}`, statX + 12, 34);

  // Equipped Weapons & Carried Seasonings on second line of top bar
  let wX = Math.max(330, topW * 0.34);
  ctx.font = `700 11px ${FONT_SANS}`;
  for (let i = 0; i < run.weapons.length; i++) {
    const wi = run.weapons[i];
    const wd = getWeaponDef(wi.weaponId);
    const rar = RARITY_META[wi.rarity];
    const label = `[${i + 1}] ${wd.name}`;
    const lw = ctx.measureText(label).width + 14;
    drawPill(ctx, wX, 50, lw, 19, 'rgba(255, 255, 255, 0.08)', rar.color, 1.1);
    ctx.fillStyle = rar.color;
    ctx.textAlign = 'center';
    ctx.fillText(label, wX + lw / 2, 60);
    wX += lw + 6;
  }
  let row2EndX = wX;
  if (run.carriedSeasonings.length > 0) {
    const sTxt = `调味: ${run.carriedSeasonings.map((s) => SEASONINGS[s].icon).join('')}`;
    ctx.fillStyle = '#ffeaa7';
    ctx.textAlign = 'left';
    ctx.fillText(sTxt, wX + 4, 60);
    row2EndX = wX + 4 + ctx.measureText(sTxt).width;
  }

  // Right-aligned Difficulty Level Badge + Enemy Damage / Rarity Progression Hint
  const topRightX = 16 + topW - 12;
  const row1EndX = statX + 52;
  const diffAvailW = Math.max(150, topRightX - row1EndX - 12);
  const diffBadgeText = `难度 ${diff.label} · ${diffMeta.rarityHint}`;
  ctx.font = `800 11.5px ${FONT_SANS}`;
  const diffPillW = Math.min(diffAvailW, ctx.measureText(diffBadgeText).width + 20);
  const diffPillX = topRightX - diffPillW;
  drawPill(
    ctx,
    diffPillX,
    20,
    diffPillW,
    22,
    `${diffMeta.color}24`,
    diffMeta.color,
    1.3
  );
  ctx.fillStyle = diffMeta.color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(diffBadgeText, diffPillX + diffPillW / 2, 31.5, diffPillW - 12);

  const diffSubText = `敌血 ×${diff.enemyHpMult} · 攻速 ×${diff.enemyFireRateMult} · 敌伤 ${diff.lightDmg}-${diff.heavyDmg}`;
  const row2AvailW = Math.min(diffAvailW, Math.max(120, topRightX - row2EndX - 12));
  ctx.font = `700 10.5px ${FONT_SANS}`;
  ctx.fillStyle = '#e5dff5';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.fillText(diffSubText, topRightX, 58, row2AvailW);

  // Main Map Area (Left) + Node Detail Panel (Right)
  const detailW = clamp(width * 0.27, 260, 330);
  const mapPanelX = 16;
  const mapPanelY = 88;
  const mapPanelW = width - detailW - 44;
  const mapPanelH = height - 138;

  drawPanel(
    ctx,
    mapPanelX,
    mapPanelY,
    mapPanelW,
    mapPanelH,
    18,
    'rgba(14, 8, 28, 0.78)',
    'rgba(255, 255, 255, 0.2)',
    1.6,
    true
  );

  // Count nodes per layer
  const layerCounts = [0, 0, 0, 0, 0];
  for (const n of map.nodes) {
    layerCounts[n.layer] = Math.max(layerCounts[n.layer] ?? 0, n.lane + 1);
  }

  const graphX = mapPanelX + 74;
  const graphY = mapPanelY + 56;
  const graphW = mapPanelW - 148;
  const graphH = mapPanelH - 112;

  const posMap = new Map<string, { x: number; y: number }>();
  for (const n of map.nodes) {
    posMap.set(n.id, computeNodePos(n, layerCounts, graphX, graphY, graphW, graphH));
  }

  // Layer headers
  const layerNames = ['起点星群', '星域层 II', '星域层 III', '整备前哨', '星域巨兽'];
  ctx.font = `800 11px ${FONT_SANS}`;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  for (let l = 0; l < layerCounts.length; l++) {
    const lx = graphX + (l / (layerCounts.length - 1)) * graphW;
    ctx.fillText(layerNames[l], lx, mapPanelY + 18);
  }

  // Draw Edges
  for (const n of map.nodes) {
    const p1 = posMap.get(n.id);
    if (!p1) continue;
    for (const nextId of n.nextIds) {
      const p2 = posMap.get(nextId);
      if (!p2) continue;
      const isActivePath =
        n.id === map.currentNodeId && selectableIds.includes(nextId);
      const isTraversed = n.cleared && (map.nodes.find((k) => k.id === nextId)?.cleared ?? false);

      ctx.save();
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      if (isActivePath) {
        ctx.strokeStyle = '#ffd166';
        ctx.lineWidth = 3.2;
        ctx.setLineDash([8, 6]);
        ctx.lineDashOffset = -time * 28;
      } else if (isTraversed) {
        ctx.strokeStyle = 'rgba(92, 242, 255, 0.55)';
        ctx.lineWidth = 2.4;
      } else {
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
        ctx.lineWidth = 1.6;
      }
      ctx.stroke();
      ctx.restore();
    }
  }

  // Draw Nodes
  for (const n of map.nodes) {
    const pos = posMap.get(n.id);
    if (!pos) continue;
    const meta = NODE_META[n.kind];
    const isSelectable = selectableIds.includes(n.id);
    const isCurrent = n.id === map.currentNodeId;
    const isSelected = n.id === selectedNodeId;
    const isHovered = ui.hoveredId === `map_node:${n.id}`;
    const r = n.kind === 'boss' ? 30 : 23;

    if (isSelectable) {
      pushRect(ui, {
        id: `map_node:${n.id}`,
        x: pos.x - r - 8,
        y: pos.y - r - 8,
        w: (r + 8) * 2,
        h: (r + 8) * 2,
      });
    }

    // Pulsing selection halo
    if (isSelectable) {
      const pulse = 0.5 + 0.5 * Math.sin(time * 5.2);
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, r + 6 + pulse * 5, 0, Math.PI * 2);
      ctx.strokeStyle = isSelected || isHovered ? '#ffffff' : meta.color;
      ctx.globalAlpha = isSelected || isHovered ? 0.9 : 0.45;
      ctx.lineWidth = isSelected || isHovered ? 3 : 2;
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    // Node circle body
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, r, 0, Math.PI * 2);
    if (n.cleared && !isCurrent) {
      ctx.fillStyle = 'rgba(20, 16, 36, 0.85)';
      ctx.strokeStyle = 'rgba(92, 242, 255, 0.4)';
      ctx.lineWidth = 2;
    } else if (isCurrent) {
      ctx.fillStyle = 'rgba(46, 213, 115, 0.3)';
      ctx.strokeStyle = '#2ed573';
      ctx.lineWidth = 3;
    } else if (isSelectable) {
      ctx.fillStyle = isSelected || isHovered ? meta.color : 'rgba(22, 14, 42, 0.96)';
      ctx.strokeStyle = isSelected || isHovered ? '#ffffff' : meta.color;
      ctx.lineWidth = 2.6;
    } else {
      ctx.fillStyle = 'rgba(18, 12, 32, 0.72)';
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
      ctx.lineWidth = 1.6;
    }
    ctx.fill();
    ctx.stroke();

    // Icon inside node
    ctx.font = `900 ${n.kind === 'boss' ? 20 : 16}px ${FONT_SANS}`;
    ctx.fillStyle =
      n.cleared && !isCurrent
        ? '#5cf2ff'
        : isSelectable && (isSelected || isHovered)
          ? '#140d21'
          : isSelectable
            ? meta.color
            : 'rgba(255, 255, 255, 0.45)';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(n.cleared && !isCurrent ? '✓' : meta.icon, pos.x, pos.y + 1);

    // Label beneath node
    ctx.font = `800 11px ${FONT_SANS}`;
    ctx.fillStyle = isSelectable ? '#ffffff' : 'rgba(255, 255, 255, 0.5)';
    ctx.fillText(isCurrent ? '当前位置' : meta.short, pos.x, pos.y + r + 14);
  }

  // Right Side: Focused Node Detail Card
  const detX = mapPanelX + mapPanelW + 12;
  const detY = mapPanelY;
  const detH = mapPanelH;
  const focusedNode = map.nodes.find((n) => n.id === selectedNodeId) ?? null;
  const focusedMeta = focusedNode ? NODE_META[focusedNode.kind] : NODE_META.normal;

  drawPanel(
    ctx,
    detX,
    detY,
    detailW,
    detH,
    18,
    'rgba(16, 10, 32, 0.9)',
    focusedMeta.color,
    2,
    true
  );

  if (focusedNode) {
    ctx.font = `900 28px ${FONT_SANS}`;
    ctx.fillStyle = focusedMeta.color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(focusedMeta.icon, detX + detailW / 2, detY + 42);

    ctx.font = `900 20px ${FONT_SANS}`;
    ctx.fillStyle = '#ffffff';
    ctx.fillText(focusedMeta.name, detX + detailW / 2, detY + 76);

    if (focusedNode.kind === 'boss') {
      const bossLabel = BOSS_NAMES_BY_SECTOR[run.sectorIndex] ?? '星域巨兽';
      drawPill(
        ctx,
        detX + 20,
        detY + 98,
        detailW - 40,
        24,
        'rgba(255, 159, 243, 0.18)',
        '#ff9ff3',
        1.3
      );
      ctx.font = `800 12px ${FONT_SANS}`;
      ctx.fillStyle = '#ff9ff3';
      ctx.fillText(bossLabel, detX + detailW / 2, detY + 110.5);
    }

    ctx.font = `700 12.5px ${FONT_SANS}`;
    ctx.fillStyle = '#e8e2f5';
    drawWrappedText(
      ctx,
      focusedMeta.desc,
      detX + 20,
      detY + (focusedNode.kind === 'boss' ? 136 : 108),
      detailW - 40,
      19,
      'left',
      6
    );

    if (run.nextStageEnemyHpCut) {
      drawPill(
        ctx,
        detX + 18,
        detY + detH - 118,
        detailW - 36,
        28,
        'rgba(255, 99, 72, 0.2)',
        '#ff6348',
        1.3
      );
      ctx.font = `800 11.5px ${FONT_SANS}`;
      ctx.fillStyle = '#ffb8a8';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🔥🔥 炽辣食谱生效：下关敌怪 -25% 血量', detX + detailW / 2, detY + detH - 104);
    }

    // Enter Button
    const eBtnX = detX + 18;
    const eBtnY = detY + detH - 72;
    const eBtnW = detailW - 36;
    const eBtnH = 48;
    const eHov = ui.hoveredId === 'map:enter';
    pushRect(ui, { id: 'map:enter', x: eBtnX, y: eBtnY, w: eBtnW, h: eBtnH });
    drawPanel(
      ctx,
      eBtnX,
      eBtnY,
      eBtnW,
      eBtnH,
      24,
      eHov ? '#ffffff' : focusedMeta.color,
      '#ffffff',
      2,
      false
    );
    ctx.font = `900 15px ${FONT_SANS}`;
    ctx.fillStyle = '#140d21';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('跃迁进入 [Space]', eBtnX + eBtnW / 2, eBtnY + eBtnH / 2 + 0.5);
  }

  drawFooterHint(
    ctx,
    width,
    height,
    '方向键 / WASD 切换下一节点 · Space / Enter 或直接点击星图节点跃迁'
  );
}

// ============================================================================
// Screen 4: REWARD (Feeding Alchemy Settlement + 3 Relic Choices)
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
  const sum = ui.lastStageSummary;

  // Top Feeding Alchemy Settlement Header
  const headerW = Math.min(width - 48, 920);
  const hasRecipes = (sum?.recipes.length ?? 0) > 0;
  const headerH = hasRecipes ? 156 : 112;
  const headerX = cx - headerW / 2;
  const headerY = 24;

  drawPanel(
    ctx,
    headerX,
    headerY,
    headerW,
    headerH,
    18,
    'rgba(16, 10, 32, 0.9)',
    '#ffd166',
    2,
    true
  );

  // Huge Grade Badge on Left
  const grade = sum?.grade ?? 'B';
  const gradeColor =
    grade === 'S'
      ? '#ffd166'
      : grade === 'A'
        ? '#5cf2ff'
        : grade === 'B'
          ? '#2ed573'
          : '#dfe6e9';

  const gCx = headerX + 56;
  const gCy = headerY + 56;
  ctx.beginPath();
  ctx.arc(gCx, gCy, 36, 0, Math.PI * 2);
  ctx.fillStyle = `${gradeColor}22`;
  ctx.fill();
  ctx.strokeStyle = gradeColor;
  ctx.lineWidth = 3.5;
  ctx.stroke();

  ctx.font = `900 34px ${FONT_DISPLAY}`;
  ctx.fillStyle = gradeColor;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(grade, gCx, gCy - 2);
  ctx.font = `800 10px ${FONT_SANS}`;
  ctx.fillStyle = '#ffffff';
  ctx.fillText('风味评级', gCx, gCy + 24);

  // Title & Summary Stats
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.font = `900 22px ${FONT_SANS}`;
  ctx.fillStyle = '#ffffff';
  ctx.fillText('巨兽喂食结算 · 挑选 1 项星际遗物', headerX + 112, headerY + 18);

  if (sum) {
    const sIcons =
      sum.seasonings.length > 0
        ? sum.seasonings.map((s) => SEASONINGS[s].icon).join(' ')
        : '原味（未携带调味料）';
    ctx.font = `800 13px ${FONT_SANS}`;
    ctx.fillStyle = '#9ceeff';
    ctx.fillText(
      `本关获得 +${sum.diamondsEarned} ◆   ·   击败敌怪 ${sum.kills}   ·   喂食风味：${sIcons}`,
      headerX + 112,
      headerY + 52,
      headerW - 130
    );
  }

  // Triggered Hidden Recipes Pills
  if (sum && sum.recipes.length > 0) {
    const recY = headerY + 86;
    const recCount = sum.recipes.length;
    const recW = Math.min(280, (headerW - 130 - (recCount - 1) * 10) / recCount);
    for (let i = 0; i < recCount; i++) {
      const r = sum.recipes[i];
      const rx = headerX + 112 + i * (recW + 10);
      drawPanel(
        ctx,
        rx,
        recY,
        recW,
        56,
        10,
        'rgba(255, 255, 255, 0.08)',
        r.color,
        1.6,
        false
      );
      ctx.font = `900 12.5px ${FONT_SANS}`;
      ctx.fillStyle = r.color;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(`${r.icon} ${r.name}`, rx + 10, recY + 7, recW - 20);

      ctx.font = `700 10.5px ${FONT_SANS}`;
      ctx.fillStyle = '#ffffff';
      ctx.fillText(r.effectText, rx + 10, recY + 25, recW - 20);

      ctx.font = `600 9.5px ${FONT_SANS}`;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
      ctx.fillText(r.desc, rx + 10, recY + 40, recW - 20);
    }
  } else {
    ctx.font = `700 11.5px ${FONT_SANS}`;
    ctx.fillStyle = 'rgba(255, 234, 167, 0.78)';
    ctx.textAlign = 'left';
    ctx.fillText(
      '炼金提示：集齐 🔥+🔥 / ❄️+✨ / ⚡+🔥 / ⚡+❄️ / ✨+✨ 或四种全齐喂食巨兽，可触发隐藏食谱大奖！',
      headerX + 112,
      headerY + 80,
      headerW - 130
    );
  }

  // 3 Relic Cards
  const choices = ui.rewardChoices;
  if (choices.length === 0) {
    const bw = 240;
    const bh = 50;
    pushRect(ui, { id: 'reward:skip', x: cx - bw / 2, y: height / 2, w: bw, h: bh });
    drawPanel(ctx, cx - bw / 2, height / 2, bw, bh, 25, '#5cf2ff', '#ffffff', 2, true);
    ctx.font = `900 16px ${FONT_SANS}`;
    ctx.fillStyle = '#140d21';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('继续前进 [Space]', cx, height / 2 + bh / 2);
    drawFooterHint(ctx, width, height, '按 Space / Enter 或点击继续');
    return;
  }

  const cardGap = 22;
  const cardW = clamp(Math.floor((width - 100 - cardGap * 2) / 3), 230, 290);
  const cardH = clamp(height - headerY - headerH - 118, 250, 326);
  const totalW = cardW * choices.length + cardGap * (choices.length - 1);
  const startX = cx - totalW / 2;
  const cardY = headerY + headerH + 30;
  const selIdx = clamp(ui.selectedIndex, 0, choices.length - 1);

  for (let i = 0; i < choices.length; i++) {
    const relic = choices[i];
    const rStyle = RELIC_RARITY_STYLE[relic.rarity];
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
      active ? 'rgba(26, 16, 48, 0.96)' : 'rgba(16, 10, 30, 0.86)',
      active ? relic.color : rStyle.border,
      active ? 3 : 1.8,
      true
    );

    // Rarity Banner Pill
    drawPill(ctx, x + 16, cardY + yOff + 16, 62, 22, rStyle.bg, rStyle.border, 1.3);
    ctx.font = `800 11px ${FONT_SANS}`;
    ctx.fillStyle = rStyle.text;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(rStyle.label, x + 47, cardY + yOff + 27.5);

    // Tag pill on top-right
    drawPill(
      ctx,
      x + cardW - 68,
      cardY + yOff + 16,
      52,
      22,
      'rgba(255, 255, 255, 0.09)',
      relic.color,
      1.1
    );
    ctx.fillStyle = relic.color;
    ctx.fillText(relic.tag, x + cardW - 42, cardY + yOff + 27.5);

    // Big Relic Emblem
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
    ctx.font = `900 18px ${FONT_SANS}`;
    ctx.fillStyle = '#ffffff';
    ctx.fillText(relic.name, x + cardW / 2, cardY + yOff + 154, cardW - 24);

    // Owned count
    const owned = run.relicCounts[relic.id] ?? 0;
    if (owned > 0) {
      ctx.font = `700 11px ${FONT_SANS}`;
      ctx.fillStyle = '#ffeaa7';
      ctx.fillText(`已持有 ×${owned}`, x + cardW / 2, cardY + yOff + 176);
    }

    // Description
    ctx.font = `700 13px ${FONT_SANS}`;
    ctx.fillStyle = '#eae3f7';
    drawWrappedText(
      ctx,
      relic.desc,
      x + 20,
      cardY + yOff + (owned > 0 ? 194 : 182),
      cardW - 40,
      20,
      'left',
      4
    );

    // Select cue at bottom
    if (active) {
      drawPill(
        ctx,
        x + 28,
        cardY + yOff + cardH - 40,
        cardW - 56,
        26,
        relic.color,
        '#ffffff',
        1.2
      );
      ctx.font = `900 12px ${FONT_SANS}`;
      ctx.fillStyle = '#140d21';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('选择该遗物 [Space / 点击]', x + cardW / 2, cardY + yOff + cardH - 27);
    }
  }

  drawFooterHint(ctx, width, height, '← / → 选择星际遗物 · Space / Enter / 鼠标点击确认');
}

// ============================================================================
// Screen 5: SHOP (Interstellar Shop — Fixed-Rarity Weapons & Star Core Modding)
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

  // Extra check for mod slots full
  const activeWeapon = run.weapons[run.activeWeaponIdx];
  const modSlotsFull =
    item.shelf === 'mod' && activeWeapon !== undefined && activeWeapon.mods.length >= 2;
  const buyable = !item.sold && canAfford && !modSlotsFull;

  // Live seasoning recipe synergy check for seasoning rack cards
  let seasoningHint: string | null = null;
  let seasoningCompletesRecipe = false;
  if (item.shelf === 'seasoning' && item.seasoningKind && !item.sold) {
    seasoningHint = getShopSeasoningSynergyHint(run.carriedSeasonings, item.seasoningKind);
    const beforeIds = evaluateFeedingAlchemy(run.carriedSeasonings, 1).recipes.map((r) => r.id);
    const afterRecipes = evaluateFeedingAlchemy(
      [...run.carriedSeasonings, item.seasoningKind],
      1
    ).recipes;
    seasoningCompletesRecipe = afterRecipes.some((r) => !beforeIds.includes(r.id));
  }

  drawPanel(
    ctx,
    x,
    y,
    w,
    h,
    12,
    item.sold
      ? 'rgba(14, 10, 24, 0.5)'
      : active
        ? 'rgba(30, 18, 56, 0.96)'
        : seasoningCompletesRecipe
          ? 'rgba(34, 22, 46, 0.92)'
          : 'rgba(18, 11, 34, 0.88)',
    item.sold
      ? 'rgba(255, 255, 255, 0.12)'
      : active
        ? '#ffffff'
        : seasoningCompletesRecipe
          ? '#ffd166'
          : item.color,
    active ? 2.5 : seasoningCompletesRecipe ? 2.2 : 1.5,
    (active || seasoningCompletesRecipe) && !item.sold
  );

  // Sold overlay badge
  if (item.sold) {
    ctx.font = `900 14px ${FONT_SANS}`;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.36)';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('已售罄', x + w / 2, y + h / 2);
    return;
  }

  // Top row: Tag pill (+ Category tag for weapons) + Price pill
  ctx.font = `800 10px ${FONT_SANS}`;
  const tagLabel =
    item.shelf === 'weapon' && item.weapon
      ? `${item.tag}·${CATEGORY_LABEL[getWeaponDef(item.weapon.weaponId).category]}`
      : item.tag;
  const tagW = Math.max(40, ctx.measureText(tagLabel).width + 14);
  drawPill(ctx, x + 10, y + 8, tagW, 18, `${item.color}26`, item.color, 1.1);
  ctx.fillStyle = item.color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(tagLabel, x + 10 + tagW / 2, y + 17.5);

  const priceTxt = `◆ ${item.price}`;
  ctx.font = `900 12px ${FONT_DISPLAY}`;
  const priceW = Math.max(52, ctx.measureText(priceTxt).width + 14);
  drawPill(
    ctx,
    x + w - priceW - 10,
    y + 7,
    priceW,
    20,
    canAfford ? 'rgba(92, 242, 255, 0.16)' : 'rgba(255, 71, 87, 0.22)',
    canAfford ? '#5cf2ff' : '#ff4757',
    1.2
  );
  ctx.fillStyle = canAfford ? '#ffffff' : '#ff9eb5';
  ctx.fillText(priceTxt, x + w - priceW / 2 - 10, y + 17.5);

  // Item Title
  ctx.font = `900 13.5px ${FONT_SANS}`;
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(`${item.icon} ${item.name}`, x + 10, y + 31, w - 20);

  // Weapon-specific 4-stat comparison box (攻 / 速 / 暴 / 蓝耗 vs activeWeapon)
  let bodyY = y + 51;
  if (item.shelf === 'weapon' && item.weapon) {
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

    const boxX = x + 9;
    const boxW = w - 18;
    const boxH = 38;
    roundRectPath(ctx, boxX, bodyY, boxW, boxH, 7);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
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
      ctx.font = `800 10.5px ${FONT_SANS}`;
      ctx.fillStyle = baseColor;
      ctx.fillText(baseText, cx, cy, deltaText ? maxW - 36 : maxW);
      if (deltaText) {
        const bw = Math.min(ctx.measureText(baseText).width, maxW - 36);
        ctx.font = `800 9.5px ${FONT_SANS}`;
        ctx.fillStyle = deltaColor;
        ctx.fillText(deltaText, cx + bw + 3, cy, Math.max(24, maxW - bw - 3));
      }
    };

    const row1Y = bodyY + 11;
    const row2Y = bodyY + 27;
    const cellPad = 6;
    const cellW = halfW - cellPad * 1.5;

    // Top-left: 攻
    drawStatCell(
      boxX + cellPad,
      row1Y,
      cellW,
      `攻 ${dmg}`,
      '#ffffff',
      dmgDiff !== 0 ? (dmgDiff > 0 ? `▲+${dmgDiff}` : `▼${dmgDiff}`) : '',
      dmgDiff > 0 ? '#2ed573' : '#ff6b81'
    );

    // Top-right: 速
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

    // Bottom-left: 暴
    drawStatCell(
      boxX + cellPad,
      row2Y,
      cellW,
      `暴 ${critPct}%`,
      '#ffeaa7',
      critDiff !== 0 ? (critDiff > 0 ? `▲+${critDiff}%` : `▼${critDiff}%`) : '',
      critDiff > 0 ? '#2ed573' : '#ff6b81'
    );

    // Bottom-right: 耗蓝 (lower MP = green!)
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

    bodyY += boxH + 6;

    if (item.weapon.mods.length > 0) {
      ctx.font = `700 10px ${FONT_SANS}`;
      ctx.fillStyle = '#a8f9ff';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      const modTxt = item.weapon.mods
        .map((m) => `${STAR_CORE_MODS[m].icon}${STAR_CORE_MODS[m].name}`)
        .join(' ');
      ctx.fillText(`附带芯片: ${modTxt}`, x + 10, bodyY, w - 20);
      bodyY += 14;
    }
  }

  // Description
  ctx.font = `700 10.5px ${FONT_SANS}`;
  ctx.fillStyle = '#e5dff5';
  const maxLines = item.shelf === 'weapon' || seasoningHint ? 2 : 3;
  drawWrappedText(ctx, item.desc, x + 10, bodyY, w - 20, 14, 'left', maxLines);

  // Subtext / warning footer inside card
  if (modSlotsFull) {
    ctx.font = `800 10px ${FONT_SANS}`;
    ctx.fillStyle = '#ff6b81';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'bottom';
    ctx.fillText('当前武器芯片已满 (2/2)，请切武', x + 10, y + h - 7, w - 20);
  } else if (seasoningHint) {
    if (seasoningCompletesRecipe) {
      const pillH = 20;
      const pillY = y + h - pillH - 6;
      drawPill(
        ctx,
        x + 8,
        pillY,
        w - 16,
        pillH,
        'rgba(255, 209, 102, 0.22)',
        '#ffd166',
        1.4
      );
      ctx.font = `900 10.5px ${FONT_SANS}`;
      ctx.fillStyle = '#ffd166';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`★ ${seasoningHint}`, x + w / 2, pillY + pillH / 2 + 0.5, w - 26);
    } else {
      ctx.font = `700 10px ${FONT_SANS}`;
      ctx.fillStyle = buyable ? '#ffeaa7' : 'rgba(255, 234, 167, 0.62)';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'bottom';
      ctx.fillText(seasoningHint, x + 10, y + h - 7, w - 20);
    }
  } else if (item.subText) {
    ctx.font = `700 10px ${FONT_SANS}`;
    ctx.fillStyle = buyable ? '#ffeaa7' : 'rgba(255, 255, 255, 0.5)';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'bottom';
    ctx.fillText(item.subText, x + 10, y + h - 7, w - 20);
  }
}

function renderShopScreen(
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

  const margin = 18;
  const contentW = width - margin * 2;
  const activeWeapon = run.weapons[run.activeWeaponIdx] ?? run.weapons[0];

  // =========================================================================
  // Top Bar: Diamonds, Vitals, Tip, Current Weapons [1]/[2] & Swap Button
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

  // Left: Shop Title + Fixed-Rarity Tip + Diamonds + Vitals
  ctx.font = `900 18px ${FONT_SANS}`;
  ctx.fillStyle = '#55efc4';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('◈ 星际驿站商店', margin + 14, 18);

  ctx.font = `700 10.5px ${FONT_SANS}`;
  ctx.fillStyle = 'rgba(255, 234, 167, 0.86)';
  ctx.fillText('武器品质固定 · 镶嵌星核芯片即可强化词条', margin + 14, 40, leftMaxW);

  let sx = margin + 14;
  const svY = 67;
  ctx.font = `900 13px ${FONT_DISPLAY}`;
  ctx.textBaseline = 'middle';
  drawDiamondIcon(ctx, sx + 6, svY, 12, palette.diamondColor);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`${run.diamonds}`, sx + 18, svY);
  sx += 66;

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
  sx += 78;

  if (run.carriedSeasonings.length > 0 && sx < slotsStartX - 40) {
    ctx.font = `800 11.5px ${FONT_SANS}`;
    ctx.fillStyle = '#ffeaa7';
    ctx.fillText(
      `调味: ${run.carriedSeasonings.map((s) => SEASONINGS[s].icon).join('')}`,
      sx,
      svY,
      slotsStartX - sx - 10
    );
  }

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
      ctx.fillText(
        `[${i + 1}] ${wd.name}`,
        wx + 8,
        wy + 6,
        slotW - (isAct ? 48 : 16)
      );

      if (isAct) {
        drawPill(ctx, wx + slotW - 42, wy + 5, 36, 15, rar.color);
        ctx.font = `900 9px ${FONT_SANS}`;
        ctx.fillStyle = '#140d21';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('操作中', wx + slotW - 24, wy + 13);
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
      ctx.fillText(`[${i + 1}] 空武器槽`, wx + slotW / 2, wy + wh / 2);
    }
  }

  // [Shift / Q] Swap Active Weapon Button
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
  ctx.font = `900 11.5px ${FONT_SANS}`;
  ctx.fillStyle = run.weapons.length > 1 ? '#ffd166' : 'rgba(255, 255, 255, 0.35)';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('⇄ 切换操作武器', swapBtnX + swapBtnW / 2, 42);
  ctx.font = `800 10px ${FONT_SANS}`;
  ctx.fillStyle = '#ffffff';
  ctx.fillText('[Shift / Q]', swapBtnX + swapBtnW / 2, 60);

  // =========================================================================
  // Middle 4 Shelves (2-Row Structured Grid)
  // =========================================================================
  const shelvesTopY = 100;
  const footerY = height - 102;
  const shelvesAvailH = footerY - shelvesTopY - 12;
  const rowGap = 14;
  const row1H = Math.floor(shelvesAvailH * 0.56);
  const row2H = shelvesAvailH - row1H - rowGap;
  const row2Y = shelvesTopY + row1H + rowGap;

  // Group items with their original indices in ui.shopItems
  const weaponsShelf: { item: ShopItem; idx: number }[] = [];
  const modsShelf: { item: ShopItem; idx: number }[] = [];
  const seasoningShelf: { item: ShopItem; idx: number }[] = [];
  const supplyShelf: { item: ShopItem; idx: number }[] = [];

  for (let i = 0; i < ui.shopItems.length; i++) {
    const it = ui.shopItems[i];
    if (it.shelf === 'weapon') weaponsShelf.push({ item: it, idx: i });
    else if (it.shelf === 'mod') modsShelf.push({ item: it, idx: i });
    else if (it.shelf === 'seasoning') seasoningShelf.push({ item: it, idx: i });
    else supplyShelf.push({ item: it, idx: i });
  }

  const drawShelfContainer = (
    title: string,
    accent: string,
    sx0: number,
    sy0: number,
    sw0: number,
    sh0: number,
    entries: { item: ShopItem; idx: number }[]
  ) => {
    drawPanel(
      ctx,
      sx0,
      sy0,
      sw0,
      sh0,
      14,
      'rgba(14, 8, 26, 0.68)',
      'rgba(255, 255, 255, 0.16)',
      1.3,
      false
    );
    ctx.font = `900 12px ${FONT_SANS}`;
    ctx.fillStyle = accent;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(title, sx0 + 12, sy0 + 9);

    if (entries.length === 0) return;
    const innerGap = 10;
    const cardW = (sw0 - 24 - innerGap * (entries.length - 1)) / entries.length;
    const cardH = sh0 - 38;
    for (let i = 0; i < entries.length; i++) {
      const e = entries[i];
      drawShopItemCard(
        ctx,
        e.item,
        e.idx,
        run,
        ui,
        sx0 + 12 + i * (cardW + innerGap),
        sy0 + 28,
        cardW,
        cardH
      );
    }
  };

  // Row 1: Weapons (54% width) + Star Core Mods (46% width)
  const colGap = 14;
  const r1LeftW = Math.floor((contentW - colGap) * 0.54);
  const r1RightW = contentW - colGap - r1LeftW;
  drawShelfContainer(
    '⚔ 武器货架（24 武器池 · 对比当前手持）',
    '#ffd166',
    margin,
    shelvesTopY,
    r1LeftW,
    row1H,
    weaponsShelf
  );
  drawShelfContainer(
    '❖ 星核改装台（直接镶嵌到当前操作武器 · 上限 2 槽）',
    '#74f2ff',
    margin + r1LeftW + colGap,
    shelvesTopY,
    r1RightW,
    row1H,
    modsShelf
  );

  // Row 2: Seasonings (40% width) + Survival Supplies (60% width)
  const r2LeftW = Math.floor((contentW - colGap) * 0.4);
  const r2RightW = contentW - colGap - r2LeftW;
  drawShelfContainer(
    '🌶 星际调味架（带入下关凑食谱）',
    '#ff9f43',
    margin,
    row2Y,
    r2LeftW,
    row2H,
    seasoningShelf
  );
  drawShelfContainer(
    '♥ 生存补给与稀有遗物',
    '#ff6b81',
    margin + r2LeftW + colGap,
    row2Y,
    r2RightW,
    row2H,
    supplyShelf
  );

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
      label: canSell ? `卖出当前武器 (+${sellPrice} ◆)` : '卖出当前武器',
      sub: canSell ? '含已嵌星核芯片折算价' : '需持有 2 把武器才可回收',
      enabled: canSell,
      accent: '#ff9f43',
    },
    {
      id: 'shop_action:reroll',
      idx: actionBaseIdx + 1,
      label: `刷新货架 (${rerollCost} ◆)`,
      sub: '重新抽取全部未售出商品',
      enabled: canReroll,
      accent: '#5cf2ff',
    },
    {
      id: 'shop_action:leave',
      idx: actionBaseIdx + 2,
      label: '离开商店 [Esc]',
      sub: '返回星图继续航程',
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

  drawFooterHint(
    ctx,
    width,
    height,
    '方向键 / 鼠标选择 · Space / 点击购买或操作 · Shift / Q 切换操作武器 · Esc 离开商店'
  );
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
  drawPill(ctx, cx - 148, 36, 296, 30, 'rgba(255, 209, 102, 0.2)', '#ffd166', 1.8);
  ctx.font = `900 13px ${FONT_DISPLAY}`;
  ctx.fillStyle = '#ffd166';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('★ 主线通关达成 · 锻炉暴君已吞噬 ★', cx, 51.5);

  ctx.font = `900 32px ${FONT_SANS}`;
  ctx.fillStyle = '#ffffff';
  ctx.fillText('前方出现虚空深渊裂缝！', cx, 102);

  ctx.font = `700 13.5px ${FONT_SANS}`;
  ctx.fillStyle = 'rgba(245, 239, 250, 0.85)';
  ctx.fillText(
    '你已征服三大主线星域！现在可选择荣耀凯旋结算，或跃入第 4 额外星域挑战真结局 Boss「噬星古神」',
    cx,
    134
  );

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
    `${char.name}  |  ♥ ${run.hp}/${run.maxHp}  🛡 ${run.shield}/${run.maxShield}  💧 ${Math.floor(run.mp)}/${run.maxMp}  ◆ ${run.diamonds}  |  击杀 ${run.totalKills}`,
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
      badge: '主线荣耀结局',
      title: '凯旋结算 · 主线通关',
      desc: '就此满载战利品凯旋而归，锁定本局主线通关胜利纪录！',
      bullets: [
        '• 立即解锁主线通关结算画面',
        '• 安全保留本局全部战绩与最高纪录',
        '• 适合想稳妥收官的冒险者',
      ],
      accent: '#ffd166',
      bg: 'rgba(38, 26, 18, 0.92)',
    },
    {
      id: 'sector3:abyss',
      idx: 1,
      badge: '真结局高难挑战',
      title: '深入第 4 额外星域：虚空深渊',
      desc: '穿过相位星与强引力奇点星，迎战最终真结局巨兽「噬星古神」！',
      bullets: [
        '• 战前整备：立即回复 +2 HP、护盾与蓝量全满',
        '• 额外获赠 1 次高稀有度星际遗物三选一',
        '• 击败「噬星古神」解锁专属真结局称号！',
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
      c.idx === 0 ? '确认凯旋结算' : '踏入虚空深渊！',
      x + cardW / 2,
      cardY + yOff + cardH - 32
    );
  }

  drawFooterHint(ctx, width, height, '← / → 选择命运走向 · Space / Enter / 鼠标点击确认');
}

// ============================================================================
// Screen 7: PAUSED Overlay
// ============================================================================

function renderPausedOverlay(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  run: RunState | null,
  ui: UiState
): void {
  // Translucent backdrop over frozen world
  ctx.fillStyle = 'rgba(10, 5, 22, 0.72)';
  ctx.fillRect(0, 0, width, height);

  const modalW = 420;
  const modalH = 340;
  const mx = (width - modalW) / 2;
  const my = (height - modalH) / 2;

  drawPanel(
    ctx,
    mx,
    my,
    modalW,
    modalH,
    20,
    'rgba(18, 11, 36, 0.96)',
    '#5cf2ff',
    2.4,
    true
  );

  ctx.font = `900 26px ${FONT_SANS}`;
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('⏸ 游戏已暂停', width / 2, my + 44);

  if (run) {
    const ch = getCharacter(run.characterId);
    const pal = getBiomePalette(run.sectorIndex);
    ctx.font = `700 12px ${FONT_SANS}`;
    ctx.fillStyle = '#9ceeff';
    ctx.fillText(
      `${ch.name} · ${pal.name} · ♥${run.hp}/${run.maxHp} · 🛡${run.shield}/${run.maxShield} · ◆${run.diamonds}`,
      width / 2,
      my + 76
    );
  }

  // Controls quick reminder
  ctx.font = `700 11px ${FONT_SANS}`;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
  ctx.fillText(
    '左键/J 攻击 · 右键/K 技能 · Shift/Q/中键 切武 · E/F 拾取',
    width / 2,
    my + 102
  );

  const buttons = [
    { id: 'pause:resume', label: '继续游戏 [Esc]', color: '#2ed573' },
    { id: 'pause:map', label: '返回星图（重选本星域节点）', color: '#ffd166' },
    { id: 'pause:abandon', label: '放弃本局并返回标题', color: '#ff6b81' },
  ];

  const selIdx = clamp(ui.selectedIndex, 0, buttons.length - 1);
  for (let i = 0; i < buttons.length; i++) {
    const b = buttons[i];
    const bx = mx + 36;
    const by = my + 128 + i * 62;
    const bw = modalW - 72;
    const bh = 46;
    pushRect(ui, { id: b.id, x: bx, y: by, w: bw, h: bh });
    const active = selIdx === i || ui.hoveredId === b.id;

    drawPanel(
      ctx,
      bx,
      by,
      bw,
      bh,
      23,
      active ? b.color : 'rgba(255, 255, 255, 0.08)',
      active ? '#ffffff' : b.color,
      active ? 2.4 : 1.5,
      false
    );
    ctx.font = `900 14px ${FONT_SANS}`;
    ctx.fillStyle = active ? '#140d21' : '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(b.label, width / 2, by + bh / 2 + 0.5);
  }

  drawFooterHint(ctx, width, height, '↑ / ↓ 选择 · Space / Enter / 点击确认 · Esc 继续游戏');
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
  drawPill(ctx, cx - 150, 38, 300, 30, 'rgba(18, 10, 34, 0.88)', accent, 2);
  ctx.font = `900 13px ${FONT_DISPLAY}`;
  ctx.fillStyle = accent;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(
    isTrue
      ? '✦ TRUE ENDING · 虚空深渊征服者 ✦'
      : victory
        ? '★ MAIN VICTORY · 吞噬星系通关 ★'
        : '✖ RUN ENDED · 星轨坠落 ✖',
    cx,
    53.5
  );

  ctx.font = `900 36px ${FONT_SANS}`;
  ctx.fillStyle = '#ffffff';
  ctx.fillText(
    isTrue
      ? '真结局达成！噬星古神已被吞噬！'
      : victory
        ? '凯旋通关！所有巨兽心满意足！'
        : '旅途暂歇，巨兽仍在等待下一餐',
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
      `到达星域：第 ${run.sectorIndex + 1} 星域 (${getBiomePalette(run.sectorIndex).name})`,
      cardX + 138,
      cardY + 66
    );

    const relicTotal = Object.values(run.relicCounts).reduce((a, b) => a + b, 0);
    const statItems = [
      { label: '通关星系数', value: `${run.stagesCleared}`, color: '#5cf2ff' },
      { label: '累计击杀', value: `${run.totalKills}`, color: '#ff6b81' },
      { label: '结余金币', value: `◆ ${run.diamonds}`, color: '#ffd166' },
      { label: '持有遗物', value: `${relicTotal} 件`, color: '#a29bfe' },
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
    ctx.fillText('最终武装配置：', cardX + 24, cardY + 204);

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
  const btns = [
    { id: 'end:new_run', label: '再来一局 [Space / Enter]', color: '#2ed573' },
    { id: 'end:title', label: '返回标题 [Esc]', color: '#5cf2ff' },
  ];
  const btnW = 240;
  const btnH = 50;
  const btnGap = 22;
  const btnY = cardY + cardH + 28;
  const startBtnX = cx - (btnW * 2 + btnGap) / 2;
  const selIdx = clamp(ui.selectedIndex, 0, 1);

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
    ctx.fillText(b.label, bx + btnW / 2, btnY + btnH / 2 + 0.5);
  }

  drawFooterHint(ctx, width, height, 'Space / Enter 开始新一局 · Esc 返回主标题');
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
    case 'MAP':
      if (run) renderMapScreen(ctx, width, height, run, ui, time);
      else renderTitleScreen(ctx, width, height, ui, time);
      break;
    case 'REWARD':
      if (run) renderRewardScreen(ctx, width, height, run, ui, time);
      else renderTitleScreen(ctx, width, height, ui, time);
      break;
    case 'SHOP':
      if (run) renderShopScreen(ctx, width, height, run, ui, time);
      else renderTitleScreen(ctx, width, height, ui, time);
      break;
    case 'SECTOR3_CHOICE':
      if (run) renderSector3ChoiceScreen(ctx, width, height, run, ui, time);
      else renderTitleScreen(ctx, width, height, ui, time);
      break;
    case 'PAUSED':
      renderPausedOverlay(ctx, width, height, run, ui);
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
  ctx.restore();
}
