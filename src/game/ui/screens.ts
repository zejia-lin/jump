import { ENABLE_LAN_COOP } from '../buildFlags';
import { DIFFICULTY_LABEL, getBiomePalette, MAP_COMPLEXITY_LABEL } from '../data/biomes';
import { CHARACTERS, getCharacter, getEffectiveCharacterStats } from '../data/characters';
import { ACHIEVEMENTS, getMutatorDef, MUTATORS } from '../data/meta';
import { getRelicById, RELICS } from '../data/relics';
import {
  ALL_WEAPON_IDS,
  findMatchingFusionRecipe,
  getActiveWeaponSynergy,
  getEffectiveMpCost,
  getForgeReforgeCost,
  getFusionHintsForWeapon,
  getWeaponCritChance,
  getWeaponDamage,
  getWeaponDef,
  getWeaponFireRate,
  RARITY_META,
  STAR_CORE_MODS,
  WEAPON_FUSION_RECIPES,
  WEAPONS,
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
  BossId,
  CharacterDef,
  ClearRecord,
  CodexData,
  EnemyKind,
  GameDifficulty,
  GameScreen,
  LanRoomInfo,
  MapComplexity,
  RelicDef,
  RunState,
  SacrificeChoice,
  SaveSlotData,
  ShopItem,
  WeaponFusionRecipe,
  WeaponId,
  WeaponInstance,
  WeaponRarity,
} from '../types';
import type { ClickRect, UiState } from '../ui';
import {
  CATEGORY_LABEL,
  drawGoldCoinIcon,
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
import { drawWeaponIcon } from './weaponIcons';

function pushRect(ui: UiState, rect: ClickRect): void {
  ui.clickRects.push(rect);
}

/**
 * Draw unified gold coin icon + value text (and optional leading label) cleanly aligned.
 * Reuses `drawGoldCoinIcon` from `./hud` so HUD and all menu/shop screens match 100%.
 */
function drawCoinText(
  ctx: CanvasRenderingContext2D,
  amountText: string,
  x: number,
  cy: number,
  coinR: number,
  textColor: string,
  align: 'left' | 'center' | 'right' = 'left',
  options?: {
    prefix?: string;
    prefixColor?: string;
    suffix?: string;
    suffixColor?: string;
    gap?: number;
    maxWidth?: number;
  }
): number {
  const gap = options?.gap ?? Math.max(3, Math.round(coinR * 0.65));
  const prefix = options?.prefix ?? '';
  const suffix = options?.suffix ?? '';
  const prefixW = prefix ? ctx.measureText(prefix).width : 0;
  const prefixGap = prefix ? gap : 0;
  const amtW = ctx.measureText(amountText).width;
  const suffixW = suffix ? ctx.measureText(suffix).width : 0;
  const suffixGap = suffix ? gap : 0;
  const coinDiam = coinR * 2;
  const rawTotal = prefixW + prefixGap + coinDiam + gap + amtW + suffixGap + suffixW;
  const totalW = options?.maxWidth ? Math.min(rawTotal, options.maxWidth) : rawTotal;

  let startX = x;
  if (align === 'center') startX = x - totalW / 2;
  else if (align === 'right') startX = x - totalW;

  ctx.save();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';

  let curX = startX;
  if (prefix) {
    ctx.fillStyle = options?.prefixColor ?? textColor;
    ctx.fillText(prefix, curX, cy + 0.5);
    curX += prefixW + prefixGap;
  }

  drawGoldCoinIcon(ctx, curX + coinR, cy, coinR);
  curX += coinDiam + gap;

  ctx.fillStyle = textColor;
  const amtMaxW = Math.max(12, startX + totalW - curX - (suffix ? suffixGap + suffixW : 0));
  ctx.fillText(amountText, curX, cy + 0.5, amtMaxW);
  curX += Math.min(amtW, amtMaxW);

  if (suffix && curX + suffixGap < startX + totalW) {
    curX += suffixGap;
    ctx.fillStyle = options?.suffixColor ?? textColor;
    ctx.fillText(suffix, curX, cy + 0.5, Math.max(10, startX + totalW - curX));
  }
  ctx.restore();
  return totalW;
}

function drawWeaponBadgePill(
  ctx: CanvasRenderingContext2D,
  weaponId: WeaponId,
  rarity: WeaponRarity,
  label: string,
  x: number,
  y: number,
  w: number,
  h: number,
  fontSize: number,
  time: number,
  fillOverride?: string
): void {
  const rar = RARITY_META[rarity];
  drawPill(ctx, x, y, w, h, fillOverride ?? `${rar.color}1e`, rar.color, 1.15);
  const iconSz = clamp(h - 4, 11, 22);
  const iconPadL = Math.max(4, Math.round(h * 0.22));
  const iconCx = x + iconPadL + iconSz * 0.5;
  const midY = y + h * 0.5;
  drawWeaponIcon(ctx, weaponId, rarity, iconCx, midY, iconSz, time);

  const textX = iconCx + iconSz * 0.5 + Math.max(4, Math.round(h * 0.2));
  const textMaxW = Math.max(18, x + w - textX - Math.max(5, Math.round(h * 0.24)));
  ctx.font = `800 ${fontSize}px ${FONT_SANS}`;
  ctx.fillStyle = rar.color;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, textX, midY + 0.5, textMaxW);
}

function formatModeTag(
  difficulty?: GameDifficulty,
  mapComplexity?: MapComplexity
): string | null {
  if (!difficulty && !mapComplexity) return null;
  const d = DIFFICULTY_LABEL[difficulty ?? 'normal'];
  const m = MAP_COMPLEXITY_LABEL[mapComplexity ?? 'simple'];
  return `${d}·${m}图`;
}

const DIFFICULTY_COLOR: Record<GameDifficulty, string> = {
  easy: '#38ef7d',
  normal: '#5cf2ff',
  hard: '#ff9f43',
  hell: '#ff4757',
};

const CODEX_BOSSES: Array<{ id: BossId; name: string; sectorTag: string; color: string }> = [
  { id: 'glutton_prime', name: '贪食原初巨兽', sectorTag: '星域 I', color: '#ff9f43' },
  { id: 'frost_whale', name: '冰冠巨鲸', sectorTag: '星域 II', color: '#74d7ff' },
  { id: 'forge_tyrant', name: '锻炉暴君', sectorTag: '星域 III', color: '#ff6348' },
  { id: 'twin_seraphs', name: '双子星灵', sectorTag: '巡游星神', color: '#ffd166' },
  { id: 'prism_weaver', name: '棱镜织网者', sectorTag: '折射星神', color: '#00f5d4' },
  { id: 'void_god', name: '噬星古神', sectorTag: '虚空深渊', color: '#ff3ea5' },
];

const ENEMY_KIND_LABEL: Record<EnemyKind, string> = {
  crystal: '能量晶柱',
  crawler: '星面爬虫',
  spitter: '酸液喷吐虫',
  laser_tower: '激光塔台',
  sniper_bee: '狙击星蜂',
  ice_beetle: '寒霜甲虫',
  frost_cannon: '冰晶重炮',
  bomber: '熔核爆弹虫',
  gravity_jelly: '引力水母',
  spark_bug: '电弧闪虫',
  turret: '轨道炮台',
  repair_bee: '护盾维修蜂',
  phase_worm: '相位蠕虫',
  shadow_blink: '暗影闪袭者',
  elite_slime: '精英·巨型史莱姆',
  elite_frost_tower: '精英·霜晶巨塔',
  elite_shield_captain: '精英·圣盾队长',
  elite_roller_mech: '精英·滚轮机甲',
  elite_missile_carrier: '精英·导弹母舰',
  elite_twin_oracle: '精英·双生神谕',
};

function getEnemyKindLabel(kind: string): string {
  return (ENEMY_KIND_LABEL as Record<string, string>)[kind] ?? kind;
}

function getFusionHintLine(weaponId: WeaponId): {
  text: string;
  partnerId: WeaponId;
  recipe: WeaponFusionRecipe;
} | null {
  const hints = getFusionHintsForWeapon(weaponId);
  if (hints.length === 0) return null;
  const recipe = hints[0];
  const partnerId = recipe.ingredientA === weaponId ? recipe.ingredientB : recipe.ingredientA;
  const partnerName = getWeaponDef(partnerId).name;
  return {
    text: `✦ 融合：+ ${partnerName} → ${recipe.name}`,
    partnerId,
    recipe,
  };
}

function getEmptyCodexData(): CodexData {
  return {
    discoveredWeapons: [],
    discoveredRelics: [],
    enemyKills: {},
    bossKills: {},
    charBestDifficulty: {},
    unlockedAchievements: [],
    unlockedChromaticChars: [],
  };
}

const TITLE_DIFF_OPTIONS: Array<{ value: GameDifficulty; id: string; accent: string }> = [
  { value: 'easy', id: 'title:diff:easy', accent: '#38ef7d' },
  { value: 'normal', id: 'title:diff:normal', accent: '#5cf2ff' },
  { value: 'hard', id: 'title:diff:hard', accent: '#ff9f43' },
  { value: 'hell', id: 'title:diff:hell', accent: '#ff4757' },
];

const TITLE_MAP_OPTIONS: Array<{ value: MapComplexity; id: string; accent: string }> = [
  { value: 'simple', id: 'title:map:simple', accent: '#38ef7d' },
  { value: 'normal', id: 'title:map:normal', accent: '#ffd166' },
  { value: 'huge', id: 'title:map:huge', accent: '#ff9f43' },
];

function getTitleModeSelectorsHeight(rowH: number, rowGap: number, compact: boolean): number {
  const padY = compact ? 4 : 6;
  return rowH * 3 + rowGap * 2 + padY * 2;
}

function drawTitleModeSelectors(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  rowH: number,
  rowGap: number,
  ui: UiState,
  compact: boolean
): void {
  const padX = compact ? 6 : 10;
  const padY = compact ? 4 : 6;
  const totalH = getTitleModeSelectorsHeight(rowH, rowGap, compact);
  drawPanel(
    ctx,
    x,
    y,
    w,
    totalH,
    compact ? 11 : 14,
    'rgba(16, 10, 32, 0.86)',
    ui.mutatorsEnabled ? 'rgba(199, 125, 255, 0.52)' : 'rgba(255, 255, 255, 0.22)',
    1.3,
    false
  );

  const labelW = compact ? 28 : 42;
  const segGap = compact ? 4 : 6;
  const segStartX = x + padX + labelW + (compact ? 4 : 6);
  const segAvailW = w - padX * 2 - labelW - (compact ? 4 : 6);

  const drawRow = <T extends string>(
    rowY: number,
    rowLabel: string,
    selectedValue: T,
    options: Array<{ value: T; id: string; accent: string }>,
    labels: Record<T, string>
  ) => {
    const count = Math.max(1, options.length);
    const rowGapX = compact && count >= 4 ? 3 : segGap;
    const segW = Math.floor((segAvailW - rowGapX * (count - 1)) / count);

    ctx.font = `800 ${compact ? 10 : 12}px ${FONT_SANS}`;
    ctx.fillStyle = 'rgba(225, 232, 255, 0.88)';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(rowLabel, x + padX + labelW / 2, rowY + rowH / 2 + 0.5, labelW);

    for (let i = 0; i < options.length; i++) {
      const opt = options[i];
      const sx = segStartX + i * (segW + rowGapX);
      const sw = i === options.length - 1 ? x + w - padX - sx : segW;
      const isSel = selectedValue === opt.value;
      const isHov = ui.hoveredId === opt.id;

      pushRect(ui, { id: opt.id, x: sx, y: rowY, w: sw, h: rowH });
      drawPill(
        ctx,
        sx,
        rowY,
        sw,
        rowH,
        isSel
          ? opt.accent
          : isHov
            ? `${opt.accent}30`
            : 'rgba(255, 255, 255, 0.06)',
        isSel ? '#ffffff' : isHov ? opt.accent : 'rgba(255, 255, 255, 0.18)',
        isSel ? 1.8 : 1.1
      );

      ctx.font = `900 ${compact ? (count >= 4 ? 9.5 : 10) : 12}px ${FONT_SANS}`;
      ctx.fillStyle = isSel ? '#140c24' : isHov ? '#ffffff' : 'rgba(235, 235, 250, 0.84)';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(labels[opt.value], sx + sw / 2, rowY + rowH / 2 + 0.5, sw - 6);
    }
  };

  drawRow(
    y + padY,
    '难度',
    ui.selectedDifficulty,
    TITLE_DIFF_OPTIONS,
    DIFFICULTY_LABEL
  );
  drawRow(
    y + padY + rowH + rowGap,
    '地图',
    ui.selectedMapComplexity,
    TITLE_MAP_OPTIONS,
    MAP_COMPLEXITY_LABEL
  );

  // Row 3: Toggleable & Rerollable Mutators (突变)
  const mutRowY = y + padY + (rowH + rowGap) * 2;
  const mutEnabled = Boolean(ui.mutatorsEnabled);

  ctx.font = `800 ${compact ? 10 : 12}px ${FONT_SANS}`;
  ctx.fillStyle = mutEnabled ? '#e0aaff' : 'rgba(225, 232, 255, 0.88)';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('突变', x + padX + labelW / 2, mutRowY + rowH / 2 + 0.5, labelW);

  const toggleW = compact ? 48 : 66;
  const toggleId = 'title:mutator:toggle';
  const toggleHov = ui.hoveredId === toggleId;
  pushRect(ui, { id: toggleId, x: segStartX, y: mutRowY, w: toggleW, h: rowH });
  drawPill(
    ctx,
    segStartX,
    mutRowY,
    toggleW,
    rowH,
    mutEnabled
      ? '#c77dff'
      : toggleHov
        ? 'rgba(199, 125, 255, 0.28)'
        : 'rgba(255, 255, 255, 0.06)',
    mutEnabled ? '#ffd166' : toggleHov ? '#c77dff' : 'rgba(255, 255, 255, 0.18)',
    mutEnabled ? 1.8 : 1.1
  );
  ctx.font = `900 ${compact ? 9.5 : 11.5}px ${FONT_SANS}`;
  ctx.fillStyle = mutEnabled ? '#140c24' : toggleHov ? '#ffffff' : 'rgba(220, 224, 244, 0.72)';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(mutEnabled ? '开启' : '关闭', segStartX + toggleW / 2, mutRowY + rowH / 2 + 0.5, toggleW - 6);

  if (mutEnabled) {
    const rerollW = compact ? 48 : 68;
    const rerollX = x + w - padX - rerollW;
    const rerollId = 'title:mutator:reroll';
    const rerollHov = ui.hoveredId === rerollId;
    pushRect(ui, { id: rerollId, x: rerollX, y: mutRowY, w: rerollW, h: rowH });
    drawPill(
      ctx,
      rerollX,
      mutRowY,
      rerollW,
      rowH,
      rerollHov ? '#ffd166' : 'rgba(255, 209, 102, 0.16)',
      rerollHov ? '#ffffff' : '#ffd166',
      rerollHov ? 1.7 : 1.2
    );
    ctx.font = `900 ${compact ? 9.5 : 11.5}px ${FONT_SANS}`;
    ctx.fillStyle = rerollHov ? '#140c24' : '#ffeaa7';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('↻ 刷新', rerollX + rerollW / 2, mutRowY + rowH / 2 + 0.5, rerollW - 4);

    // Middle active mutator names clickable chip (expands detailed descriptions!)
    const infoX = segStartX + toggleW + segGap;
    const infoW = Math.max(40, rerollX - segGap - infoX);
    const activeIds = ui.activeMutators && ui.activeMutators.length > 0
      ? ui.activeMutators
      : MUTATORS.slice(0, 2).map((m) => m.id);
    const expanded = Boolean(ui.mutatorInfoExpanded);
    const infoId = 'title:mutator:info';
    const infoHov = ui.hoveredId === infoId;
    const namesText = `${activeIds.map((id) => getMutatorDef(id).name).join(' · ')} ${expanded ? '▴' : '▾'}`;

    pushRect(ui, { id: infoId, x: infoX, y: mutRowY, w: infoW, h: rowH });
    drawPill(
      ctx,
      infoX,
      mutRowY,
      infoW,
      rowH,
      expanded
        ? 'rgba(199, 125, 255, 0.34)'
        : infoHov
          ? 'rgba(199, 125, 255, 0.26)'
          : 'rgba(199, 125, 255, 0.16)',
      expanded || infoHov ? '#ffd166' : 'rgba(255, 209, 102, 0.52)',
      expanded || infoHov ? 1.6 : 1.1
    );
    ctx.font = `800 ${compact ? 9.5 : 11.5}px ${FONT_SANS}`;
    ctx.fillStyle = expanded || infoHov ? '#ffffff' : '#ffeaa7';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(namesText, infoX + infoW / 2, mutRowY + rowH / 2 + 0.5, infoW - 8);
  } else {
    const hintX = segStartX + toggleW + segGap;
    const hintW = Math.max(40, x + w - padX - hintX);
    const expanded = Boolean(ui.mutatorInfoExpanded);
    const infoId = 'title:mutator:info';
    const infoHov = ui.hoveredId === infoId;
    pushRect(ui, { id: infoId, x: hintX, y: mutRowY, w: hintW, h: rowH });
    drawPill(
      ctx,
      hintX,
      mutRowY,
      hintW,
      rowH,
      expanded
        ? 'rgba(199, 125, 255, 0.22)'
        : infoHov
          ? 'rgba(255, 255, 255, 0.08)'
          : 'rgba(255, 255, 255, 0.03)',
      expanded || infoHov ? '#c77dff' : 'rgba(255, 255, 255, 0.14)',
      expanded || infoHov ? 1.3 : 1
    );
    ctx.font = `700 ${compact ? 9 : 11}px ${FONT_SANS}`;
    ctx.fillStyle = expanded || infoHov ? '#f0d9ff' : 'rgba(205, 210, 235, 0.68)';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      compact
        ? `随机双突变规则 ${expanded ? '▴' : '▾'}`
        : `开启后随机 2 项趣味规则 · 点击查看说明 ${expanded ? '▴' : '▾'}`,
      hintX + hintW / 2,
      mutRowY + rowH / 2 + 0.5,
      hintW - 8
    );
  }
}

function drawTitleMutatorPopover(
  ctx: CanvasRenderingContext2D,
  anchorX: number,
  anchorY: number,
  anchorW: number,
  ui: UiState,
  compact: boolean
): void {
  if (!ui.mutatorInfoExpanded) return;

  const mutEnabled = Boolean(ui.mutatorsEnabled);
  const activeIds =
    ui.activeMutators && ui.activeMutators.length > 0
      ? ui.activeMutators
      : MUTATORS.slice(0, 2).map((m) => m.id);
  const list = mutEnabled ? activeIds.map((id) => getMutatorDef(id)) : MUTATORS;

  const padX = compact ? 8 : 14;
  const padY = compact ? 7 : 11;
  const headH = compact ? 18 : 24;
  const itemGap = compact ? 4 : 7;
  const itemH = mutEnabled ? (compact ? 32 : 42) : compact ? 24 : 30;
  const cols = mutEnabled ? 1 : 2;
  const rows = Math.ceil(list.length / cols);
  const footerH = mutEnabled ? (compact ? 13 : 17) : 0;

  const cardW = Math.max(compact ? 220 : 320, anchorW);
  const idealH = padY * 2 + headH + rows * itemH + Math.max(0, rows - 1) * itemGap + footerH + 4;
  const cardH = Math.min(idealH, Math.max(82, anchorY - 14));
  const cardX = anchorX + (anchorW - cardW) / 2;
  const cardY = Math.max(8, anchorY - 6 - cardH);

  ctx.save();
  drawPanel(
    ctx,
    cardX,
    cardY,
    cardW,
    cardH,
    compact ? 11 : 15,
    'rgba(15, 9, 32, 0.96)',
    mutEnabled ? '#ffd166' : '#c77dff',
    1.8,
    true
  );

  // Header + Close button (positioned cleanly inside the popover, over diorama space)
  const titleText = mutEnabled ? '✦ 当前生效突变说明' : '✦ 突变规则一览（开启后随机2项）';
  ctx.font = `900 ${compact ? 10 : 12.5}px ${FONT_SANS}`;
  ctx.fillStyle = mutEnabled ? '#ffd166' : '#e0aaff';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(titleText, cardX + padX, cardY + padY + headH / 2, cardW - padX * 2 - 48);

  const closeW = compact ? 40 : 48;
  const closeH = compact ? 16 : 20;
  const closeX = cardX + cardW - padX - closeW;
  const closeY = cardY + padY + (headH - closeH) / 2;
  const closeId = 'title:mutator:info_close';
  const closeHov = ui.hoveredId === closeId;
  pushRect(ui, { id: closeId, x: closeX, y: closeY, w: closeW, h: closeH });
  drawPill(
    ctx,
    closeX,
    closeY,
    closeW,
    closeH,
    closeHov ? 'rgba(255, 255, 255, 0.2)' : 'rgba(255, 255, 255, 0.08)',
    closeHov ? '#ffffff' : 'rgba(255, 255, 255, 0.28)',
    1.1
  );
  ctx.font = `800 ${compact ? 8.5 : 10}px ${FONT_SANS}`;
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('收起 ✕', closeX + closeW / 2, closeY + closeH / 2 + 0.5, closeW - 4);

  // Content area (clipped inside card)
  const contentY = cardY + padY + headH + 4;
  const contentW = cardW - padX * 2;
  const contentH = Math.max(24, cardY + cardH - padY - footerH - contentY);
  const effRowH = Math.max(18, Math.floor((contentH - Math.max(0, rows - 1) * itemGap) / rows));
  const colGap = compact ? 5 : 8;
  const colW = Math.floor((contentW - (cols - 1) * colGap) / cols);

  roundRectPath(ctx, cardX + 2, contentY, cardW - 4, contentH + footerH + 2, 6);
  ctx.clip();

  for (let i = 0; i < list.length; i++) {
    const m = list[i];
    const col = i % cols;
    const row = Math.floor(i / cols);
    const ix = cardX + padX + col * (colW + colGap);
    const iy = contentY + row * (effRowH + itemGap);

    roundRectPath(ctx, ix, iy, colW, effRowH, compact ? 6 : 8);
    ctx.fillStyle = `${m.color}18`;
    ctx.fill();
    ctx.strokeStyle = `${m.color}70`;
    ctx.lineWidth = 1.1;
    ctx.stroke();

    if (mutEnabled) {
      ctx.font = `900 ${compact ? 10 : 12.5}px ${FONT_SANS}`;
      ctx.fillStyle = m.color;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(`${m.icon} ${m.name}`, ix + (compact ? 6 : 10), iy + (compact ? 3 : 5), colW - 14);

      ctx.font = `700 ${compact ? 9 : 11.2}px ${FONT_SANS}`;
      ctx.fillStyle = '#eef4ff';
      ctx.fillText(
        m.desc,
        ix + (compact ? 6 : 10),
        iy + (compact ? 17 : 23),
        colW - (compact ? 12 : 20)
      );
    } else {
      ctx.font = `900 ${compact ? 8.5 : 10.5}px ${FONT_SANS}`;
      ctx.fillStyle = m.color;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(`${m.icon}${m.name}`, ix + 5, iy + 2, colW - 10);

      ctx.font = `700 ${compact ? 7.8 : 9.5}px ${FONT_SANS}`;
      ctx.fillStyle = '#dfe8ff';
      ctx.fillText(m.desc, ix + 5, iy + (compact ? 12 : 15), colW - 10);
    }
  }

  if (mutEnabled && footerH > 0) {
    ctx.font = `700 ${compact ? 8.5 : 10.5}px ${FONT_SANS}`;
    ctx.fillStyle = 'rgba(255, 234, 167, 0.78)';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      '点击「↻ 刷新」可免费更换随机词条 · 局内暂停可随时查看',
      cardX + cardW / 2,
      cardY + cardH - padY - footerH / 2 + 1,
      contentW
    );
  }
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
  if (charDef.id === 'zephyr') {
    // Sweeping cosmic wind-stream arcs behind the Starwind Ranger
    ctx.save();
    ctx.rotate(Math.sin(time * 2.2) * 0.14);
    ctx.strokeStyle = 'rgba(72, 245, 255, 0.55)';
    ctx.lineWidth = 2.1 * scale;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, -2 * scale, 23 * scale, -Math.PI * 0.82, -Math.PI * 0.18);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 209, 102, 0.45)';
    ctx.lineWidth = 1.6 * scale;
    ctx.beginPath();
    ctx.arc(0, 2 * scale, 21 * scale, Math.PI * 0.18, Math.PI * 0.78);
    ctx.stroke();
    ctx.restore();
  } else if (charDef.id === 'chrono') {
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

  if (charDef.id === 'zephyr') {
    // Extra upper wind-scarf ribbon for Zephyr (流风 · 星风游侠)
    ctx.save();
    ctx.fillStyle = 'rgba(168, 251, 255, 0.72)';
    ctx.beginPath();
    ctx.moveTo(-7 * scale, 3 * scale);
    ctx.quadraticCurveTo(-20 * scale, -4 * scale - wave * 0.7, -30 * scale, 3 * scale + wave * 0.5);
    ctx.lineTo(-27 * scale, 7.5 * scale + wave * 0.45);
    ctx.quadraticCurveTo(-18 * scale, 2.5 * scale - wave * 0.4, -6 * scale, 7.5 * scale);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Hooded cosmic ranger silhouette
    ctx.fillStyle = '#140d21';
    ctx.strokeStyle = charDef.accentColor;
    ctx.lineWidth = 2.1 * scale;
    ctx.beginPath();
    ctx.moveTo(0, -21.5 * scale);
    ctx.quadraticCurveTo(15.5 * scale, -13 * scale, 14.5 * scale, -3.5 * scale);
    ctx.lineTo(13.5 * scale, 14 * scale);
    ctx.lineTo(-13.5 * scale, 14 * scale);
    ctx.lineTo(-14.5 * scale, -3.5 * scale);
    ctx.quadraticCurveTo(-15.5 * scale, -13 * scale, 0, -21.5 * scale);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Inner hood shadow rim
    ctx.strokeStyle = 'rgba(72, 245, 255, 0.45)';
    ctx.lineWidth = 1.3 * scale;
    ctx.beginPath();
    ctx.moveTo(-10.5 * scale, -5 * scale);
    ctx.quadraticCurveTo(0, -16 * scale, 10.5 * scale, -5 * scale);
    ctx.stroke();

    // Glowing cyan ranger visor
    ctx.fillStyle = 'rgba(72, 245, 255, 0.28)';
    ctx.strokeStyle = '#48f5ff';
    ctx.lineWidth = 1.5 * scale;
    roundRectPath(ctx, -10.5 * scale, -7.8 * scale, 21 * scale, 8.2 * scale, 4 * scale);
    ctx.fill();
    ctx.stroke();

    // Gold crest emblem on hood brow
    ctx.fillStyle = '#ffd166';
    ctx.strokeStyle = '#fff8d6';
    ctx.lineWidth = 1 * scale;
    ctx.beginPath();
    ctx.moveTo(0, -18.5 * scale);
    ctx.lineTo(3.6 * scale, -14 * scale);
    ctx.lineTo(0, -10.5 * scale);
    ctx.lineTo(-3.6 * scale, -14 * scale);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Wrapped wind-scarf collar + gold clasp
    ctx.fillStyle = charDef.accentColor;
    roundRectPath(ctx, -12 * scale, 4.5 * scale, 24 * scale, 4.6 * scale, 2.3 * scale);
    ctx.fill();
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.arc(0, 6.8 * scale, 2.1 * scale, 0, Math.PI * 2);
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

  if (charDef.id === 'zephyr') {
    // Sleek luminous ranger visor eyes
    ctx.fillStyle = '#fff8d6';
    ctx.beginPath();
    ctx.moveTo(-eyeGap - 3.6 * scale, eyeY - 1.4 * scale);
    ctx.lineTo(-eyeGap + 3.4 * scale, eyeY - 0.2 * scale);
    ctx.lineTo(-eyeGap + 1.8 * scale, eyeY + 2.2 * scale);
    ctx.lineTo(-eyeGap - 3.0 * scale, eyeY + 1.2 * scale);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(eyeGap + 3.6 * scale, eyeY - 1.4 * scale);
    ctx.lineTo(eyeGap - 3.4 * scale, eyeY - 0.2 * scale);
    ctx.lineTo(eyeGap - 1.8 * scale, eyeY + 2.2 * scale);
    ctx.lineTo(eyeGap + 3.0 * scale, eyeY + 1.2 * scale);
    ctx.closePath();
    ctx.fill();
  } else if (charDef.id === 'blade') {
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
    else drawGoldCoinIcon(ctx, ox, oy, 6);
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
  const isFirstTimeUser =
    !ui.tutorialCompleted &&
    saveCount === 0 &&
    historyCount === 0 &&
    ui.bestSector <= 0 &&
    ui.bestStages <= 0;
  const pulse = 0.5 + 0.5 * Math.sin(time * 4.5);

  const drawFirstTimeTutorialCta = (
    bx: number,
    by: number,
    bw: number,
    bh: number,
    titleSize: number,
    subSize: number
  ) => {
    const hov = ui.hoveredId === 'title:tutorial';
    pushRect(ui, { id: 'title:tutorial', x: bx, y: by, w: bw, h: bh });

    ctx.save();
    if (!hov) {
      ctx.shadowColor = `rgba(255, 209, 102, ${0.32 + pulse * 0.34})`;
      ctx.shadowBlur = 18;
    }
    drawPanel(
      ctx,
      bx,
      by,
      bw,
      bh,
      bh / 2,
      hov ? '#ffd166' : '#140c24',
      hov ? '#ffffff' : '#ffd166',
      hov ? 3 : 2.3 + pulse * 0.7,
      true
    );
    ctx.restore();

    const label = '开始新手引导';
    ctx.font = `900 ${titleSize}px ${FONT_SANS}`;
    const labelW = ctx.measureText(label).width;
    const starR = Math.max(5.5, titleSize * 0.38);
    const starGap = 7;
    const rowW = Math.min(bw - 24, starR * 2 + starGap + labelW);
    const rowX = bx + (bw - rowW) / 2;
    const mainY = by + bh * 0.38;

    drawStarIcon(
      ctx,
      rowX + starR,
      mainY,
      starR,
      starR * 0.48,
      5,
      hov ? '#140c24' : '#ffd166'
    );
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = hov ? '#140c24' : '#ffffff';
    ctx.fillText(label, rowX + starR * 2 + starGap, mainY + 0.5, rowW - starR * 2 - starGap);

    ctx.font = `700 ${subSize}px ${FONT_SANS}`;
    ctx.textAlign = 'center';
    ctx.fillStyle = hov ? 'rgba(20, 12, 36, 0.85)' : '#ffeaa7';
    ctx.fillText('首次启航 · 掌握引力跳跃与星际战斗', bx + bw / 2, by + bh * 0.74, bw - 24);
  };

  // Helper for secondary pill button
  const drawSecBtn = (
    bx: number,
    by: number,
    bw: number,
    bh: number,
    btn: {
      id: string;
      label: string;
      accent: string;
      badge?: string;
      highlightNew?: boolean;
      isCoop?: boolean;
    },
    fontSize: number
  ) => {
    const hov = ui.hoveredId === btn.id;
    pushRect(ui, { id: btn.id, x: bx, y: by, w: bw, h: bh });

    ctx.save();
    if (btn.highlightNew && !hov) {
      ctx.shadowColor = `rgba(255, 209, 102, ${0.28 + pulse * 0.28})`;
      ctx.shadowBlur = 12;
    } else if (btn.isCoop && !hov) {
      ctx.shadowColor = `rgba(72, 245, 255, ${0.24 + pulse * 0.2})`;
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
        : btn.isCoop
          ? 'rgba(20, 14, 42, 0.92)'
          : btn.highlightNew
            ? 'rgba(42, 27, 20, 0.9)'
            : 'rgba(20, 12, 36, 0.86)',
      hov
        ? '#ffffff'
        : btn.isCoop
          ? '#48f5ff'
          : btn.highlightNew
            ? '#ffd166'
            : 'rgba(255, 255, 255, 0.28)',
      hov ? 2.4 : btn.isCoop ? 1.85 + pulse * 0.35 : btn.highlightNew ? 1.8 + pulse * 0.5 : 1.5,
      false
    );
    if (btn.isCoop && !hov) {
      ctx.save();
      roundRectPath(ctx, bx + 1.5, by + 1.5, bw - 3, bh - 3, Math.max(4, bh / 2 - 1.5));
      const coopGrad = ctx.createLinearGradient(bx, by, bx + bw, by + bh);
      coopGrad.addColorStop(0, 'rgba(72, 245, 255, 0.18)');
      coopGrad.addColorStop(1, 'rgba(162, 110, 255, 0.22)');
      ctx.fillStyle = coopGrad;
      ctx.fill();
      ctx.restore();
    }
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
      ctx.fillStyle = hov ? '#140c24' : btn.isCoop ? '#e8fdff' : '#ffffff';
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
        hov ? 'rgba(20, 12, 36, 0.24)' : btn.isCoop ? 'rgba(72, 245, 255, 0.22)' : `${btn.accent}28`,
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

  const codexWeapCount = ui.codexData?.discoveredWeapons?.length ?? 0;
  const lanBtn = {
    id: 'title:lan',
    label: '双人联机',
    accent: '#48f5ff',
    badge: '2P',
    isCoop: true,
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
    {
      id: 'title:codex',
      label: '星海图鉴',
      accent: '#c77dff',
      badge: codexWeapCount > 0 ? `${codexWeapCount}/${ALL_WEAPON_IDS.length}` : undefined,
    },
  ];

  // =========================================================================
  // MOBILE LANDSCAPE: Sleek 2-Column Layout (Diorama + Title Left | Actions Right)
  // =========================================================================
  if (mobile && !portrait) {
    const padX = tiny ? 10 : 18;
    const topY = muteRect.y + muteRect.h + 6;
    const botPad = tiny ? 8 : 12;
    const colGap = tiny ? 12 : 20;
    const availW = width - padX * 2;
    const leftW = Math.floor((availW - colGap) * 0.51);
    const rightW = availW - colGap - leftW;
    const leftCx = padX + leftW * 0.5;
    const rightX = padX + leftW + colGap;

    // Left Column: Bold Title + 1-Line Tagline + Animated Planet Diorama + Mode Selectors
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const titleSize = clamp(leftW * 0.084, 16, 26);
    const titleY = tiny ? 17 : 24;
    ctx.font = `900 ${titleSize}px ${FONT_DISPLAY}`;
    ctx.fillStyle = 'rgba(20, 12, 36, 0.72)';
    ctx.fillText('THEY NEED TO BE FED', leftCx + 2.5, titleY + 2.5, leftW - 4);
    ctx.fillStyle = '#ffffff';
    ctx.fillText('THEY NEED TO BE FED', leftCx, titleY, leftW - 4);

    const tagline = '跃入引力海，喂饱星际巨兽';
    ctx.font = `800 ${tiny ? 9.5 : 11.5}px ${FONT_SANS}`;
    const tagH = tiny ? 18 : 21;
    const tagY = titleY + (tiny ? 14 : 19);
    const tagW = Math.min(leftW - 8, Math.max(152, ctx.measureText(tagline).width + 20));
    drawPill(ctx, leftCx - tagW / 2, tagY, tagW, tagH, 'rgba(20, 12, 36, 0.88)', '#5cf2ff', 1.5);
    ctx.fillStyle = '#5cf2ff';
    ctx.fillText(tagline, leftCx, tagY + tagH / 2 + 0.5, tagW - 10);
    ctx.restore();

    if (isFirstTimeUser) {
      const dioTop = tagY + tagH + 8;
      const dioBot = height - botPad - 8;
      const dioAvailH = Math.max(64, dioBot - dioTop);
      const dioR = clamp(Math.min(dioAvailH / 3.25, leftW / 3.7), 24, 58);
      drawMiniTitleDiorama(ctx, leftCx, dioTop + dioAvailH * 0.5, dioR, palette, time);

      const rightAvailH = height - topY - botPad;
      const ctaH = tiny ? 58 : 66;
      const hintH = tiny ? 18 : 20;
      const stackH = ctaH + 10 + hintH;
      const ctaY = topY + Math.max(0, Math.floor((rightAvailH - stackH) * 0.5));
      drawFirstTimeTutorialCta(rightX, ctaY, rightW, ctaH, tiny ? 16 : 18.5, tiny ? 9.5 : 11);

      ctx.font = `700 ${tiny ? 9.5 : 11}px ${FONT_SANS}`;
      ctx.fillStyle = 'rgba(210, 232, 255, 0.78)';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(
        '完成引导后解锁正式冒险与全部模式',
        rightX + rightW / 2,
        ctaY + ctaH + 10 + hintH / 2,
        rightW - 8
      );
      return;
    }

    const selRowH = tiny ? 22 : 25;
    const selRowGap = tiny ? 3 : 4;
    const selTotalH = getTitleModeSelectorsHeight(selRowH, selRowGap, true);
    const selY = height - botPad - selTotalH;
    drawTitleModeSelectors(ctx, padX, selY, leftW, selRowH, selRowGap, ui, true);

    const bestH = ui.bestSector > 0 ? (tiny ? 16 : 19) : 0;
    const bestY = selY - 4 - bestH;
    const dioTop = tagY + tagH + 4;
    const dioBot = bestH > 0 ? bestY - 4 : selY - 4;
    const dioAvailH = Math.max(46, dioBot - dioTop);
    const dioR = clamp(Math.min(dioAvailH / 3.45, leftW / 4.0), 17, 46);
    drawMiniTitleDiorama(ctx, leftCx, dioTop + dioAvailH * 0.5, dioR, palette, time);

    if (ui.bestSector > 0) {
      const recText = `最佳：星域 ${ui.bestSector} · ${ui.bestStages} 关`;
      ctx.font = `800 ${tiny ? 9 : 10.5}px ${FONT_SANS}`;
      const rw = Math.min(leftW - 8, ctx.measureText(recText).width + 18);
      drawPill(ctx, leftCx - rw / 2, bestY, rw, bestH, 'rgba(20, 12, 36, 0.86)', '#ffd166', 1.3);
      ctx.fillStyle = '#ffeaa7';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(recText, leftCx, bestY + bestH / 2 + 0.5, rw - 10);
    }

    drawTitleMutatorPopover(ctx, padX, selY, leftW, ui, true);

    // Right Column: Clean vertical stack of action buttons centered below mute pill
    const rightAvailH = height - topY - botPad;
    const gapY = tiny ? 7 : 9;
    const priH = recentSave ? (tiny ? 46 : 52) : tiny ? 48 : 54;
    const subPriH = tiny ? 36 : 40;
    const secH = tiny ? 34 : 38;
    const hasSubPriRow = recentSave !== null || ENABLE_LAN_COOP;
    const totalRightH =
      priH +
      (hasSubPriRow ? gapY + subPriH : 0) +
      gapY +
      secH +
      gapY +
      secH;
    let curY = topY + Math.max(0, Math.floor((rightAvailH - totalRightH) * 0.5));
    const pairGap = 8;
    const halfW = Math.floor((rightW - pairGap) / 2);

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

      const newW = ENABLE_LAN_COOP ? halfW : rightW;
      const newHov = ui.hoveredId === 'title:start';
      pushRect(ui, { id: 'title:start', x: rightX, y: curY, w: newW, h: subPriH });
      drawPanel(
        ctx,
        rightX,
        curY,
        newW,
        subPriH,
        subPriH / 2,
        newHov ? '#ffd166' : 'rgba(20, 12, 36, 0.9)',
        newHov ? '#ffffff' : '#ffd166',
        newHov ? 2.6 : 1.9,
        true
      );
      ctx.font = `900 ${tiny ? 13 : 14.5}px ${FONT_SANS}`;
      ctx.fillStyle = newHov ? '#140c24' : '#ffeaa7';
      ctx.fillText('新的冒险', rightX + newW / 2, curY + subPriH / 2 + 0.5, newW - 14);

      if (ENABLE_LAN_COOP) {
        drawSecBtn(
          rightX + halfW + pairGap,
          curY,
          rightW - halfW - pairGap,
          subPriH,
          lanBtn,
          tiny ? 11.5 : 13
        );
      }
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
      ctx.font = `900 ${tiny ? 16 : 18}px ${FONT_SANS}`;
      ctx.fillStyle = startHov ? '#140c24' : '#ffffff';
      ctx.fillText('开始冒险', rightX + rightW / 2, curY + priH / 2 + 0.5, rightW - 20);
      curY += priH + gapY;

      if (ENABLE_LAN_COOP) {
        drawSecBtn(rightX, curY, rightW, subPriH, lanBtn, tiny ? 12.5 : 14);
        curY += subPriH + gapY;
      }
    }

    // Two-column compact rows: (存档槽 + 新手引导) & (通关记录 + 星海图鉴)
    drawSecBtn(rightX, curY, halfW, secH, secondaryBtns[0], tiny ? 11 : 12.5);
    drawSecBtn(rightX + halfW + pairGap, curY, rightW - halfW - pairGap, secH, secondaryBtns[1], tiny ? 11 : 12.5);
    curY += secH + gapY;

    drawSecBtn(rightX, curY, halfW, secH, secondaryBtns[2], tiny ? 11 : 12.5);
    drawSecBtn(rightX + halfW + pairGap, curY, rightW - halfW - pairGap, secH, secondaryBtns[3], tiny ? 11 : 12.5);
    return;
  }

  // =========================================================================
  // MOBILE PORTRAIT: Clean Vertical Stack
  // =========================================================================
  if (portrait) {
    const padX = 18;
    const innerW = width - padX * 2;
    const titleSize = clamp(width * 0.072, 22, 32);
    const titleY = muteRect.y + muteRect.h + 20;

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
    const tagH = 25;
    const tagY = titleY + 22;
    const tagW = Math.min(innerW, Math.max(200, ctx.measureText(tagline).width + 32));
    drawPill(ctx, cx - tagW / 2, tagY, tagW, tagH, 'rgba(20, 12, 36, 0.88)', '#5cf2ff', 1.6);
    ctx.fillStyle = '#5cf2ff';
    ctx.fillText(tagline, cx, tagY + tagH / 2 + 0.5, tagW - 14);
    ctx.restore();

    if (isFirstTimeUser) {
      const ctaH = 66;
      const hintH = 22;
      const ctaY = height - 26 - hintH - 10 - ctaH;
      const dioTop = tagY + tagH + 16;
      const dioBot = ctaY - 18;
      const dioAvailH = Math.max(100, dioBot - dioTop);
      const dioR = clamp(Math.min(dioAvailH / 3.3, innerW / 3.6), 40, 82);
      drawMiniTitleDiorama(ctx, cx, dioTop + dioAvailH * 0.5, dioR, palette, time);

      drawFirstTimeTutorialCta(padX, ctaY, innerW, ctaH, 19, 11.5);

      ctx.font = `700 11.5px ${FONT_SANS}`;
      ctx.fillStyle = 'rgba(210, 232, 255, 0.8)';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(
        '完成引导后解锁正式冒险与全部模式',
        cx,
        ctaY + ctaH + 10 + hintH / 2,
        innerW - 8
      );
      return;
    }

    const gapY = 9;
    const priH = recentSave ? 49 : 50;
    const subPriH = 40;
    const secH = 38;
    const hasSubPriRow = recentSave !== null || ENABLE_LAN_COOP;
    const buttonsTotalH =
      priH + (hasSubPriRow ? gapY + subPriH : 0) + gapY + secH + gapY + secH;
    const buttonsTop = height - 16 - buttonsTotalH;

    const selRowH = 27;
    const selRowGap = 5;
    const selTotalH = getTitleModeSelectorsHeight(selRowH, selRowGap, false);
    const selY = buttonsTop - 10 - selTotalH;
    drawTitleModeSelectors(ctx, padX, selY, innerW, selRowH, selRowGap, ui, false);

    const bestH = ui.bestSector > 0 ? 22 : 0;
    const bestY = selY - (bestH > 0 ? bestH + 8 : 0);
    const dioTop = tagY + tagH + 8;
    const dioBot = bestH > 0 ? bestY - 8 : selY - 10;
    const dioAvailH = Math.max(80, dioBot - dioTop);
    const dioR = clamp(Math.min(dioAvailH / 3.5, innerW / 3.9), 30, 62);
    drawMiniTitleDiorama(ctx, cx, dioTop + dioAvailH * 0.5, dioR, palette, time);

    if (ui.bestSector > 0) {
      const recText = `最佳：星域 ${ui.bestSector} · ${ui.bestStages} 关`;
      ctx.font = `800 11px ${FONT_SANS}`;
      const rw = Math.min(innerW, ctx.measureText(recText).width + 24);
      drawPill(ctx, cx - rw / 2, bestY, rw, bestH, 'rgba(20, 12, 36, 0.86)', '#ffd166', 1.4);
      ctx.fillStyle = '#ffeaa7';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(recText, cx, bestY + bestH / 2 + 0.5, rw - 14);
    }

    drawTitleMutatorPopover(ctx, padX, selY, innerW, ui, false);

    const pairGap = 10;
    const halfW = Math.floor((innerW - pairGap) / 2);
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
      ctx.font = `900 17.5px ${FONT_SANS}`;
      ctx.fillStyle = contHov ? '#140c24' : '#ffffff';
      ctx.fillText('继续星旅', cx, curY + priH * 0.37, innerW - 24);
      ctx.font = `700 11px ${FONT_SANS}`;
      ctx.fillStyle = contHov ? 'rgba(20, 12, 36, 0.85)' : '#9ceeff';
      ctx.fillText(contSub, cx, curY + priH * 0.74, innerW - 24);
      curY += priH + gapY;

      const newW = ENABLE_LAN_COOP ? halfW : innerW;
      const newHov = ui.hoveredId === 'title:start';
      pushRect(ui, { id: 'title:start', x: padX, y: curY, w: newW, h: subPriH });
      drawPanel(
        ctx,
        padX,
        curY,
        newW,
        subPriH,
        subPriH / 2,
        newHov ? '#ffd166' : 'rgba(20, 12, 36, 0.9)',
        newHov ? '#ffffff' : '#ffd166',
        newHov ? 2.6 : 2,
        true
      );
      ctx.font = `900 14.5px ${FONT_SANS}`;
      ctx.fillStyle = newHov ? '#140c24' : '#ffeaa7';
      ctx.fillText('新的冒险', padX + newW / 2, curY + subPriH / 2 + 0.5, newW - 14);

      if (ENABLE_LAN_COOP) {
        drawSecBtn(
          padX + halfW + pairGap,
          curY,
          innerW - halfW - pairGap,
          subPriH,
          lanBtn,
          13
        );
      }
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

      if (ENABLE_LAN_COOP) {
        drawSecBtn(padX, curY, innerW, subPriH, lanBtn, 14);
        curY += subPriH + gapY;
      }
    }

    drawSecBtn(padX, curY, halfW, secH, secondaryBtns[0], 12.5);
    drawSecBtn(padX + halfW + pairGap, curY, innerW - halfW - pairGap, secH, secondaryBtns[1], 12.5);
    curY += secH + gapY;
    drawSecBtn(padX, curY, halfW, secH, secondaryBtns[2], 12.5);
    drawSecBtn(padX + halfW + pairGap, curY, innerW - halfW - pairGap, secH, secondaryBtns[3], 12.5);
    return;
  }

  // =========================================================================
  // DESKTOP: Grand Centered Diorama + Primary & Secondary Rows
  // =========================================================================
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const titleSize = clamp(width * 0.044, 36, 52);
  const titleY = 56;
  ctx.font = `900 ${titleSize}px ${FONT_DISPLAY}`;
  ctx.fillStyle = 'rgba(20, 12, 36, 0.72)';
  ctx.fillText('THEY NEED TO BE FED', cx + 3.5, titleY + 3.5);
  ctx.fillStyle = '#ffffff';
  ctx.fillText('THEY NEED TO BE FED', cx, titleY);

  const tagline = '跃入引力海，喂饱星际巨兽';
  ctx.font = `800 13.5px ${FONT_SANS}`;
  const tagH = 26;
  const tagY = 88;
  const badgeW = Math.min(width - 40, Math.max(240, ctx.measureText(tagline).width + 38));
  drawPill(ctx, cx - badgeW / 2, tagY, badgeW, tagH, 'rgba(20, 12, 36, 0.88)', '#5cf2ff', 1.7);
  ctx.fillStyle = '#5cf2ff';
  ctx.fillText(tagline, cx, tagY + tagH / 2 + 0.5);
  ctx.restore();

  const bottomReserve = showKeyHints ? 46 : 22;

  if (isFirstTimeUser) {
    const ctaW = Math.min(width - 48, 356);
    const ctaH = 66;
    const hintH = 22;
    const ctaY = Math.floor(height - bottomReserve - hintH - 14 - ctaH);

    const availTop = tagY + tagH + 14;
    const availBottom = ctaY - 18;
    const availH = Math.max(96, availBottom - availTop);
    const dioramaR = clamp(availH / 3.25, 38, 86);
    const dioramaY = availTop + availH * 0.5;
    drawMiniTitleDiorama(ctx, cx, dioramaY, dioramaR, palette, time);

    drawFirstTimeTutorialCta(Math.floor(cx - ctaW / 2), ctaY, ctaW, ctaH, 20, 12);

    ctx.font = `700 12.5px ${FONT_SANS}`;
    ctx.fillStyle = 'rgba(210, 232, 255, 0.82)';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      '完成新手引导后解锁正式冒险、难度选择与存档功能',
      cx,
      ctaY + ctaH + 14 + hintH / 2,
      width - 40
    );

    if (showKeyHints) {
      drawFooterHint(ctx, width, height, '按 Enter / Space 开始新手引导 · M 静音');
    }
    return;
  }

  const desktopSecBtns = ENABLE_LAN_COOP
    ? [lanBtn, secondaryBtns[1], secondaryBtns[0], secondaryBtns[2], secondaryBtns[3]]
    : [secondaryBtns[1], secondaryBtns[0], secondaryBtns[2], secondaryBtns[3]];
  const secH = 38;
  const secGap = 12;
  const secBtnW = Math.min(156, Math.floor((width - 64 - secGap * (desktopSecBtns.length - 1)) / desktopSecBtns.length));
  const secTotalW = secBtnW * desktopSecBtns.length + secGap * (desktopSecBtns.length - 1);
  const secStartX = Math.floor(cx - secTotalW / 2);
  const secY = Math.floor(height - bottomReserve - secH);

  const rowGap = 10;
  const priH = recentSave ? 54 : 50;
  const priY = secY - rowGap - priH;

  const selW = Math.min(width - 64, 460);
  const selRowH = 26;
  const selRowGap = 5;
  const selTotalH = getTitleModeSelectorsHeight(selRowH, selRowGap, false);
  const selY = priY - 12 - selTotalH;
  drawTitleModeSelectors(ctx, Math.floor(cx - selW / 2), selY, selW, selRowH, selRowGap, ui, false);

  const bestPillH = ui.bestSector > 0 ? 22 : 0;
  const bestPillGap = bestPillH > 0 ? 8 : 0;
  const availTop = tagY + tagH + 8;
  const availBottom = selY - bestPillH - bestPillGap - 8;
  const availH = Math.max(70, availBottom - availTop);
  const dioramaR = clamp(availH / 3.45, 28, 66);
  const dioramaY = availTop + availH * 0.5;

  drawMiniTitleDiorama(ctx, cx, dioramaY, dioramaR, palette, time);

  if (ui.bestSector > 0) {
    const recText = `最佳：星域 ${ui.bestSector} · ${ui.bestStages} 关`;
    ctx.font = `800 12px ${FONT_SANS}`;
    const rw = Math.min(width - 40, ctx.measureText(recText).width + 26);
    const ry = selY - bestPillGap - bestPillH;
    drawPill(ctx, cx - rw / 2, ry, rw, bestPillH, 'rgba(20, 12, 36, 0.86)', '#ffd166', 1.4);
    ctx.fillStyle = '#ffeaa7';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(recText, cx, ry + bestPillH / 2 + 0.5, rw - 14);
  }

  drawTitleMutatorPopover(ctx, Math.floor(cx - selW / 2), selY, selW, ui, false);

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

  for (let i = 0; i < desktopSecBtns.length; i++) {
    drawSecBtn(secStartX + i * (secBtnW + secGap), secY, secBtnW, secH, desktopSecBtns[i], 13);
  }

  if (showKeyHints) {
    drawFooterHint(
      ctx,
      width,
      height,
      'A/D 移动 · Space 跳跃 · J/左键 攻击 · K/右键 角色技能 · Shift/L/Q 切换武器 · M 静音'
    );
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
    const modeTag = formatModeTag(slot.run.difficulty, slot.run.mapComplexity);
    const fullStageLabel = modeTag ? `${stageLabel} · ${modeTag}` : stageLabel;
    const stPillH = mobile ? 15 : 22;
    ctx.font = `800 ${mobile ? 9 : 11}px ${FONT_SANS}`;
    const stPillW = Math.min(infoW, ctx.measureText(fullStageLabel).width + (mobile ? 12 : 18));
    const stPillY = y + (mobile ? 17 : 30);
    drawPill(ctx, infoX, stPillY, stPillW, stPillH, `${pal.accent}24`, pal.accent, 1.1);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.fillText(fullStageLabel, infoX + stPillW / 2, stPillY + stPillH / 2 + 0.5, stPillW - 6);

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
        { text: `♥${slot.run.hp}/${slot.run.maxHp}`, color: '#ff6b81', isCoin: false },
        { text: `◈${slot.run.shield}/${slot.run.maxShield}`, color: '#74f2ff', isCoin: false },
        { text: `✦${Math.floor(slot.run.mp)}`, color: '#70a1ff', isCoin: false },
        { text: `${slot.run.diamonds}`, color: '#ffd166', isCoin: true },
      ];
      const segW = (actionAreaW - 4) / 4;
      ctx.font = `800 ${mobile ? 8.8 : 11}px ${FONT_DISPLAY}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (let v = 0; v < vitals.length; v++) {
        const vCx = x + pad + 2 + segW * (v + 0.5);
        const vCy = y + vitalsH / 2;
        if (vitals[v].isCoin) {
          drawCoinText(ctx, vitals[v].text, vCx, vCy, mobile ? 4.2 : 5.4, vitals[v].color, 'center', { maxWidth: segW - 2 });
        } else {
          ctx.fillStyle = vitals[v].color;
          ctx.fillText(vitals[v].text, vCx, vCy + 0.5, segW - 2);
        }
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
        if (pillW >= 72) {
          drawWeaponBadgePill(
            ctx,
            w.weaponId,
            w.rarity,
            wd.name,
            wx,
            y,
            pillW,
            weapH,
            mobile ? 9 : 11.5,
            time
          );
        } else {
          drawPill(ctx, wx, y, pillW, weapH, `${rar.color}1e`, rar.color, 1.1);
          ctx.font = `800 ${mobile ? 9 : 11.5}px ${FONT_SANS}`;
          ctx.fillStyle = rar.color;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(wd.name, wx + pillW / 2, y + weapH / 2 + 0.5, pillW - 8);
        }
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
        const modeTag = formatModeTag(rec.difficulty, rec.mapComplexity);
        const endFull = modeTag ? `${endLabel}·${modeTag}` : endLabel;
        ctx.font = `900 9px ${FONT_SANS}`;
        const endW = ctx.measureText(endFull).width + 10;
        drawPill(ctx, curX, midY - 7.5, endW, 15, isAbyss ? 'rgba(217, 70, 239, 0.24)' : 'rgba(92, 242, 255, 0.2)', isAbyss ? '#ffd166' : endBorder, 1.1);
        ctx.fillStyle = isAbyss ? '#ffe4ff' : '#d8fbff';
        ctx.textAlign = 'center';
        ctx.fillText(endFull, curX + endW / 2, midY + 0.5);
        curX += endW + 8;

        // Right-aligned stats + unified coin icon + date
        ctx.font = `800 10px ${FONT_SANS}`;
        const rightW = drawCoinText(
          ctx,
          `${rec.diamonds}`,
          contentX + contentW - 10,
          midY,
          4.4,
          '#ffeaa7',
          'right',
          {
            prefix: `${formatDuration(rec.durationSec)} · 杀${rec.totalKills} ·`,
            prefixColor: '#ffeaa7',
            suffix: `· ${dateStr}`,
            suffixColor: 'rgba(218, 214, 245, 0.72)',
            maxWidth: Math.max(110, contentX + contentW - 10 - curX),
          }
        ) + 10;
        const weapMaxX = contentX + contentW - 10 - rightW;
        ctx.font = `800 9.5px ${FONT_SANS}`;
        for (const w of rec.weapons.slice(0, 2)) {
          const wd = getWeaponDef(w.weaponId);
          const wpW = Math.min(104, ctx.measureText(wd.name).width + 24);
          if (curX + wpW > weapMaxX) break;
          drawWeaponBadgePill(ctx, w.weaponId, w.rarity, wd.name, curX, midY - 8, wpW, 16, 9.5, time);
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
        const modeTag = formatModeTag(rec.difficulty, rec.mapComplexity);
        const endFull = modeTag ? `${endLabel} · ${modeTag}` : endLabel;
        ctx.font = `900 ${mobile ? 9 : 10.5}px ${FONT_SANS}`;
        const endW = ctx.measureText(endFull).width + (mobile ? 10 : 16);
        const endH = mobile ? 15 : 20;
        drawPill(ctx, curX, topRowY - endH / 2, endW, endH, isAbyss ? 'rgba(217, 70, 239, 0.24)' : 'rgba(92, 242, 255, 0.2)', isAbyss ? '#ffd166' : endBorder, 1.1);
        ctx.fillStyle = isAbyss ? '#ffe4ff' : '#d8fbff';
        ctx.textAlign = 'center';
        ctx.fillText(endFull, curX + endW / 2, topRowY + 0.5);
        curX += endW + (mobile ? 8 : 16);

        ctx.font = `700 ${mobile ? 9.5 : 11.5}px ${FONT_SANS}`;
        ctx.fillStyle = 'rgba(218, 214, 245, 0.68)';
        ctx.textAlign = 'right';
        ctx.fillText(dateStr, contentX + contentW - (mobile ? 10 : 16), topRowY);
        const dateReserve = ctx.measureText(dateStr).width + (mobile ? 14 : 28);

        if (!portrait) {
          ctx.font = `800 ${mobile ? 10 : 12.5}px ${FONT_SANS}`;
          const maxStatsW = Math.max(60, contentX + contentW - dateReserve - curX);
          drawCoinText(ctx, `${rec.diamonds}`, curX, topRowY, mobile ? 4.5 : 5.5, '#ffeaa7', 'left', {
            prefix: `${formatDuration(rec.durationSec)} · 杀 ${rec.totalKills} ·`,
            prefixColor: '#ffeaa7',
            maxWidth: maxStatsW,
          });
        }

        // Bottom Row
        let wx = contentX + padX;
        const shownWeapons = rec.weapons.slice(0, 2);
        const wpH = mobile ? 16 : 22;
        const wpFont = mobile ? 9.5 : 11.5;
        ctx.font = `800 ${wpFont}px ${FONT_SANS}`;
        for (let wi = 0; wi < shownWeapons.length; wi++) {
          const w = shownWeapons[wi];
          const wd = getWeaponDef(w.weaponId);
          const wpW = Math.min(mobile ? 120 : 185, ctx.measureText(wd.name).width + (mobile ? 26 : 36));
          drawWeaponBadgePill(ctx, w.weaponId, w.rarity, wd.name, wx, botRowY - wpH / 2, wpW, wpH, wpFont, time);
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
  const subText = '操作已掌握，随时启程！';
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

  // Single prominent centered CTA button: 「开始冒险」 -> returns to unlocked Main Title Screen
  const btnW = Math.min(cardW - (mobile ? 44 : 140), mobile ? 248 : 300);
  const btnH = mobile ? (tiny ? 42 : 46) : 54;
  const bx = Math.floor(cx - btnW / 2);
  const btnY = cardY + cardH - (mobile ? 18 : 34) - btnH;
  const btnId = 'tutorial:title';
  pushRect(ui, { id: btnId, x: bx, y: btnY, w: btnW, h: btnH });
  const hov = ui.hoveredId === btnId;
  const active = hov || showKeyHints;

  drawPanel(
    ctx,
    bx,
    btnY,
    btnW,
    btnH,
    btnH / 2,
    hov ? '#2ed573' : '#ffd166',
    '#ffffff',
    active ? 2.6 : 2.0,
    true
  );
  ctx.font = `900 ${mobile ? 15.5 : 18.5}px ${FONT_SANS}`;
  ctx.fillStyle = '#140c24';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('开始冒险', cx, btnY + btnH / 2 + 0.5, btnW - 20);

  if (showKeyHints) {
    drawFooterHint(ctx, width, height, '按 Enter / Space 返回主菜单开启冒险');
  }
}

// ============================================================================
// Screen 2: CHAR_SELECT (Master-Detail: Left Roster + Right Focused Detail)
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

  const backRect = drawTopBackPill(ctx, ui, 'char:back', mobile, '← 返回');
  const muteRect = drawGlobalMutePill(ctx, width, ui, mobile);

  const cx = width / 2;
  const focusedIdx = clamp(ui.selectedIndex, 0, CHARACTERS.length - 1);
  const focusedChar = CHARACTERS[focusedIdx];
  const starterDef = getWeaponDef(focusedChar.weaponId);

  // Top Bar: Title + compact Mode Badge Pill (难度 · 地图)
  const topMidY = muteRect.y + muteRect.h / 2;
  const isHellMode = ui.selectedDifficulty === 'hell';
  const modeLabel = isHellMode && !mobile
    ? `${DIFFICULTY_LABEL[ui.selectedDifficulty]} · ${MAP_COMPLEXITY_LABEL[ui.selectedMapComplexity]}图 · 属性削弱`
    : `${DIFFICULTY_LABEL[ui.selectedDifficulty]} · ${MAP_COMPLEXITY_LABEL[ui.selectedMapComplexity]}图`;
  const modeAccent =
    ui.selectedDifficulty === 'hell'
      ? '#ff4757'
      : ui.selectedDifficulty === 'hard' || ui.selectedMapComplexity === 'huge'
        ? '#ff9f43'
        : ui.selectedDifficulty === 'easy' && ui.selectedMapComplexity === 'simple'
          ? '#38ef7d'
          : '#5cf2ff';

  const centerLeftBound = backRect.x + backRect.w + 8;
  const centerRightBound = muteRect.x - 8;
  const centerAvailW = Math.max(120, centerRightBound - centerLeftBound);

  ctx.save();
  ctx.font = `900 ${mobile ? (tiny ? 15 : 17) : 22}px ${FONT_SANS}`;
  const titleTxt = '选择角色';
  const titleW = ctx.measureText(titleTxt).width;
  ctx.font = `800 ${mobile ? 10 : 11.5}px ${FONT_SANS}`;
  const modePillW = Math.min(isHellMode && !mobile ? 210 : 134, ctx.measureText(modeLabel).width + (mobile ? 14 : 20));
  const modePillH = mobile ? 20 : 24;
  const headGap = mobile ? 8 : 12;
  const showModeInline = titleW + headGap + modePillW <= centerAvailW;

  if (showModeInline) {
    const groupW = titleW + headGap + modePillW;
    const gx = cx - groupW / 2;
    ctx.font = `900 ${mobile ? (tiny ? 15 : 17) : 22}px ${FONT_SANS}`;
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(titleTxt, gx, topMidY + 0.5);

    const mpX = gx + titleW + headGap;
    drawPill(ctx, mpX, topMidY - modePillH / 2, modePillW, modePillH, `${modeAccent}24`, modeAccent, 1.2);
    ctx.font = `800 ${mobile ? 10 : 11.5}px ${FONT_SANS}`;
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.fillText(modeLabel, mpX + modePillW / 2, topMidY + 0.5, modePillW - 8);
  } else {
    ctx.font = `900 ${mobile ? 16 : 22}px ${FONT_SANS}`;
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(titleTxt, cx, topMidY + 0.5, centerAvailW);
  }
  ctx.restore();

  // Shared Detail Pane Renderer (only the currently selected hero!)
  const drawHeroDetailPane = (
    px: number,
    py: number,
    pw: number,
    ph: number,
    compactPane: boolean
  ) => {
    drawPanel(
      ctx,
      px,
      py,
      pw,
      ph,
      compactPane ? 14 : 18,
      'rgba(18, 11, 36, 0.94)',
      focusedChar.accentColor,
      2,
      true
    );

    const pad = compactPane ? (tiny ? 9 : 12) : 20;
    const innerW = pw - pad * 2;
    const ix = px + pad;
    let cy = py + pad;

    // 1. Header: Portrait + Name + Short Title + Best Difficulty Medal + 3 Compact Stat Badges
    const bestDiff = ui.codexData?.charBestDifficulty?.[focusedChar.id];
    const chromaticUnlocked = Boolean(ui.codexData?.unlockedChromaticChars?.includes(focusedChar.id));
    const chromaticActive = chromaticUnlocked && Boolean(ui.chromaticEnabled);

    const portR = compactPane ? (tiny ? 20 : 24) : 34;
    const portScale = compactPane ? (tiny ? 0.68 : 0.8) : 1.1;
    const portCx = ix + portR + 2;
    const portCy = cy + portR + 2;

    if (chromaticActive) {
      ctx.save();
      const hue = (time * 90) % 360;
      const grad = ctx.createLinearGradient(portCx - portR, portCy - portR, portCx + portR, portCy + portR);
      grad.addColorStop(0, `hsl(${hue}, 100%, 70%)`);
      grad.addColorStop(0.5, `hsl(${(hue + 120) % 360}, 100%, 72%)`);
      grad.addColorStop(1, `hsl(${(hue + 240) % 360}, 100%, 70%)`);
      ctx.strokeStyle = grad;
      ctx.lineWidth = compactPane ? 2.5 : 3.2;
      ctx.beginPath();
      ctx.arc(portCx, portCy, portR + 2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    drawCharacterPortrait(ctx, focusedChar, portCx, portCy, portScale, time, true);

    const infoX = ix + portR * 2 + (compactPane ? 10 : 16);
    const infoW = Math.max(80, px + pw - pad - infoX);

    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const nameRowY = cy + (compactPane ? 11 : 16);
    ctx.font = `900 ${compactPane ? (tiny ? 15.5 : 18) : 24}px ${FONT_SANS}`;
    ctx.fillStyle = '#ffffff';
    const maxNameW = bestDiff ? infoW * 0.42 : infoW * 0.56;
    ctx.fillText(focusedChar.name, infoX, nameRowY, maxNameW);
    const nameW = Math.min(maxNameW, ctx.measureText(focusedChar.name).width);

    const titlePillH = compactPane ? 18 : 22;
    let badgeCursorX = infoX + nameW + (compactPane ? 6 : 8);

    // Optional Best Difficulty Medal Badge (right-aligned or inline next to hero title)
    let medalW = 0;
    const medalLabel = bestDiff ? `★ ${DIFFICULTY_LABEL[bestDiff]}通关` : '';
    if (bestDiff) {
      ctx.font = `900 ${compactPane ? 9.5 : 11}px ${FONT_SANS}`;
      medalW = Math.min(compactPane ? 76 : 94, ctx.measureText(medalLabel).width + (compactPane ? 12 : 16));
    }

    const availTitlePillW = infoX + infoW - badgeCursorX - (medalW > 0 ? medalW + 6 : 0);
    ctx.font = `800 ${compactPane ? 10 : 12}px ${FONT_SANS}`;
    const titlePillW = Math.min(availTitlePillW, ctx.measureText(focusedChar.title).width + 14);
    if (titlePillW >= 34) {
      drawPill(ctx, badgeCursorX, nameRowY - titlePillH / 2, titlePillW, titlePillH, `${focusedChar.accentColor}26`, focusedChar.accentColor, 1.1);
      ctx.fillStyle = focusedChar.accentColor;
      ctx.textAlign = 'center';
      ctx.fillText(focusedChar.title, badgeCursorX + titlePillW / 2, nameRowY + 0.5, titlePillW - 6);
      badgeCursorX += titlePillW + 6;
    }

    if (bestDiff && medalW >= 40) {
      const mCol = DIFFICULTY_COLOR[bestDiff];
      const medalX = Math.min(badgeCursorX, infoX + infoW - medalW);
      drawPill(ctx, medalX, nameRowY - titlePillH / 2, medalW, titlePillH, `${mCol}28`, bestDiff === 'hell' ? '#ffd166' : mCol, 1.25);
      ctx.font = `900 ${compactPane ? 9.5 : 11}px ${FONT_SANS}`;
      ctx.fillStyle = bestDiff === 'hell' ? '#ffeaa7' : mCol;
      ctx.textAlign = 'center';
      ctx.fillText(medalLabel, medalX + medalW / 2, nameRowY + 0.5, medalW - 6);
    }

    // Stat Badges Row (♥ HP / ◈ 护盾 / ✦ 蓝量) — reflects Hell mode stat reduction!
    const effStats = getEffectiveCharacterStats(focusedChar, ui.selectedDifficulty);
    const statY = cy + (compactPane ? (tiny ? 25 : 29) : 40);
    const statH = compactPane ? (tiny ? 19 : 22) : 26;
    const statGap = compactPane ? 5 : 8;
    const hpDiff = effStats.maxHp - focusedChar.maxHp;
    const shDiff = effStats.maxShield - focusedChar.maxShield;
    const mpDiff = effStats.maxMp - focusedChar.maxMp;
    const statItems = effStats.isHellPenalty
      ? [
          {
            label: compactPane ? `♥ ${effStats.maxHp}↓` : `♥ ${effStats.maxHp} (${hpDiff})`,
            color: '#ff4757',
            fill: 'rgba(255, 71, 87, 0.16)',
          },
          {
            label: compactPane ? `◈ ${effStats.maxShield}↓` : `◈ ${effStats.maxShield} (${shDiff})`,
            color: '#ff7b8a',
            fill: 'rgba(255, 71, 87, 0.14)',
          },
          {
            label: compactPane ? `✦ ${effStats.maxMp}↓` : `✦ ${effStats.maxMp} (${mpDiff})`,
            color: '#ff9aa2',
            fill: 'rgba(255, 71, 87, 0.14)',
          },
        ]
      : [
          { label: `♥ ${effStats.maxHp}`, color: '#ff6b81', fill: 'rgba(255, 255, 255, 0.08)' },
          { label: `◈ ${effStats.maxShield}`, color: '#74f2ff', fill: 'rgba(255, 255, 255, 0.08)' },
          { label: `✦ ${effStats.maxMp}`, color: '#70a1ff', fill: 'rgba(255, 255, 255, 0.08)' },
        ];
    const statW = Math.floor((infoW - statGap * 2) / 3);
    for (let s = 0; s < statItems.length; s++) {
      const sx = infoX + s * (statW + statGap);
      drawPill(ctx, sx, statY, statW, statH, statItems[s].fill, statItems[s].color, 1.15);
      ctx.font = `800 ${compactPane ? (tiny ? 10 : 11) : 12}px ${FONT_DISPLAY}`;
      ctx.fillStyle = effStats.isHellPenalty ? '#ffe4e8' : '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(statItems[s].label, sx + statW / 2, statY + statH / 2 + 0.5, statW - 6);
    }

    cy += portR * 2 + (compactPane ? (tiny ? 8 : 11) : 18);

    // Reserve Bottom Prominent CTA Row: [Optional ✦ 星耀炫彩 toggle] + [出发启航]
    const ctaH = compactPane ? (tiny ? 36 : 40) : 50;
    const ctaY = py + ph - pad - ctaH;
    const cHov = ui.hoveredId === 'char:start';

    if (chromaticUnlocked) {
      const ctaGap = compactPane ? 7 : 10;
      const chromW = Math.floor(innerW * (compactPane ? 0.46 : 0.42));
      const startW = innerW - chromW - ctaGap;
      const chromX = ix;
      const startX = ix + chromW + ctaGap;
      const chromHov = ui.hoveredId === 'char:chromatic';

      pushRect(ui, { id: 'char:chromatic', x: chromX, y: ctaY, w: chromW, h: ctaH });
      ctx.save();
      const hue = (time * 95) % 360;
      const prismGrad = ctx.createLinearGradient(chromX, ctaY, chromX + chromW, ctaY + ctaH);
      prismGrad.addColorStop(0, `hsl(${hue}, 95%, 68%)`);
      prismGrad.addColorStop(0.5, `hsl(${(hue + 120) % 360}, 95%, 72%)`);
      prismGrad.addColorStop(1, `hsl(${(hue + 240) % 360}, 95%, 68%)`);
      if (chromaticActive) {
        ctx.shadowColor = `hsla(${hue}, 95%, 65%, 0.5)`;
        ctx.shadowBlur = 14;
      }
      roundRectPath(ctx, chromX, ctaY, chromW, ctaH, ctaH / 2);
      ctx.fillStyle = chromaticActive
        ? prismGrad
        : chromHov
          ? 'rgba(199, 125, 255, 0.28)'
          : 'rgba(26, 15, 48, 0.92)';
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = chromHov ? '#ffffff' : prismGrad;
      ctx.lineWidth = chromaticActive || chromHov ? 2.4 : 1.7;
      ctx.stroke();
      ctx.restore();

      ctx.font = `900 ${compactPane ? (tiny ? 11.5 : 12.5) : 14.5}px ${FONT_SANS}`;
      ctx.fillStyle = chromaticActive ? '#140c24' : '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(
        `✦ 星耀炫彩: ${chromaticActive ? '开' : '关'}`,
        chromX + chromW / 2,
        ctaY + ctaH / 2 + 0.5,
        chromW - 12
      );

      pushRect(ui, { id: 'char:start', x: startX, y: ctaY, w: startW, h: ctaH });
      drawPanel(
        ctx,
        startX,
        ctaY,
        startW,
        ctaH,
        ctaH / 2,
        cHov ? '#ffffff' : focusedChar.accentColor,
        '#ffffff',
        cHov ? 2.6 : 1.8,
        true
      );
      ctx.font = `900 ${compactPane ? (tiny ? 14.5 : 16) : 18}px ${FONT_SANS}`;
      ctx.fillStyle = '#140d21';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('出发启航', startX + startW / 2, ctaY + ctaH / 2 + 0.5, startW - 12);
    } else {
      pushRect(ui, { id: 'char:start', x: ix, y: ctaY, w: innerW, h: ctaH });
      drawPanel(
        ctx,
        ix,
        ctaY,
        innerW,
        ctaH,
        ctaH / 2,
        cHov ? '#ffffff' : focusedChar.accentColor,
        '#ffffff',
        cHov ? 2.6 : 1.8,
        true
      );
      ctx.font = `900 ${compactPane ? (tiny ? 14.5 : 16) : 18}px ${FONT_SANS}`;
      ctx.fillStyle = '#140d21';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('出发启航', ix + innerW / 2, ctaY + ctaH / 2 + 0.5);
    }

    // 2. Starting Weapon Row (1 clean compact card with unique weapon icon!)
    const blockGap = compactPane ? (tiny ? 6 : 8) : 12;
    const bodyAvailH = Math.max(92, ctaY - blockGap - cy);
    const weapH = compactPane
      ? clamp(Math.floor(bodyAvailH * 0.28), 32, 44)
      : clamp(Math.floor(bodyAvailH * 0.25), 52, 66);
    const starterRar = RARITY_META[starterDef.rarity];

    roundRectPath(ctx, ix, cy, innerW, weapH, compactPane ? 9 : 12);
    ctx.fillStyle = 'rgba(255, 209, 102, 0.1)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 209, 102, 0.42)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    const wPadX = compactPane ? 8 : 12;
    if (weapH < 40) {
      // Ultra-compact single-row weapon pill with icon
      const midY = cy + weapH / 2;
      const iconSz = clamp(weapH - 8, 20, 28);
      const iconCx = ix + wPadX + iconSz / 2;
      ctx.save();
      ctx.beginPath();
      ctx.arc(iconCx, midY, iconSz * 0.52, 0, Math.PI * 2);
      ctx.fillStyle = `${starterRar.color}20`;
      ctx.fill();
      ctx.strokeStyle = `${starterRar.color}88`;
      ctx.lineWidth = 1.1;
      ctx.stroke();
      ctx.restore();
      drawWeaponIcon(ctx, starterDef.id, starterDef.rarity, iconCx, midY, iconSz * 0.88, time);

      const textStartX = iconCx + iconSz / 2 + 7;
      const availTextW = Math.max(80, ix + innerW - wPadX - textStartX);
      const wLabel = `初始武器 · ${starterDef.name}`;
      ctx.font = `900 ${tiny ? 10.5 : 11.5}px ${FONT_SANS}`;
      ctx.fillStyle = '#ffd166';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(wLabel, textStartX, midY + 0.5, availTextW * 0.52);
      const wlw = Math.min(availTextW * 0.52, ctx.measureText(wLabel).width);

      ctx.font = `700 ${tiny ? 10 : 11}px ${FONT_SANS}`;
      ctx.fillStyle = '#fff3cf';
      ctx.fillText(
        starterDef.desc,
        textStartX + wlw + 7,
        midY + 0.5,
        Math.max(40, availTextW - wlw - 7)
      );
    } else {
      const badgeSz = Math.min(weapH - 10, compactPane ? 34 : 46);
      const bx = ix + wPadX;
      const by = cy + (weapH - badgeSz) / 2;
      ctx.save();
      roundRectPath(ctx, bx, by, badgeSz, badgeSz, compactPane ? 8 : 10);
      ctx.fillStyle = 'rgba(14, 9, 28, 0.78)';
      ctx.fill();
      ctx.strokeStyle = `${starterRar.color}aa`;
      ctx.lineWidth = 1.3;
      ctx.stroke();
      ctx.restore();
      drawWeaponIcon(
        ctx,
        starterDef.id,
        starterDef.rarity,
        bx + badgeSz / 2,
        by + badgeSz / 2,
        badgeSz * 0.84,
        time
      );

      const textStartX = bx + badgeSz + (compactPane ? 9 : 13);
      const availTextW = Math.max(80, ix + innerW - wPadX - textStartX);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.font = `900 ${compactPane ? 11.5 : 14}px ${FONT_SANS}`;
      ctx.fillStyle = '#ffd166';
      ctx.fillText(`初始武器 · ${starterDef.name}`, textStartX, cy + (compactPane ? 6 : 10), availTextW);

      ctx.font = `700 ${compactPane ? 10.5 : 13}px ${FONT_SANS}`;
      ctx.fillStyle = '#fff5d8';
      ctx.fillText(starterDef.desc, textStartX, cy + (compactPane ? 22 : 34), availTextW);
    }

    cy += weapH + blockGap;

    // 3. Skills Block (Active Skill + Passive — crisp & minimal words)
    const skillsAvailH = Math.max(58, ctaY - blockGap - cy);
    const skillGap = compactPane ? (tiny ? 5 : 7) : 12;
    const skillH = Math.floor((skillsAvailH - skillGap) / 2);

    const drawSkillBox = (
      sy: number,
      sh: number,
      title: string,
      desc: string,
      accent: string,
      bg: string,
      descColor: string
    ) => {
      roundRectPath(ctx, ix, sy, innerW, sh, compactPane ? 9 : 12);
      ctx.fillStyle = bg;
      ctx.fill();
      ctx.strokeStyle = `${accent}66`;
      ctx.lineWidth = 1.2;
      ctx.stroke();

      const sx = ix + (compactPane ? 9 : 14);
      const sw = innerW - (compactPane ? 18 : 28);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.font = `900 ${compactPane ? (tiny ? 11 : 12.5) : 14.5}px ${FONT_SANS}`;
      ctx.fillStyle = accent;
      ctx.fillText(title, sx, sy + (compactPane ? (tiny ? 5 : 7) : 12), sw);

      const dY = sy + (compactPane ? (tiny ? 20 : 25) : 36);
      const lh = compactPane ? (tiny ? 13 : 15) : 20;
      const maxL = Math.max(1, Math.min(2, Math.floor((sy + sh - dY - 3) / lh)));
      ctx.font = `700 ${compactPane ? (tiny ? 10 : 11.5) : 13.5}px ${FONT_SANS}`;
      ctx.fillStyle = descColor;
      drawWrappedText(ctx, desc, sx, dY, sw, lh, 'left', maxL);
    };

    const skillTitle = effStats.isHellPenalty
      ? `技能 · ${focusedChar.tacticalSkillName} (${effStats.tacticalSkillCooldown}s↑ · 攻-10%)`
      : `技能 · ${focusedChar.tacticalSkillName} (${effStats.tacticalSkillCooldown}s)`;

    drawSkillBox(
      cy,
      skillH,
      skillTitle,
      focusedChar.tacticalSkillDesc,
      focusedChar.accentColor,
      `${focusedChar.accentColor}16`,
      '#f2edff'
    );

    drawSkillBox(
      cy + skillH + skillGap,
      skillsAvailH - skillGap - skillH,
      `被动 · ${focusedChar.passiveName}`,
      focusedChar.passiveDesc,
      '#ffd166',
      'rgba(255, 209, 102, 0.08)',
      '#fff5d8'
    );
  };

  // =========================================================================
  // PORTRAIT: Top 4+3 Clean Roster Grid + Bottom Focused Detail Pane
  // =========================================================================
  if (portrait) {
    const padX = 12;
    const availW = width - padX * 2;
    let topCursorY = muteRect.y + muteRect.h + 8;

    if (!showModeInline) {
      drawPill(ctx, cx - modePillW / 2, topCursorY, modePillW, modePillH, `${modeAccent}24`, modeAccent, 1.2);
      ctx.font = `800 10.5px ${FONT_SANS}`;
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(modeLabel, cx, topCursorY + modePillH / 2 + 0.5, modePillW - 8);
      topCursorY += modePillH + 8;
    }

    const gap = 8;
    const tileW = Math.floor((availW - gap * 3) / 4);
    const tileH = 66;
    const row1Y = topCursorY;
    const row2Y = row1Y + tileH + gap;

    for (let i = 0; i < CHARACTERS.length; i++) {
      const ch = CHARACTERS[i];
      const inRow1 = i < 4;
      const countInRow = inRow1 ? 4 : 3;
      const col = inRow1 ? i : i - 4;
      const rowTotalW = tileW * countInRow + gap * (countInRow - 1);
      const px = Math.floor(cx - rowTotalW / 2) + col * (tileW + gap);
      const py = inRow1 ? row1Y : row2Y;
      const id = `char:${i}`;
      pushRect(ui, { id, x: px, y: py, w: tileW, h: tileH });

      const isSel = i === focusedIdx;
      const active = isSel || ui.hoveredId === id;
      drawPanel(
        ctx,
        px,
        py,
        tileW,
        tileH,
        12,
        isSel ? 'rgba(32, 18, 60, 0.96)' : 'rgba(16, 10, 30, 0.84)',
        active ? ch.accentColor : 'rgba(255, 255, 255, 0.2)',
        isSel ? 2.6 : 1.3,
        isSel
      );
      drawCharacterPortrait(ctx, ch, px + tileW / 2, py + 25, 0.5, time, active);
      ctx.font = `800 11px ${FONT_SANS}`;
      ctx.fillStyle = isSel ? ch.accentColor : '#eef2ff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(ch.name, px + tileW / 2, py + tileH - 12, tileW - 8);

      if (isSel) {
        ctx.fillStyle = ch.accentColor;
        ctx.beginPath();
        ctx.arc(px + tileW - 8, py + 8, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    const detailY = row2Y + tileH + 12;
    const detailH = Math.max(240, height - detailY - 14);
    drawHeroDetailPane(padX, detailY, availW, detailH, true);
    return;
  }

  // =========================================================================
  // LANDSCAPE & DESKTOP: Clean Master-Detail (Left 2×4 Roster | Right Detail)
  // =========================================================================
  const containerW = mobile ? width - 16 : Math.min(width - 56, 1060);
  const containerX = Math.floor(cx - containerW / 2);
  const topY = muteRect.y + muteRect.h + (mobile ? 6 : 16);
  const botReserve = showKeyHints ? 46 : mobile ? 8 : 22;
  const maxContentH = mobile ? height - topY - botReserve : Math.min(540, height - topY - botReserve);
  const contentH = Math.max(200, maxContentH);
  const contentY = mobile ? topY : Math.floor(topY + (height - topY - botReserve - contentH) * 0.5);

  const colGap = mobile ? (tiny ? 8 : 12) : 20;
  const leftW = Math.floor((containerW - colGap) * (mobile ? 0.43 : 0.42));
  const rightW = containerW - colGap - leftW;
  const leftX = containerX;
  const rightX = leftX + leftW + colGap;

  // Left Pane: 2-Column × 4-Row Clean Roster Tiles (ONLY portrait + short name + accent dot)
  const cols = 2;
  const rows = Math.ceil(CHARACTERS.length / cols); // 4
  const tileGapX = mobile ? (tiny ? 5 : 7) : 12;
  const tileGapY = mobile ? (tiny ? 5 : 7) : 12;
  const tileW = Math.floor((leftW - tileGapX * (cols - 1)) / cols);
  const tileH = Math.floor((contentH - tileGapY * (rows - 1)) / rows);

  for (let i = 0; i < CHARACTERS.length; i++) {
    const ch = CHARACTERS[i];
    const col = i % cols;
    const row = Math.floor(i / cols);
    const tx = leftX + col * (tileW + tileGapX);
    const ty = contentY + row * (tileH + tileGapY);
    const id = `char:${i}`;
    pushRect(ui, { id, x: tx, y: ty, w: tileW, h: tileH });

    const isSel = i === focusedIdx;
    const isHov = ui.hoveredId === id;
    const active = isSel || isHov;

    drawPanel(
      ctx,
      tx,
      ty,
      tileW,
      tileH,
      mobile ? 11 : 14,
      isSel ? 'rgba(32, 18, 60, 0.96)' : 'rgba(16, 10, 30, 0.86)',
      active ? ch.accentColor : 'rgba(255, 255, 255, 0.18)',
      isSel ? 2.6 : isHov ? 1.9 : 1.2,
      isSel
    );

    // Subtle accent dot on top-right
    ctx.save();
    ctx.fillStyle = isSel ? ch.accentColor : `${ch.accentColor}66`;
    ctx.beginPath();
    ctx.arc(tx + tileW - (mobile ? 9 : 13), ty + (mobile ? 9 : 13), isSel ? (mobile ? 3.5 : 4.5) : 2.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Mini portrait on left, short hero name cleanly centered on right
    const pScale = mobile ? clamp(tileH / 108, 0.44, 0.62) : clamp(tileH / 128, 0.65, 0.88);
    const pCx = tx + (mobile ? 26 : 42);
    const pCy = ty + tileH / 2;
    drawCharacterPortrait(ctx, ch, pCx, pCy, pScale, time, active);

    const nameX = tx + (mobile ? 52 : 82);
    const nameMaxW = Math.max(40, tx + tileW - nameX - (mobile ? 10 : 14));
    ctx.font = `900 ${mobile ? (tiny ? 12.5 : 14) : 17}px ${FONT_SANS}`;
    ctx.fillStyle = isSel ? ch.accentColor : '#ffffff';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(ch.name, nameX, ty + tileH / 2 + 0.5, nameMaxW);
  }

  // Right Pane: Focused Hero Details + Prominent 出发启航 CTA
  drawHeroDetailPane(rightX, contentY, rightW, contentH, mobile);

  if (showKeyHints) {
    drawFooterHint(ctx, width, height, '方向键选择 · Enter 出发 · Esc 返回');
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
    !titleText.includes('重选') &&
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
        drawCoinText(ctx, `+${sum.diamondsEarned}`, headerX + headerW / 2, headerY + 54, 4.8, '#ffeaa7', 'center', {
          prefix: '本关',
          prefixColor: '#ffeaa7',
          suffix: `· 击杀 ${sum.kills}`,
          suffixColor: '#ffeaa7',
          maxWidth: headerW - 20,
        });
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
        const coinR = 4.8;
        ctx.font = `800 ${tiny ? 10 : 11}px ${FONT_SANS}`;
        const pillTextEst = ctx.measureText(`+${sum.diamondsEarned} · 击杀 ${sum.kills}`).width + coinR * 2 + 28;
        const pillW = Math.min(lootReserve - 8, pillTextEst);
        const pillH = 22;
        const pillX = headerX + headerW - pillW - 8;
        drawPill(ctx, pillX, midY - pillH / 2, pillW, pillH, 'rgba(255, 209, 102, 0.16)', '#ffd166', 1.1);
        drawCoinText(ctx, `+${sum.diamondsEarned}`, pillX + pillW / 2, midY, coinR, '#ffeaa7', 'center', {
          suffix: `· 击杀 ${sum.kills}`,
          suffixColor: '#ffeaa7',
          maxWidth: pillW - 10,
        });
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
      const coinR = 5.6;
      ctx.font = `800 12px ${FONT_SANS}`;
      const pillEst = ctx.measureText(`本关收获 +${sum.diamondsEarned}  ·  击杀 ${sum.kills}`).width + coinR * 2 + 44;
      const pillW = Math.min(headerW - 48, Math.max(220, pillEst));
      const pillH = 24;
      const pillX = cx - pillW / 2;
      const pillY = headerY + 78;
      drawPill(ctx, pillX, pillY, pillW, pillH, 'rgba(255, 209, 102, 0.16)', '#ffd166', 1.3);
      drawCoinText(ctx, `+${sum.diamondsEarned}`, cx, pillY + pillH / 2, coinR, '#ffeaa7', 'center', {
        prefix: '本关收获',
        prefixColor: '#ffeaa7',
        suffix: `·  击杀 ${sum.kills}`,
        suffixColor: '#ffeaa7',
        maxWidth: pillW - 16,
      });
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

  const rawFocus = ui.rewardFocusedIndex;
  const focusedIdx =
    typeof rawFocus === 'number' && rawFocus >= 0 && rawFocus < choices.length
      ? rawFocus
      : null;
  const glowPulse = 0.5 + 0.5 * Math.sin(time * 5.0);

  if (portrait) {
    // Portrait phone: compact anti-mistap stacked cards with generous outer padding
    const padX = Math.max(18, Math.round(width * 0.08));
    const gapY = 12;
    const topY = headerBottomY + 18;
    const availH = height - topY - 20;
    const cardW = width - padX * 2;
    const cardH = Math.min(148, Math.floor((availH - gapY * (choices.length - 1)) / choices.length));
    const totalH = cardH * choices.length + gapY * (choices.length - 1);
    const startY = topY + Math.max(0, Math.floor((availH - totalH) / 2));

    for (let i = 0; i < choices.length; i++) {
      const relic = choices[i];
      const y = startY + i * (cardH + gapY);
      const id = `reward:${i}`;
      const confirmId = `reward_confirm:${i}`;
      const isFocused = focusedIdx === i;
      const isHovered = ui.hoveredId === id;
      const confirmHov = ui.hoveredId === confirmId;

      const ctaH = 30;
      const ctaW = Math.min(136, cardW - 24);
      const ctaX = padX + cardW - ctaW - 10;
      const ctaY = y + cardH - ctaH - 8;

      if (isFocused) {
        // Non-overlapping clickRects: upper body keeps focus, bottom CTA confirms
        pushRect(ui, { id, x: padX, y, w: cardW, h: Math.max(20, ctaY - y - 2) });
        pushRect(ui, { id: confirmId, x: ctaX, y: ctaY, w: ctaW, h: ctaH });
      } else {
        pushRect(ui, { id, x: padX, y, w: cardW, h: cardH });
      }

      ctx.save();
      if (isFocused) {
        ctx.shadowColor = `rgba(255, 209, 102, ${0.4 + glowPulse * 0.28})`;
        ctx.shadowBlur = 18;
      }
      drawPanel(
        ctx,
        padX,
        y,
        cardW,
        cardH,
        15,
        isFocused ? 'rgba(28, 17, 52, 0.97)' : 'rgba(16, 10, 30, 0.86)',
        isFocused ? '#ffd166' : isHovered ? relic.color : `${relic.color}88`,
        isFocused ? 2.6 : 1.5,
        isFocused
      );
      ctx.restore();

      const iconR = 24;
      const iconCx = padX + 38;
      const iconCy = y + Math.min(cardH * 0.44, 52);
      ctx.beginPath();
      ctx.arc(iconCx, iconCy, iconR, 0, Math.PI * 2);
      ctx.fillStyle = `${relic.color}24`;
      ctx.fill();
      ctx.strokeStyle = isFocused ? '#ffd166' : relic.color;
      ctx.lineWidth = 1.9;
      ctx.stroke();
      ctx.font = `900 22px ${FONT_SANS}`;
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(relic.icon, iconCx, iconCy + 1);

      const tx = padX + 74;
      const tw = cardW - 86;
      ctx.font = `900 15.5px ${FONT_SANS}`;
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(relic.name, tx, y + 12, tw - 72);

      ctx.font = `800 9.5px ${FONT_SANS}`;
      const tagW = Math.min(68, ctx.measureText(relic.tag).width + 12);
      drawPill(ctx, padX + cardW - tagW - 10, y + 11, tagW, 18, `${relic.color}26`, relic.color, 1.1);
      ctx.fillStyle = relic.color;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(relic.tag, padX + cardW - tagW / 2 - 10, y + 20.5, tagW - 6);

      ctx.font = `700 12px ${FONT_SANS}`;
      ctx.fillStyle = '#eae3f7';
      drawWrappedText(ctx, relic.desc, tx, y + 36, tw, 16, 'left', 3);

      if (isFocused) {
        drawPill(
          ctx,
          ctaX,
          ctaY,
          ctaW,
          ctaH,
          confirmHov ? '#ffffff' : '#ffd166',
          '#ffffff',
          confirmHov ? 2.2 : 1.6
        );
        ctx.font = `900 12.5px ${FONT_SANS}`;
        ctx.fillStyle = '#140d21';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('确认选择', ctaX + ctaW / 2, ctaY + ctaH / 2 + 0.5);
      } else {
        ctx.font = `700 11px ${FONT_SANS}`;
        ctx.fillStyle = 'rgba(218, 224, 246, 0.45)';
        ctx.textAlign = 'right';
        ctx.textBaseline = 'middle';
        ctx.fillText('点击查看', padX + cardW - 14, y + cardH - 16);
      }
    }
    return;
  }

  // Compact anti-mistap centered 3-card layout (generous 12–16% horizontal safe margins + 52–58% height cap)
  const safePadX = mobile
    ? Math.round(width * (width < 760 ? 0.135 : 0.145))
    : Math.round(width * 0.15);
  const cardGap = mobile ? (tiny ? 10 : 12) : 22;
  const maxCardW = mobile ? 208 : 216;
  const minCardW = mobile ? 142 : 188;
  const rawCardW = Math.floor(
    (width - safePadX * 2 - cardGap * Math.max(0, choices.length - 1)) / Math.max(1, choices.length)
  );
  const cardW = clamp(rawCardW, minCardW, maxCardW);

  const botReserve = showKeyHints ? 48 : mobile ? 18 : 30;
  const topGap = mobile ? 14 : 26;
  const availCardsH = Math.max(168, height - headerBottomY - topGap - botReserve);
  const targetCardH = Math.round(height * (mobile ? 0.56 : 0.54));
  const cardH = mobile
    ? clamp(targetCardH, 190, Math.min(availCardsH, 246))
    : clamp(targetCardH, 260, Math.min(availCardsH, 372));

  const totalW = cardW * choices.length + cardGap * Math.max(0, choices.length - 1);
  const startX = Math.floor(cx - totalW / 2);
  const cardY = Math.floor(headerBottomY + topGap + (availCardsH - cardH) * 0.5);

  for (let i = 0; i < choices.length; i++) {
    const relic = choices[i];
    const x = startX + i * (cardW + cardGap);
    const id = `reward:${i}`;
    const confirmId = `reward_confirm:${i}`;

    const isFocused = focusedIdx === i;
    const isHovered = ui.hoveredId === id;
    const confirmHov = ui.hoveredId === confirmId;
    const yOff = isFocused ? (mobile ? -4 : -8) : isHovered && !ui.isTouchUi ? -2 : 0;
    const top = cardY + yOff;

    const innerPad = mobile ? (tiny ? 7 : 8) : 13;
    const ctaH = mobile ? (tiny ? 27 : 29) : 34;
    const ctaY = top + cardH - ctaH - (mobile ? 8 : 12);
    const ctaX = x + innerPad;
    const ctaW = cardW - innerPad * 2;

    if (isFocused) {
      // Non-overlapping clickRects: upper body preserves focus safely, bottom CTA confirms!
      pushRect(ui, { id, x, y: top, w: cardW, h: Math.max(20, ctaY - top - 2) });
      pushRect(ui, { id: confirmId, x: ctaX, y: ctaY, w: ctaW, h: ctaH });
    } else {
      pushRect(ui, { id, x, y: cardY, w: cardW, h: cardH });
    }

    // Card frame with vivid glowing gold/cyan rim when focused
    ctx.save();
    if (isFocused) {
      ctx.shadowColor = `rgba(255, 209, 102, ${0.42 + glowPulse * 0.28})`;
      ctx.shadowBlur = mobile ? 14 : 20;
    }
    drawPanel(
      ctx,
      x,
      top,
      cardW,
      cardH,
      mobile ? 13 : 16,
      isFocused ? 'rgba(28, 17, 52, 0.97)' : 'rgba(16, 10, 30, 0.86)',
      isFocused ? '#ffd166' : isHovered ? relic.color : `${relic.color}82`,
      isFocused ? 2.6 : isHovered ? 1.8 : 1.4,
      isFocused
    );
    ctx.restore();

    if (isFocused) {
      // Crisp inner cyan highlight rim for double-layered cosmic glow
      ctx.save();
      roundRectPath(ctx, x + 2.5, top + 2.5, cardW - 5, cardH - 5, mobile ? 11 : 14);
      ctx.strokeStyle = `rgba(92, 242, 255, ${0.45 + glowPulse * 0.3})`;
      ctx.lineWidth = 1.1;
      ctx.stroke();
      ctx.restore();
    }

    // Top-left Category Tag Pill
    ctx.font = `800 ${mobile ? 9.5 : 10.5}px ${FONT_SANS}`;
    const tagH = mobile ? 16 : 20;
    const tagW = Math.min(cardW - innerPad * 2, Math.max(52, ctx.measureText(relic.tag).width + 12));
    drawPill(ctx, x + innerPad, top + innerPad, tagW, tagH, `${relic.color}26`, relic.color, 1.1);
    ctx.fillStyle = relic.color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(relic.tag, x + innerPad + tagW / 2, top + innerPad + tagH / 2 + 0.5, tagW - 6);

    // Emblem
    const iconR = mobile ? (tiny ? 16 : 18) : 28;
    const iconCy = top + innerPad + tagH + iconR + (mobile ? 6 : 16);
    ctx.beginPath();
    ctx.arc(x + cardW / 2, iconCy, iconR, 0, Math.PI * 2);
    ctx.fillStyle = isFocused ? `${relic.color}36` : `${relic.color}22`;
    ctx.fill();
    ctx.strokeStyle = isFocused ? '#ffd166' : relic.color;
    ctx.lineWidth = mobile ? 1.8 : 2.2;
    ctx.stroke();

    ctx.font = `900 ${mobile ? (tiny ? 16 : 18) : 26}px ${FONT_SANS}`;
    ctx.fillStyle = '#ffffff';
    ctx.fillText(relic.icon, x + cardW / 2, iconCy + 1);

    // Name
    const nameY = iconCy + iconR + (mobile ? 11 : 17);
    ctx.font = `900 ${mobile ? (tiny ? 12.5 : 13.5) : 17}px ${FONT_SANS}`;
    ctx.fillStyle = '#ffffff';
    ctx.fillText(relic.name, x + cardW / 2, nameY, cardW - innerPad * 2);

    // Divider
    const divY = nameY + (mobile ? 10 : 14);
    ctx.strokeStyle = isFocused ? 'rgba(255, 209, 102, 0.45)' : `${relic.color}38`;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(x + innerPad + 6, divY);
    ctx.lineTo(x + cardW - innerPad - 6, divY);
    ctx.stroke();

    // Description cleanly clamped above bottom CTA area
    const descY = divY + (mobile ? 5 : 10);
    const descAvailH = Math.max(16, ctaY - descY - (mobile ? 5 : 8));
    const lh = mobile ? (tiny ? 13.5 : 14.5) : 19;
    const maxLines = Math.max(1, Math.min(4, Math.floor(descAvailH / lh)));
    ctx.font = `700 ${mobile ? (tiny ? 10 : 11) : 12.5}px ${FONT_SANS}`;
    ctx.fillStyle = '#eae3f7';
    drawWrappedText(ctx, relic.desc, x + innerPad + 2, descY, cardW - (innerPad + 2) * 2, lh, 'left', maxLines);

    // Bottom Area: Prominent Confirm Button ONLY on focused card; subtle muted cue on unfocused cards
    if (isFocused) {
      ctx.save();
      const btnGrad = ctx.createLinearGradient(ctaX, ctaY, ctaX + ctaW, ctaY + ctaH);
      if (confirmHov) {
        btnGrad.addColorStop(0, '#ffffff');
        btnGrad.addColorStop(1, '#fff3bf');
      } else {
        btnGrad.addColorStop(0, '#ffd166');
        btnGrad.addColorStop(1, '#5cf2ff');
      }
      ctx.shadowColor = 'rgba(92, 242, 255, 0.42)';
      ctx.shadowBlur = 10;
      roundRectPath(ctx, ctaX, ctaY, ctaW, ctaH, ctaH / 2);
      ctx.fillStyle = btnGrad;
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = confirmHov ? 2.2 : 1.6;
      ctx.stroke();
      ctx.restore();

      ctx.font = `900 ${mobile ? (tiny ? 11.5 : 12) : 13.5}px ${FONT_SANS}`;
      ctx.fillStyle = '#140d21';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('确认选择', ctaX + ctaW / 2, ctaY + ctaH / 2 + 0.5, ctaW - 10);
    } else {
      ctx.font = `700 ${mobile ? 10 : 11.5}px ${FONT_SANS}`;
      ctx.fillStyle = 'rgba(216, 224, 248, 0.44)';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('点击查看', x + cardW / 2, ctaY + ctaH / 2 + 0.5, ctaW - 8);
    }
  }

  if (showKeyHints) {
    drawFooterHint(ctx, width, height, '← / → 聚焦天赋 · Space / Enter 确认选择');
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

  const vitalsPrefix = `♥${run.hp}/${run.maxHp}  ◈${run.shield}/${run.maxShield}  ✦${Math.floor(run.mp)}  `;

  let headerBottomY = 0;
  if (portrait) {
    const hx = 8;
    const hy = 6;
    const hw = muteRect.x - 14;
    const hh = 52;
    drawPanel(ctx, hx, hy, hw, hh, 12, 'rgba(28, 8, 34, 0.94)', '#ff4757', 1.8, false);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `900 16px ${FONT_SANS}`;
    ctx.fillStyle = '#ffffff';
    ctx.fillText('星界献祭坛', hx + hw / 2, hy + 16, hw - 16);

    ctx.font = `800 10.5px ${FONT_DISPLAY}`;
    drawCoinText(ctx, `${run.diamonds}`, hx + hw / 2, hy + 37, 4.8, '#ffeaa7', 'center', {
      prefix: vitalsPrefix,
      prefixColor: '#ffeef4',
      maxWidth: hw - 16,
    });
    headerBottomY = hy + hh;
  } else {
    const hx = mobile ? 8 : Math.max(18, Math.floor(cx - 380));
    const hy = mobile ? 6 : 14;
    const hw = mobile ? muteRect.x - 14 : Math.min(760, muteRect.x - hx - 12);
    const hh = mobile ? (tiny ? 34 : 38) : 48;
    drawPanel(ctx, hx, hy, hw, hh, mobile ? 11 : 14, 'rgba(28, 8, 34, 0.94)', '#ff4757', 1.8, false);

    const midY = hy + hh / 2;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.font = `900 ${mobile ? (tiny ? 14 : 16) : 19}px ${FONT_SANS}`;
    ctx.fillStyle = '#ffffff';
    ctx.fillText('星界献祭坛', hx + (mobile ? 12 : 18), midY + 0.5);

    ctx.font = `800 ${mobile ? (tiny ? 10 : 11) : 12.5}px ${FONT_DISPLAY}`;
    drawCoinText(
      ctx,
      `${run.diamonds}`,
      hx + hw - (mobile ? 10 : 18),
      midY,
      mobile ? 5 : 6,
      '#ffeaa7',
      'right',
      {
        prefix: vitalsPrefix,
        prefixColor: '#ffeef4',
        maxWidth: Math.max(120, hw - 130),
      }
    );
    headerBottomY = Math.max(hy + hh, muteRect.y + muteRect.h);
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
    : clamp(width - 96, 480, 720);
  const cardH = mobile
    ? Math.min(availCardH, portrait ? 340 : 256)
    : clamp(availCardH, 230, 326);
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
    const warnH = !choice.canAfford ? (mobile ? 22 : 28) : 0;
    const warnY = cardY + cardH - warnH - (mobile ? 10 : 14);
    if (!choice.canAfford) {
      const warnW = Math.min(cardW - 36, 380);
      drawPill(ctx, cx - warnW / 2, warnY, warnW, warnH, 'rgba(255, 56, 86, 0.24)', '#ff6b81', 1.3);
      ctx.font = `800 ${mobile ? 10.5 : 12}px ${FONT_SANS}`;
      ctx.fillStyle = '#ffb8c6';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(choice.disabledReason ?? '条件不足', cx, warnY + warnH / 2 + 0.5, warnW - 16);
    }

    // Concise 1-line description cleanly fitted between banner and bottom/warning
    const descY = bannerY + bannerH + (mobile ? 10 : 18);
    const descBottomLimit = !choice.canAfford ? warnY - 5 : cardY + cardH - (mobile ? 10 : 16);
    if (descBottomLimit - descY >= 14) {
      ctx.font = `700 ${mobile ? (tiny ? 11 : 12) : 13.5}px ${FONT_SANS}`;
      ctx.fillStyle = choice.canAfford ? '#f2e8fc' : 'rgba(242, 232, 252, 0.56)';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(
        choice.desc,
        cx,
        descY + (descBottomLimit - descY) * 0.45,
        cardW - (mobile ? 32 : 68)
      );
    }
  }

  // Two Side-by-Side Action Buttons: [接受献祭] & [离开]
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
  ctx.fillText('离开', leaveX + btnW / 2, btnY + btnH / 2 + 0.5);

  if (showKeyHints) {
    drawFooterHint(ctx, width, height, '← / → 切换 · Enter 确认 · Esc 离开');
  }
}

// ============================================================================
// Screen 5: SHOP (Master-Detail: Left Shelf + Right Detail & Dedicated Buy CTA)
// ============================================================================

function renderShopScreen(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  run: RunState,
  ui: UiState,
  time: number
): void {
  const { portrait, mobile, tiny, showKeyHints } = getViewportMode(width, height, ui);
  const isIntermission = ui.shopContext === 'intermission';

  if (isIntermission) {
    // Post-talent speedrun intermission shop has no world behind -> draw cosmic backdrop + scrim
    drawMenuBackdrop(ctx, width, height, getBiomePalette(run.sectorIndex), time, 'normal');
    ctx.fillStyle = 'rgba(10, 6, 26, 0.72)';
    ctx.fillRect(0, 0, width, height);
  } else {
    // Translucent dark cosmic scrim over the live planetary stage behind
    ctx.fillStyle = 'rgba(10, 6, 26, 0.88)';
    ctx.fillRect(0, 0, width, height);
  }

  const margin = mobile ? 8 : 18;
  const activeWeapon = run.weapons[run.activeWeaponIdx] ?? run.weapons[0];
  const itemCount = ui.shopItems.length;
  const selIdx = itemCount > 0 ? clamp(ui.selectedIndex, 0, itemCount - 1) : 0;
  const selectedItem: ShopItem | undefined = ui.shopItems[selIdx];

  // Top-right Leave / Next-Stage CTA (`shop:leave`) flush with top-right margin
  const leaveW = isIntermission
    ? portrait
      ? 104
      : mobile
        ? tiny
          ? 100
          : 108
        : 140
    : mobile
      ? 60
      : 84;
  const leaveH = portrait ? 28 : mobile ? (tiny ? 32 : 36) : 36;
  const leaveX = width - margin - leaveW;
  const leaveY = portrait ? 6 : mobile ? 6 : 14;
  const leaveHov = ui.hoveredId === 'shop:leave';
  pushRect(ui, { id: 'shop:leave', x: leaveX, y: leaveY, w: leaveW, h: leaveH });

  if (isIntermission) {
    ctx.save();
    const nextGrad = ctx.createLinearGradient(leaveX, leaveY, leaveX + leaveW, leaveY + leaveH);
    if (leaveHov) {
      nextGrad.addColorStop(0, '#ffffff');
      nextGrad.addColorStop(1, '#c8fff4');
    } else {
      nextGrad.addColorStop(0, '#2ed573');
      nextGrad.addColorStop(1, '#00e5d4');
    }
    ctx.shadowColor = 'rgba(46, 213, 115, 0.48)';
    ctx.shadowBlur = leaveHov ? 16 : 10;
    roundRectPath(ctx, leaveX, leaveY, leaveW, leaveH, leaveH / 2);
    ctx.fillStyle = nextGrad;
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = leaveHov ? 2.2 : 1.7;
    ctx.stroke();
    ctx.restore();

    ctx.font = `900 ${mobile ? (tiny ? 11 : 11.5) : 13.5}px ${FONT_SANS}`;
    ctx.fillStyle = '#0f172a';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('出发下一关 ➔', leaveX + leaveW / 2, leaveY + leaveH / 2 + 0.5, leaveW - 10);
  } else {
    drawPill(
      ctx,
      leaveX,
      leaveY,
      leaveW,
      leaveH,
      leaveHov ? '#2ed573' : 'rgba(46, 213, 115, 0.2)',
      leaveHov ? '#ffffff' : '#2ed573',
      leaveHov ? 2 : 1.4
    );
    ctx.font = `900 ${mobile ? 11.5 : 12.5}px ${FONT_SANS}`;
    ctx.fillStyle = leaveHov ? '#140d21' : '#d8ffec';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('离开', leaveX + leaveW / 2, leaveY + leaveH / 2 + 0.5);
  }

  // Helper: render equipped weapon slots + swap pill inside a given horizontal strip
  const drawEquippedWeaponStrip = (
    sx: number,
    sy: number,
    sw: number,
    sh: number,
    compactStrip: boolean
  ) => {
    const swapW = compactStrip ? 28 : 42;
    const gap = compactStrip ? 4 : 6;
    const slotW = Math.max(48, Math.floor((sw - swapW - gap * 2) / 2));

    for (let i = 0; i < 2; i++) {
      const wx = sx + i * (slotW + gap);
      const inst = run.weapons[i];
      const isAct = i === run.activeWeaponIdx && inst !== undefined;
      const slotId = `shop_weapon_slot:${i}`;
      if (inst) {
        pushRect(ui, { id: slotId, x: wx, y: sy, w: slotW, h: sh });
      }
      const hov = ui.hoveredId === slotId;

      if (inst) {
        const wd = getWeaponDef(inst.weaponId);
        const rar = RARITY_META[inst.rarity];
        drawPill(
          ctx,
          wx,
          sy,
          slotW,
          sh,
          isAct ? `${rar.color}2e` : 'rgba(255, 255, 255, 0.06)',
          isAct ? rar.color : hov ? '#ffffff' : 'rgba(255, 255, 255, 0.22)',
          isAct ? 1.8 : 1.1
        );
        ctx.font = `800 ${compactStrip ? (tiny ? 9.5 : 10.5) : 11.5}px ${FONT_SANS}`;
        ctx.fillStyle = isAct ? '#ffffff' : rar.color;
        ctx.textBaseline = 'middle';
        if (slotW >= 82) {
          const miniSz = clamp(sh - 6, 13, 19);
          const miniCx = wx + 7 + miniSz / 2;
          drawWeaponIcon(ctx, inst.weaponId, inst.rarity, miniCx, sy + sh / 2, miniSz, time);
          const lblX = miniCx + miniSz / 2 + 5;
          ctx.textAlign = 'left';
          ctx.fillText(
            isAct ? `★${wd.name}` : wd.name,
            lblX,
            sy + sh / 2 + 0.5,
            Math.max(24, wx + slotW - lblX - 6)
          );
        } else {
          ctx.textAlign = 'center';
          ctx.fillText(isAct ? `★${wd.name}` : wd.name, wx + slotW / 2, sy + sh / 2 + 0.5, slotW - 8);
        }
      } else {
        drawPill(ctx, wx, sy, slotW, sh, 'rgba(16, 10, 30, 0.45)', 'rgba(255, 255, 255, 0.14)', 1);
        ctx.font = `700 ${compactStrip ? 9.5 : 10.5}px ${FONT_SANS}`;
        ctx.fillStyle = 'rgba(255, 255, 255, 0.34)';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('空槽', wx + slotW / 2, sy + sh / 2 + 0.5);
      }
    }

    const swapX = sx + slotW * 2 + gap * 2;
    const actualSwapW = Math.max(26, sx + sw - swapX);
    pushRect(ui, { id: 'shop_swap_weapon', x: swapX, y: sy, w: actualSwapW, h: sh });
    const swapHov = ui.hoveredId === 'shop_swap_weapon';
    drawPill(
      ctx,
      swapX,
      sy,
      actualSwapW,
      sh,
      run.weapons.length > 1
        ? swapHov
          ? 'rgba(255, 209, 102, 0.34)'
          : 'rgba(255, 209, 102, 0.16)'
        : 'rgba(255, 255, 255, 0.05)',
      run.weapons.length > 1 ? '#ffd166' : 'rgba(255, 255, 255, 0.18)',
      1.3
    );
    ctx.font = `900 ${compactStrip ? 12 : 13.5}px ${FONT_SANS}`;
    ctx.fillStyle = run.weapons.length > 1 ? '#ffd166' : 'rgba(255, 255, 255, 0.35)';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('⇄', swapX + actualSwapW / 2, sy + sh / 2 + 0.5);
  };

  // =========================================================================
  // SLIM TOP BAR (Title + Unified Gold Coin + Compact Vitals + Weapon Strip)
  // =========================================================================
  let bodyTopY = 0;
  if (portrait) {
    const row1Y = 6;
    const row1H = 28;
    const row1W = leaveX - margin - 6;
    drawPanel(ctx, margin, row1Y, row1W, row1H, 10, 'rgba(16, 10, 32, 0.94)', '#55efc4', 1.5, false);

    const midY = row1Y + row1H / 2;
    ctx.font = `900 13px ${FONT_SANS}`;
    ctx.fillStyle = isIntermission ? '#5cf2ff' : '#55efc4';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(isIntermission ? '星际中转商船' : '星际商船', margin + 9, midY + 0.5, row1W - 70);

    ctx.font = `900 12px ${FONT_DISPLAY}`;
    const goldEndX = margin + row1W - 8;
    drawCoinText(ctx, `${run.diamonds}`, goldEndX, midY, 5.8, '#ffeaa7', 'right');

    const row2Y = row1Y + row1H + 6;
    const row2H = 30;
    const vitalsW = 112;
    const vitalsStr = `♥${run.hp}/${run.maxHp} ◈${run.shield}/${run.maxShield}`;
    drawPill(ctx, margin, row2Y, vitalsW, row2H, 'rgba(20, 12, 36, 0.88)', 'rgba(255, 255, 255, 0.18)', 1.1);
    ctx.font = `800 10.5px ${FONT_DISPLAY}`;
    ctx.fillStyle = '#dfe6ff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(vitalsStr, margin + vitalsW / 2, row2Y + row2H / 2 + 0.5, vitalsW - 8);

    drawEquippedWeaponStrip(
      margin + vitalsW + 6,
      row2Y,
      width - margin * 2 - vitalsW - 6,
      row2H,
      true
    );
    bodyTopY = row2Y + row2H + 8;
  } else {
    const topBarY = mobile ? 6 : 10;
    const topBarH = mobile ? (tiny ? 32 : 36) : 44;
    const topBarW = leaveX - margin - (mobile ? 6 : 10);
    drawPanel(
      ctx,
      margin,
      topBarY,
      topBarW,
      topBarH,
      mobile ? 11 : 14,
      'rgba(16, 10, 32, 0.94)',
      '#55efc4',
      1.6,
      false
    );

    const midY = topBarY + topBarH / 2;
    const pillH = Math.max(24, Math.min(topBarH - 8, mobile ? 26 : 30));
    const pillY = Math.floor(topBarY + (topBarH - pillH) / 2);

    // Weapon strip on right side of top bar
    const stripW = mobile
      ? clamp(Math.floor(topBarW * (isIntermission ? 0.36 : 0.4)), isIntermission ? 150 : 166, 240)
      : clamp(Math.floor(topBarW * 0.36), 240, 340);
    const stripX = margin + topBarW - stripW - 6;
    drawEquippedWeaponStrip(stripX, pillY, stripW, pillH, mobile);

    // Left side: Title + Unified Gold Coin Pill + Compact Vitals
    let lx = margin + (mobile ? 10 : 14);
    const leftLimit = stripX - 8;
    ctx.font = `900 ${mobile ? (tiny ? 12.5 : 14) : 17}px ${FONT_SANS}`;
    ctx.fillStyle = isIntermission ? '#5cf2ff' : '#55efc4';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const titleStr = isIntermission ? '星际中转商船' : '星际商船';
    ctx.fillText(titleStr, lx, midY + 0.5);
    lx += ctx.measureText(titleStr).width + (mobile ? 8 : 12);

    // Unified Gold Coin Pill
    const coinR = mobile ? 5.6 : 6.8;
    const goldNumStr = `${run.diamonds}`;
    ctx.font = `900 ${mobile ? (tiny ? 11.5 : 12.5) : 14}px ${FONT_DISPLAY}`;
    const goldW = Math.max(mobile ? 48 : 58, ctx.measureText(goldNumStr).width + coinR * 2 + 20);
    const gPillH = mobile ? 22 : 26;
    drawPill(ctx, lx, midY - gPillH / 2, goldW, gPillH, 'rgba(255, 209, 102, 0.18)', '#ffd166', 1.2);
    drawCoinText(ctx, goldNumStr, lx + goldW / 2, midY, coinR, '#ffeaa7', 'center');
    lx += goldW + (mobile ? 8 : 12);

    if (leftLimit - lx >= 68) {
      ctx.font = `800 ${mobile ? (tiny ? 9.5 : 10.5) : 12}px ${FONT_DISPLAY}`;
      ctx.fillStyle = '#dfe6ff';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(
        `♥${run.hp}/${run.maxHp}  ◈${run.shield}/${run.maxShield}  ✦${Math.floor(run.mp)}`,
        lx,
        midY + 0.5,
        leftLimit - lx
      );
    }

    bodyTopY = Math.max(topBarY + topBarH, leaveY + leaveH) + (mobile ? 6 : 12);
  }

  // =========================================================================
  // Shared Helpers: Left Item Shelf (+ Reroll) & Right Detail (+ Buy / Sell)
  // =========================================================================
  const drawShelfList = (sx: number, sy: number, sw: number, sh: number, compactList: boolean) => {
    const rerollCost = run.shopRerollCost;
    const canReroll = run.diamonds >= rerollCost;
    const rerollH = compactList ? (tiny ? 30 : 34) : 42;
    const rerollGap = compactList ? (tiny ? 6 : 8) : 12;
    const itemsAreaH = Math.max(40, sh - rerollH - rerollGap);

    const drawLeftRerollButton = (ry: number) => {
      pushRect(ui, { id: 'shop:reroll', x: sx, y: ry, w: sw, h: rerollH });
      const rerollHov = ui.hoveredId === 'shop:reroll';
      drawPanel(
        ctx,
        sx,
        ry,
        sw,
        rerollH,
        compactList ? 11 : 14,
        !canReroll
          ? 'rgba(18, 12, 30, 0.56)'
          : rerollHov
            ? '#ffd166'
            : 'rgba(255, 209, 102, 0.15)',
        !canReroll ? 'rgba(255, 255, 255, 0.16)' : rerollHov ? '#ffffff' : '#ffd166',
        rerollHov && canReroll ? 2.2 : 1.4,
        rerollHov && canReroll
      );

      ctx.save();
      if (!canReroll) {
        ctx.globalAlpha = 0.48;
      }
      ctx.font = `900 ${compactList ? (tiny ? 11.5 : 12.5) : 14.5}px ${FONT_SANS}`;
      drawCoinText(
        ctx,
        `${rerollCost}`,
        sx + sw / 2,
        ry + rerollH / 2,
        compactList ? 5.2 : 6.4,
        !canReroll ? 'rgba(255, 255, 255, 0.72)' : rerollHov ? '#140d21' : '#ffeaa7',
        'center',
        {
          prefix: '↻ 刷新',
          prefixColor: !canReroll ? 'rgba(255, 255, 255, 0.72)' : rerollHov ? '#140d21' : '#ffffff',
          gap: compactList ? 5 : 7,
          maxWidth: sw - 18,
        }
      );
      ctx.restore();
    };

    if (itemCount === 0) {
      drawPanel(ctx, sx, sy, sw, itemsAreaH, 14, 'rgba(18, 11, 34, 0.86)', 'rgba(255, 255, 255, 0.16)', 1.3, false);
      ctx.font = `800 14px ${FONT_SANS}`;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('货架已空', sx + sw / 2, sy + itemsAreaH / 2);
      drawLeftRerollButton(sy + itemsAreaH + rerollGap);
      return;
    }

    const rowGap = compactList ? (tiny ? 5 : 6) : 10;
    const maxRowH = compactList ? 74 : 108;
    const rawRowH = Math.floor((itemsAreaH - rowGap * (itemCount - 1)) / itemCount);
    const rowH = Math.max(28, Math.min(maxRowH, rawRowH));
    const totalListH = rowH * itemCount + rowGap * (itemCount - 1);
    const totalBlockH = totalListH + rerollGap + rerollH;
    const startY = sy + Math.max(0, Math.floor((sh - totalBlockH) / 2));

    for (let i = 0; i < itemCount; i++) {
      const item = ui.shopItems[i];
      const ry = startY + i * (rowH + rowGap);
      const id = `shop:${i}`;
      pushRect(ui, { id, x: sx, y: ry, w: sw, h: rowH });

      const isSel = i === selIdx;
      const isHov = ui.hoveredId === id;
      const active = isSel || isHov;
      const canAfford = run.diamonds >= item.price;

      drawPanel(
        ctx,
        sx,
        ry,
        sw,
        rowH,
        compactList ? 11 : 14,
        item.sold
          ? 'rgba(14, 10, 24, 0.56)'
          : isSel
            ? 'rgba(34, 20, 62, 0.97)'
            : 'rgba(18, 11, 34, 0.88)',
        item.sold
          ? isSel
            ? 'rgba(255, 255, 255, 0.45)'
            : 'rgba(255, 255, 255, 0.12)'
          : isSel
            ? '#ffffff'
            : active
              ? item.color
              : `${item.color}66`,
        isSel ? 2.5 : isHov ? 1.8 : 1.2,
        isSel && !item.sold
      );

      // Left rarity/accent stripe
      ctx.save();
      roundRectPath(ctx, sx + 4, ry + 6, 3.5, rowH - 12, 2);
      ctx.fillStyle = item.sold ? 'rgba(255, 255, 255, 0.2)' : item.color;
      ctx.fill();
      ctx.restore();

      const midY = ry + rowH / 2;
      const iconR = compactList ? Math.min(16, Math.max(12, rowH * 0.28)) : 22;
      const iconCx = sx + 14 + iconR;

      ctx.beginPath();
      ctx.arc(iconCx, midY, iconR, 0, Math.PI * 2);
      ctx.fillStyle = item.sold ? 'rgba(255, 255, 255, 0.05)' : `${item.color}24`;
      ctx.fill();
      ctx.strokeStyle = item.sold ? 'rgba(255, 255, 255, 0.16)' : item.color;
      ctx.lineWidth = 1.5;
      ctx.stroke();

      if (item.shelf === 'weapon' && item.weapon) {
        ctx.save();
        if (item.sold) ctx.globalAlpha = 0.35;
        drawWeaponIcon(
          ctx,
          item.weapon.weaponId,
          item.weapon.rarity,
          iconCx,
          midY,
          iconR * 1.55,
          time
        );
        ctx.restore();
      } else {
        ctx.font = `900 ${Math.round(iconR * 1.05)}px ${FONT_SANS}`;
        ctx.fillStyle = item.sold ? 'rgba(255, 255, 255, 0.35)' : '#ffffff';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(item.icon, iconCx, midY + 0.5);
      }

      // Right price pill (with unified drawGoldCoinIcon) or 已售罄 + selection chevron
      const chevReserve = isSel ? (compactList ? 14 : 18) : 0;
      const rightPad = compactList ? 8 : 12;
      const pricePillH = compactList ? 22 : 26;
      const coinR = compactList ? 5.2 : 6.2;

      let priceW = compactList ? 54 : 68;
      if (item.sold) {
        ctx.font = `800 ${compactList ? 10 : 11.5}px ${FONT_SANS}`;
        priceW = Math.max(46, ctx.measureText('已售罄').width + 12);
      } else {
        ctx.font = `900 ${compactList ? 11 : 13}px ${FONT_DISPLAY}`;
        priceW = Math.max(compactList ? 50 : 62, ctx.measureText(`${item.price}`).width + coinR * 2 + 18);
      }
      const priceX = sx + sw - rightPad - chevReserve - priceW;

      if (item.sold) {
        drawPill(ctx, priceX, midY - pricePillH / 2, priceW, pricePillH, 'rgba(255, 255, 255, 0.06)', 'rgba(255, 255, 255, 0.18)', 1);
        ctx.font = `800 ${compactList ? 10 : 11.5}px ${FONT_SANS}`;
        ctx.fillStyle = 'rgba(255, 255, 255, 0.42)';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('已售罄', priceX + priceW / 2, midY + 0.5);
      } else {
        drawPill(
          ctx,
          priceX,
          midY - pricePillH / 2,
          priceW,
          pricePillH,
          canAfford ? 'rgba(255, 209, 102, 0.18)' : 'rgba(255, 71, 87, 0.2)',
          canAfford ? '#ffd166' : '#ff6b81',
          1.2
        );
        ctx.font = `900 ${compactList ? 11 : 13}px ${FONT_DISPLAY}`;
        drawCoinText(
          ctx,
          `${item.price}`,
          priceX + priceW / 2,
          midY,
          coinR,
          canAfford ? '#ffeaa7' : '#ff9eb5',
          'center'
        );
      }

      if (isSel) {
        ctx.font = `900 ${compactList ? 12 : 15}px ${FONT_SANS}`;
        ctx.fillStyle = item.sold ? 'rgba(255, 255, 255, 0.55)' : '#ffffff';
        ctx.textAlign = 'right';
        ctx.textBaseline = 'middle';
        ctx.fillText('▸', sx + sw - (compactList ? 6 : 9), midY + 0.5);
      }

      // Middle: Short item name + tiny type/rarity tag (ZERO descriptions!)
      const textX = iconCx + iconR + (compactList ? 8 : 12);
      const textMaxW = Math.max(48, priceX - textX - 8);
      const typeTag = item.tag || (item.shelf === 'weapon' ? '武器' : '补给');

      if (rowH >= 50) {
        ctx.font = `900 ${compactList ? (tiny ? 12.5 : 13.5) : 16}px ${FONT_SANS}`;
        ctx.fillStyle = item.sold ? 'rgba(255, 255, 255, 0.4)' : '#ffffff';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(item.name, textX, ry + rowH * 0.35, textMaxW);

        ctx.font = `800 ${compactList ? 9 : 10.5}px ${FONT_SANS}`;
        const tW = Math.min(textMaxW, ctx.measureText(typeTag).width + 12);
        const tH = compactList ? 15 : 18;
        drawPill(
          ctx,
          textX,
          ry + rowH * 0.72 - tH / 2,
          tW,
          tH,
          item.sold ? 'rgba(255, 255, 255, 0.06)' : `${item.color}24`,
          item.sold ? 'rgba(255, 255, 255, 0.2)' : item.color,
          1
        );
        ctx.fillStyle = item.sold ? 'rgba(255, 255, 255, 0.4)' : item.color;
        ctx.textAlign = 'center';
        ctx.fillText(typeTag, textX + tW / 2, ry + rowH * 0.72 + 0.5, tW - 6);

        if (!item.sold && item.shelf === 'weapon' && item.weapon) {
          const fh = getFusionHintLine(item.weapon.weaponId);
          if (fh) {
            const fuseTag = '✦融合';
            ctx.font = `900 ${compactList ? 8.5 : 9.5}px ${FONT_SANS}`;
            const fW = ctx.measureText(fuseTag).width + 10;
            const fX = textX + tW + 5;
            if (fX + fW <= textX + textMaxW) {
              const hasPartner = run.weapons.some((w) => w.weaponId === fh.partnerId);
              drawPill(
                ctx,
                fX,
                ry + rowH * 0.72 - tH / 2,
                fW,
                tH,
                hasPartner ? 'rgba(255, 209, 102, 0.34)' : 'rgba(255, 209, 102, 0.16)',
                '#ffd166',
                hasPartner ? 1.3 : 1
              );
              ctx.fillStyle = '#ffeaa7';
              ctx.textAlign = 'center';
              ctx.fillText(fuseTag, fX + fW / 2, ry + rowH * 0.72 + 0.5, fW - 4);
            }
          }
        }
      } else {
        // Ultra-compact single row
        ctx.font = `900 ${tiny ? 11.5 : 13}px ${FONT_SANS}`;
        ctx.fillStyle = item.sold ? 'rgba(255, 255, 255, 0.4)' : '#ffffff';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(item.name, textX, midY + 0.5, textMaxW);
      }
    }

    // Reroll button (`shop:reroll`) directly below the last shop item in the exact same column
    drawLeftRerollButton(startY + totalListH + rerollGap);
  };

  const drawDetailPane = (dx: number, dy: number, dw: number, dh: number, compactPane: boolean) => {
    const borderCol = selectedItem && !selectedItem.sold ? selectedItem.color : 'rgba(85, 239, 196, 0.5)';
    drawPanel(
      ctx,
      dx,
      dy,
      dw,
      dh,
      compactPane ? 14 : 18,
      'rgba(18, 11, 36, 0.95)',
      borderCol,
      2,
      true
    );

    const pad = compactPane ? (tiny ? 10 : 13) : 20;
    const innerW = dw - pad * 2;
    const ix = dx + pad;

    // Bottom Action Zone: Clean single prominent Buy/Confirm CTA (`shop:buy`)
    const buyH = compactPane ? (tiny ? 38 : 44) : 52;
    const buyY = dy + dh - pad - buyH;

    pushRect(ui, { id: 'shop:buy', x: ix, y: buyY, w: innerW, h: buyH });
    const buyHov = ui.hoveredId === 'shop:buy';
    const isSold = !selectedItem || selectedItem.sold;
    const canAfford = Boolean(selectedItem && !selectedItem.sold && run.diamonds >= selectedItem.price);
    const buyAccent = selectedItem?.color ?? '#55efc4';

    drawPanel(
      ctx,
      ix,
      buyY,
      innerW,
      buyH,
      buyH / 2,
      isSold
        ? 'rgba(255, 255, 255, 0.06)'
        : !canAfford
          ? 'rgba(255, 71, 87, 0.18)'
          : buyHov
            ? '#ffffff'
            : buyAccent,
      isSold
        ? 'rgba(255, 255, 255, 0.16)'
        : !canAfford
          ? '#ff6b81'
          : '#ffffff',
      buyHov && canAfford ? 2.6 : 1.7,
      canAfford
    );

    ctx.font = `900 ${compactPane ? (tiny ? 14 : 15.5) : 17.5}px ${FONT_SANS}`;
    if (isSold) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.42)';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('已售罄', ix + innerW / 2, buyY + buyH / 2 + 0.5);
    } else if (!canAfford && selectedItem) {
      drawCoinText(
        ctx,
        `${selectedItem.price}`,
        ix + innerW / 2,
        buyY + buyH / 2,
        compactPane ? 6 : 7.5,
        '#ff9eb5',
        'center',
        { prefix: '金币不足', prefixColor: '#ffb8c4', gap: 6, maxWidth: innerW - 20 }
      );
    } else if (selectedItem) {
      drawCoinText(
        ctx,
        `${selectedItem.price}`,
        ix + innerW / 2,
        buyY + buyH / 2,
        compactPane ? 6 : 7.5,
        '#140d21',
        'center',
        { prefix: '确认购买', prefixColor: '#140d21', gap: 6, maxWidth: innerW - 20 }
      );
    }

    // Selected Item Body (Strictly above `buyY - gap`)
    const bodyLimitY = buyY - (compactPane ? 9 : 14);
    if (!selectedItem) return;

    let cy = dy + pad;

    // Header: Large Crisp Weapon Showcase Pedestal OR Supply Icon Circle + Name + Rarity/Category Pill
    const isWeaponItem = selectedItem.shelf === 'weapon' && selectedItem.weapon !== undefined;
    const showcaseSize = isWeaponItem
      ? compactPane
        ? tiny
          ? 44
          : 52
        : 70
      : compactPane
        ? tiny
          ? 38
          : 46
        : 60;
    const iconR = showcaseSize / 2;
    const iconCx = ix + iconR;
    const iconCy = cy + iconR;

    if (isWeaponItem && selectedItem.weapon) {
      // Sleek rarity-glow pedestal for the weapon icon showcase
      ctx.save();
      if (!selectedItem.sold) {
        const glow = ctx.createRadialGradient(iconCx, iconCy, iconR * 0.15, iconCx, iconCy, iconR * 1.15);
        glow.addColorStop(0, `${selectedItem.color}48`);
        glow.addColorStop(1, 'rgba(18, 11, 36, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(iconCx, iconCy, iconR * 1.15, 0, Math.PI * 2);
        ctx.fill();
      }
      roundRectPath(ctx, ix, cy, showcaseSize, showcaseSize, compactPane ? 11 : 15);
      ctx.fillStyle = selectedItem.sold ? 'rgba(255, 255, 255, 0.05)' : 'rgba(12, 8, 26, 0.88)';
      ctx.fill();
      ctx.strokeStyle = selectedItem.sold ? 'rgba(255, 255, 255, 0.2)' : selectedItem.color;
      ctx.lineWidth = selectedItem.sold ? 1.5 : 2.2;
      ctx.stroke();

      if (selectedItem.sold) ctx.globalAlpha = 0.36;
      drawWeaponIcon(
        ctx,
        selectedItem.weapon.weaponId,
        selectedItem.weapon.rarity,
        iconCx,
        iconCy,
        showcaseSize * 0.82,
        time
      );
      ctx.restore();
    } else {
      ctx.save();
      if (!selectedItem.sold) {
        const glow = ctx.createRadialGradient(iconCx, iconCy, iconR * 0.1, iconCx, iconCy, iconR * 1.1);
        glow.addColorStop(0, `${selectedItem.color}38`);
        glow.addColorStop(1, 'rgba(18, 11, 36, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(iconCx, iconCy, iconR * 1.1, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.beginPath();
      ctx.arc(iconCx, iconCy, iconR, 0, Math.PI * 2);
      ctx.fillStyle = selectedItem.sold ? 'rgba(255, 255, 255, 0.06)' : `${selectedItem.color}24`;
      ctx.fill();
      ctx.strokeStyle = selectedItem.sold ? 'rgba(255, 255, 255, 0.2)' : selectedItem.color;
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.font = `900 ${Math.round(iconR * 1.05)}px ${FONT_SANS}`;
      ctx.fillStyle = selectedItem.sold ? 'rgba(255, 255, 255, 0.4)' : '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(selectedItem.icon, iconCx, iconCy + 1);
      ctx.restore();
    }

    const hInfoX = ix + showcaseSize + (compactPane ? 10 : 16);
    const hInfoW = Math.max(70, ix + innerW - hInfoX);
    ctx.font = `900 ${compactPane ? (tiny ? 15.5 : 17.5) : 23}px ${FONT_SANS}`;
    ctx.fillStyle = selectedItem.sold ? 'rgba(255, 255, 255, 0.5)' : '#ffffff';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(selectedItem.name, hInfoX, cy + (compactPane ? 2 : 5), hInfoW);

    const catTag =
      selectedItem.shelf === 'weapon' && selectedItem.weapon
        ? `${selectedItem.tag} · ${CATEGORY_LABEL[getWeaponDef(selectedItem.weapon.weaponId).category]}`
        : selectedItem.tag;
    ctx.font = `800 ${compactPane ? 10 : 12}px ${FONT_SANS}`;
    const catW = Math.min(hInfoW, ctx.measureText(catTag).width + 16);
    const catH = compactPane ? 18 : 23;
    const catY = cy + (compactPane ? (tiny ? 22 : 26) : 36);
    drawPill(ctx, hInfoX, catY, catW, catH, `${selectedItem.color}26`, selectedItem.color, 1.1);
    ctx.fillStyle = selectedItem.color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(catTag, hInfoX + catW / 2, catY + catH / 2 + 0.5, catW - 8);

    cy += showcaseSize + (compactPane ? (tiny ? 9 : 12) : 18);

    if (selectedItem.shelf === 'weapon' && selectedItem.weapon) {
      // Crisp 2x2 Stat Comparison Grid (攻, 速, 暴, 蓝 with ▲/▼ diff vs activeWeapon)
      const wd = getWeaponDef(selectedItem.weapon.weaponId);
      const dmg = getWeaponDamage(selectedItem.weapon);
      const rate = getWeaponFireRate(selectedItem.weapon, run);
      const critPct = Math.round(getWeaponCritChance(selectedItem.weapon, run) * 100);
      const mp = getEffectiveMpCost(selectedItem.weapon);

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

      const gridH = compactPane ? (tiny ? 48 : 54) : 74;
      roundRectPath(ctx, ix, cy, innerW, gridH, compactPane ? 9 : 12);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
      ctx.lineWidth = 1.1;
      ctx.stroke();

      // Subtle center dividers
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(ix + innerW / 2, cy + 6);
      ctx.lineTo(ix + innerW / 2, cy + gridH - 6);
      ctx.moveTo(ix + 8, cy + gridH / 2);
      ctx.lineTo(ix + innerW - 8, cy + gridH / 2);
      ctx.stroke();

      const drawCell = (
        cxCell: number,
        cyCell: number,
        cellW: number,
        base: string,
        baseCol: string,
        delta: string,
        deltaCol: string
      ) => {
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.font = `800 ${compactPane ? (tiny ? 10.5 : 11.5) : 14}px ${FONT_SANS}`;
        ctx.fillStyle = baseCol;
        const maxBaseW = delta ? cellW - (compactPane ? 38 : 54) : cellW;
        ctx.fillText(base, cxCell, cyCell, maxBaseW);
        if (delta) {
          const bw = Math.min(ctx.measureText(base).width, maxBaseW);
          ctx.font = `800 ${compactPane ? (tiny ? 9.5 : 10.5) : 12.5}px ${FONT_SANS}`;
          ctx.fillStyle = deltaCol;
          ctx.fillText(delta, cxCell + bw + 5, cyCell, Math.max(24, cellW - bw - 5));
        }
      };

      const halfW = innerW / 2;
      const cellPad = compactPane ? 8 : 14;
      const cellW = halfW - cellPad * 1.5;
      const r1Y = cy + gridH * 0.27;
      const r2Y = cy + gridH * 0.74;

      drawCell(
        ix + cellPad,
        r1Y,
        cellW,
        `攻 ${dmg}`,
        '#ffffff',
        dmgDiff !== 0 ? (dmgDiff > 0 ? `▲+${dmgDiff}` : `▼${dmgDiff}`) : '',
        dmgDiff > 0 ? '#2ed573' : '#ff6b81'
      );
      drawCell(
        ix + halfW + cellPad,
        r1Y,
        cellW,
        `速 ${rate.toFixed(1)}`,
        '#e8f7ff',
        Math.abs(rateDiff) >= 0.05
          ? rateDiff > 0
            ? `▲+${rateDiff.toFixed(1)}`
            : `▼${rateDiff.toFixed(1)}`
          : '',
        rateDiff > 0 ? '#2ed573' : '#ff6b81'
      );
      drawCell(
        ix + cellPad,
        r2Y,
        cellW,
        `暴 ${critPct}%`,
        '#ffeaa7',
        critDiff !== 0 ? (critDiff > 0 ? `▲+${critDiff}%` : `▼${critDiff}%`) : '',
        critDiff > 0 ? '#2ed573' : '#ff6b81'
      );
      const mpLabel = mp === 0 ? '0蓝' : wd.continuous ? `${mp}蓝/s` : `${mp}蓝`;
      drawCell(
        ix + halfW + cellPad,
        r2Y,
        cellW,
        mpLabel,
        mp === 0 ? '#7bed9f' : '#74f2ff',
        mpDiff !== 0 ? (mpDiff < 0 ? `▼${mpDiff}` : `▲+${mpDiff}`) : '',
        mpDiff < 0 ? '#2ed573' : '#ff6b81'
      );

      cy += gridH + (compactPane ? 7 : 12);

      // Optional compact Star Core line if present
      if (selectedItem.weapon.mods.length > 0 && cy + 16 <= bodyLimitY) {
        ctx.font = `800 ${compactPane ? 10.5 : 12.5}px ${FONT_SANS}`;
        ctx.fillStyle = '#a8f9ff';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        const modStr = selectedItem.weapon.mods
          .map((m) => `${STAR_CORE_MODS[m].icon}${STAR_CORE_MODS[m].name}`)
          .join('  ');
        ctx.fillText(`星核 · ${modStr}`, ix + 2, cy, innerW - 4);
        cy += compactPane ? 16 : 22;
      }

      // Optional crisp 1-line golden fusion recipe hint
      const shopFusionHint = getFusionHintLine(selectedItem.weapon.weaponId);
      if (shopFusionHint && cy + (compactPane ? 16 : 22) <= bodyLimitY) {
        const hasPartner = run.weapons.some((w) => w.weaponId === shopFusionHint.partnerId);
        const fPillH = compactPane ? 18 : 23;
        drawPill(
          ctx,
          ix,
          cy,
          innerW,
          fPillH,
          hasPartner ? 'rgba(255, 209, 102, 0.24)' : 'rgba(255, 209, 102, 0.12)',
          '#ffd166',
          hasPartner ? 1.4 : 1.0
        );
        ctx.font = `800 ${compactPane ? (tiny ? 9.5 : 10.5) : 12}px ${FONT_SANS}`;
        ctx.fillStyle = hasPartner ? '#fff5cc' : '#ffd166';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(
          hasPartner ? `${shopFusionHint.text}（已持材料！）` : shopFusionHint.text,
          ix + 8,
          cy + fPillH / 2 + 0.5,
          innerW - 16
        );
        cy += fPillH + (compactPane ? 5 : 8);
      }

      // 1 ultra-short description line
      if (cy + 14 <= bodyLimitY) {
        const lh = compactPane ? 15 : 20;
        const maxL = Math.max(1, Math.min(2, Math.floor((bodyLimitY - cy) / lh)));
        ctx.font = `700 ${compactPane ? (tiny ? 10.5 : 11.5) : 14}px ${FONT_SANS}`;
        ctx.fillStyle = '#ffeaa7';
        drawWrappedText(ctx, wd.desc || selectedItem.desc, ix + 2, cy, innerW - 4, lh, 'left', maxL);
      }
    } else {
      // Supply item (heal, mp_refill, max_mp, talent_reroll): 1 crisp effect card + compact live status
      const getLatestTalentName = (): string | null => {
        const ownedKeys = Object.keys(run.relicCounts).filter((k) => (run.relicCounts[k] ?? 0) > 0);
        if (ownedKeys.length === 0) return null;
        let latestId: string | null = null;
        if (Array.isArray(run.relicOrder)) {
          for (let i = run.relicOrder.length - 1; i >= 0; i--) {
            const cand = run.relicOrder[i];
            if (cand && (run.relicCounts[cand] ?? 0) > 0) {
              latestId = cand;
              break;
            }
          }
        }
        latestId = latestId ?? ownedKeys[ownedKeys.length - 1] ?? null;
        if (!latestId) return null;
        return getRelicById(latestId)?.name ?? latestId;
      };

      const liveStatus =
        selectedItem.supplyKind === 'heal'
          ? `当前生命 ${run.hp}/${run.maxHp}`
          : selectedItem.supplyKind === 'mp_refill'
            ? `当前蓝量 ${Math.floor(run.mp)}/${run.maxMp}`
            : selectedItem.supplyKind === 'max_mp'
              ? `当前蓝量上限 ${run.maxMp}`
              : selectedItem.supplyKind === 'talent_reroll'
                ? selectedItem.sold
                  ? '本次天赋重塑已完成'
                  : getLatestTalentName()
                    ? `当前将替换「${getLatestTalentName()}」`
                    : (selectedItem.subText ?? '')
                : (selectedItem.subText ?? '');

      const boxH = Math.min(compactPane ? 88 : 126, Math.max(48, bodyLimitY - cy));
      roundRectPath(ctx, ix, cy, innerW, boxH, compactPane ? 10 : 14);
      ctx.fillStyle = `${selectedItem.color}14`;
      ctx.fill();
      ctx.strokeStyle = `${selectedItem.color}55`;
      ctx.lineWidth = 1.2;
      ctx.stroke();

      ctx.font = `800 ${compactPane ? (tiny ? 12.5 : 14) : 17}px ${FONT_SANS}`;
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(
        selectedItem.desc,
        ix + (compactPane ? 12 : 16),
        cy + (liveStatus ? boxH * 0.35 : boxH * 0.5),
        innerW - (compactPane ? 24 : 32)
      );

      if (liveStatus) {
        ctx.font = `800 ${compactPane ? 11 : 13.5}px ${FONT_SANS}`;
        ctx.fillStyle = selectedItem.color;
        ctx.fillText(
          liveStatus,
          ix + (compactPane ? 12 : 16),
          cy + boxH * 0.72,
          innerW - (compactPane ? 24 : 32)
        );
      }
    }
  };

  // =========================================================================
  // BODY LAYOUT: Portrait (Top Shelf + Bottom Detail) | Landscape/Desktop (Left/Right)
  // =========================================================================
  if (portrait) {
    const contentW = width - margin * 2;
    const availH = height - bodyTopY - 10;
    const gapY = 10;
    const shelfH = Math.floor((availH - gapY) * 0.48);
    const detailH = availH - gapY - shelfH;

    drawShelfList(margin, bodyTopY, contentW, shelfH, true);
    drawDetailPane(margin, bodyTopY + shelfH + gapY, contentW, detailH, true);
    return;
  }

  const botReserve = showKeyHints ? 44 : mobile ? 8 : 20;
  const containerW = mobile ? width - margin * 2 : Math.min(width - margin * 2, 1080);
  const containerX = Math.floor((width - containerW) / 2);
  const availH = Math.max(180, height - bodyTopY - botReserve);
  const contentH = mobile ? availH : Math.min(availH, 520);
  const contentY = mobile ? bodyTopY : Math.floor(bodyTopY + (availH - contentH) * 0.5);

  const colGap = mobile ? (tiny ? 8 : 12) : 20;
  const leftW = Math.floor((containerW - colGap) * (mobile ? 0.47 : 0.46));
  const rightW = containerW - colGap - leftW;

  drawShelfList(containerX, contentY, leftW, contentH, mobile);
  drawDetailPane(containerX + leftW + colGap, contentY, rightW, contentH, mobile);

  if (showKeyHints) {
    drawFooterHint(
      ctx,
      width,
      height,
      isIntermission
        ? '↑ / ↓ 选货 · Enter 购买 · Shift / L / Q 切换武器 · Esc 出发下一关'
        : '↑ / ↓ 选货 · Enter 购买 · Shift / L / Q 切换武器 · Esc 离开'
    );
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
      desc: '结算本局战绩，满载归航。',
      bullets: ['• 记录本次通关成就'],
      accent: '#ffd166',
      bg: 'rgba(38, 26, 18, 0.92)',
    },
    {
      id: 'sector3:abyss',
      idx: 1,
      badge: '真结局挑战',
      title: '跃入虚空深渊',
      desc: '迎战第 4 星域「噬星古神」。',
      bullets: ['• 护盾重蓄，先领一项赐福'],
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
      drawCoinText(ctx, `${run.diamonds}`, cx, sumY + 14, 4.6, '#ffeaa7', 'center', {
        prefix: `${char.name} · ♥${run.hp}/${run.maxHp} ◈${run.shield}/${run.maxShield}`,
        prefixColor: '#ffeaa7',
        suffix: `· 击杀${run.totalKills}`,
        suffixColor: '#ffeaa7',
        maxWidth: sumW - 16,
      });
      ctx.font = `700 10.5px ${FONT_SANS}`;
      ctx.fillStyle = '#9ceeff';
      ctx.textAlign = 'center';
      ctx.fillText(`武装：${weaponsText}`, cx, sumY + 32, sumW - 16);
    } else {
      ctx.font = `800 ${tiny ? 10 : 11}px ${FONT_SANS}`;
      drawCoinText(ctx, `${run.diamonds}`, cx, sumY + sumH / 2, 4.6, '#ffeaa7', 'center', {
        prefix: `${char.name} · ♥${run.hp}/${run.maxHp} ◈${run.shield}/${run.maxShield}`,
        prefixColor: '#ffeaa7',
        suffix: `· 击杀${run.totalKills} · ${weaponsText}`,
        suffixColor: '#ffeaa7',
        maxWidth: sumW - 16,
      });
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
    ctx.fillText('选择凯旋归航，或深入虚空', cx, 134);

    const sumW = Math.min(width - 80, 680);
    drawPanel(ctx, cx - sumW / 2, 158, sumW, 54, 14, 'rgba(16, 10, 32, 0.86)', 'rgba(255, 255, 255, 0.22)', 1.4, false);
    ctx.font = `800 12.5px ${FONT_SANS}`;
    drawCoinText(ctx, `${run.diamonds}`, cx, 176, 5.4, '#ffeaa7', 'center', {
      prefix: `${char.name} · ♥${run.hp}/${run.maxHp}  ◈${run.shield}/${run.maxShield}  ✦${Math.floor(run.mp)}`,
      prefixColor: '#ffeaa7',
      suffix: `· 击杀 ${run.totalKills}`,
      suffixColor: '#ffeaa7',
      maxWidth: sumW - 24,
    });
    ctx.font = `700 11.5px ${FONT_SANS}`;
    ctx.fillStyle = '#9ceeff';
    ctx.textAlign = 'center';
    ctx.fillText(`武装：${weaponsText}`, cx, 198, sumW - 24);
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
    const modeTag = formatModeTag(run.difficulty, run.mapComplexity);
    const stageText = modeTag
      ? `第 ${formatStageCode(run.sectorIndex, run.stageIndex)} 关 · ${modeTag}`
      : `第 ${formatStageCode(run.sectorIndex, run.stageIndex)} 关 · ${pal.name}`;
    const titleW = ctx.measureText(titleLabel).width;
    ctx.font = `800 ${mobile ? 9.5 : 11.5}px ${FONT_SANS}`;
    const pillW = Math.min(mobile ? 148 : 200, ctx.measureText(stageText).width + 14);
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
        const slotText = `槽${(run.saveSlotIndex ?? ui.activeSaveSlot) + 1}`;
        const slotW = Math.min(54, ctx.measureText(slotText).width + 12);
        const slotX = pillX + pillW + 6;
        if (slotX + slotW < rightGuard) {
          drawPill(ctx, slotX, pillY, slotW, pillH, 'rgba(56, 239, 125, 0.16)', '#38ef7d', 1.1);
          ctx.fillStyle = '#c8ffe0';
          ctx.fillText(slotText, slotX + slotW / 2, pillY + pillH / 2 + 0.5, slotW - 6);
        }
      }
    }

    // On mobile, show compact live vitals right in the header with unified gold coin!
    if (mobile) {
      ctx.font = `800 ${tiny ? 9.5 : 10.5}px ${FONT_DISPLAY}`;
      drawCoinText(
        ctx,
        `${run.diamonds}`,
        boxX + boxW - headPadX,
        boxY + headerH / 2,
        4.4,
        '#ffeaa7',
        'right',
        {
          prefix: `♥${run.hp}/${run.maxHp} ◈${run.shield}/${run.maxShield} ✦${Math.floor(run.mp)}`,
          prefixColor: '#ffeaa7',
          maxWidth: Math.min(210, boxW * 0.46),
        }
      );
    }
  }

  if (!mobile) {
    ctx.font = `700 11.5px ${FONT_SANS}`;
    ctx.fillStyle = 'rgba(205, 224, 255, 0.78)';
    ctx.textAlign = 'right';
    ctx.fillText(
      showKeyHints ? 'Shift / L / Q 或点击切武 · Esc 继续' : '点击武器卡切换手持',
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
  // BACKPACK AREA (Weapons / Skills / Active Mutators / Talents)
  // =========================================================================
  const activeRunMutators =
    run && run.activeMutators && run.activeMutators.length > 0
      ? run.activeMutators.map((id) => getMutatorDef(id))
      : [];
  const hasRunMutators = activeRunMutators.length > 0;
  const secGap = mobile ? 5 : 10;
  const mutSecH = hasRunMutators ? (mobile ? (tiny ? 34 : 40) : 64) : 0;
  const availLeftH = leftH - (hasRunMutators ? mutSecH + secGap : 0);
  const weaponsSecH = Math.floor(availLeftH * (mobile ? 0.43 : 0.38));
  const charSecH = Math.floor(availLeftH * (mobile ? 0.29 : 0.25));
  const talentSecH = Math.max(38, availLeftH - weaponsSecH - charSecH - secGap * 2);

  const weaponsY = bodyY;
  const charY = weaponsY + weaponsSecH + secGap;
  const mutY = charY + charSecH + secGap;
  const talentY = hasRunMutators ? mutY + mutSecH + secGap : charY + charSecH + secGap;

  if (run) {
    // Section 1: Equipped Weapons + Active Dual-Weapon Synergy Pill
    const activeSyn = run.weapons.length >= 2 ? getActiveWeaponSynergy(run.weapons) : null;
    const hasSyn = Boolean(activeSyn && activeSyn.kind !== 'none');
    const secHeadH = mobile ? (hasSyn ? 18 : 14) : (hasSyn ? 24 : 20);
    ctx.font = `800 ${mobile ? 10 : 12.5}px ${FONT_SANS}`;
    ctx.fillStyle = '#5cf2ff';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const secHeadText = '武器（点击切换）';
    const secHeadMidY = weaponsY + secHeadH * 0.45;
    ctx.fillText(secHeadText, bodyX + 2, secHeadMidY);

    if (hasSyn && activeSyn) {
      const labelW = ctx.measureText(secHeadText).width + (mobile ? 8 : 14);
      const synMaxW = Math.max(80, leftW - labelW - 2);
      const synTxt = `✦ 羁绊：${activeSyn.name} · ${activeSyn.desc}`;
      ctx.font = `800 ${mobile ? 8.8 : 11}px ${FONT_SANS}`;
      const synPillW = Math.min(synMaxW, ctx.measureText(synTxt).width + (mobile ? 14 : 20));
      const synPillH = mobile ? 15 : 20;
      const synX = bodyX + leftW - synPillW;
      const synY = weaponsY + (secHeadH - synPillH) * 0.35;
      drawPill(ctx, synX, synY, synPillW, synPillH, `${activeSyn.color}22`, activeSyn.color, 1.15);
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(synTxt, synX + synPillW / 2, synY + synPillH / 2 + 0.5, synPillW - 10);
    }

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

      const iconSz = mobile ? 16 : 24;
      const iconCx = wx + cp + iconSz / 2;
      const iconCy = cy + (mobile ? 7.5 : 10);
      ctx.save();
      ctx.beginPath();
      ctx.arc(iconCx, iconCy, iconSz * 0.54, 0, Math.PI * 2);
      ctx.fillStyle = `${rar.color}22`;
      ctx.fill();
      ctx.strokeStyle = `${rar.color}aa`;
      ctx.lineWidth = 1.15;
      ctx.stroke();
      ctx.restore();
      drawWeaponIcon(ctx, inst.weaponId, inst.rarity, iconCx, iconCy, iconSz * 0.9, time);

      const titleOffset = iconSz + (mobile ? 5 : 8);
      ctx.font = `900 ${mobile ? 11 : 15}px ${FONT_SANS}`;
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(
        wd.name,
        wx + cp + titleOffset,
        iconCy + 0.5,
        Math.max(36, wCardW - cp * 2 - rightBadgesW - titleOffset)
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

      cy += mobile ? 18 : 26;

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
        cy += synUsed + (mobile ? 2 : 5);
      }

      const pauseFusionHint = getFusionHintLine(inst.weaponId);
      if (pauseFusionHint && cy + (mobile ? 11 : 16) < wCardY + wCardH - 2) {
        const hasPartner = run.weapons.some((w) => w.weaponId === pauseFusionHint.partnerId);
        ctx.font = `800 ${mobile ? 8.5 : 11}px ${FONT_SANS}`;
        ctx.fillStyle = hasPartner ? '#ffd166' : '#f6d365';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillText(
          hasPartner ? `${pauseFusionHint.text}（可前往锻造炉融合）` : pauseFusionHint.text,
          wx + cp,
          cy,
          wCardW - cp * 2
        );
        cy += mobile ? 12 : 17;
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

    const effSkillCd = Number((ch.tacticalSkillCooldown * run.mods.cooldownMult).toFixed(1));
    if (!mobile) {
      const colW = Math.floor((skillsW - halfSkillGap) / 2);
      ctx.font = `900 12.5px ${FONT_SANS}`;
      ctx.fillStyle = ch.accentColor;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(`✦ 主动技能 · ${ch.tacticalSkillName} (CD ${effSkillCd}s)`, skillStartX, charY + 11, colW);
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
      ctx.fillText(`✦ 主动·${ch.tacticalSkillName} (${effSkillCd}s)`, skillStartX, r1Y, skillsW);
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

    // Section 2.5: Active Mutators Explanation (when run has active mutators!)
    if (hasRunMutators) {
      drawPanel(
        ctx,
        bodyX,
        mutY,
        leftW,
        mutSecH,
        mobile ? 9 : 13,
        'rgba(24, 12, 46, 0.9)',
        'rgba(199, 125, 255, 0.62)',
        1.4,
        false
      );
      ctx.save();
      roundRectPath(ctx, bodyX + 1, mutY + 1, leftW - 2, mutSecH - 2, mobile ? 8 : 12);
      ctx.clip();

      const mPadX = mobile ? 7 : 12;
      const mHeadH = mobile ? 13 : 20;
      ctx.font = `900 ${mobile ? 9 : 11.5}px ${FONT_SANS}`;
      ctx.fillStyle = '#e0aaff';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText('✦ 本局生效突变', bodyX + mPadX, mutY + mHeadH / 2 + 1.5);

      const mCols = Math.min(2, activeRunMutators.length);
      const mGap = mobile ? 5 : 10;
      const mCardY = mutY + mHeadH + (mobile ? 1 : 2);
      const mCardH = Math.max(16, mutSecH - mHeadH - (mobile ? 4 : 7));
      const mCardW = Math.floor((leftW - mPadX * 2 - mGap * (mCols - 1)) / mCols);

      for (let i = 0; i < activeRunMutators.length; i++) {
        const mut = activeRunMutators[i];
        const mx = bodyX + mPadX + i * (mCardW + mGap);
        roundRectPath(ctx, mx, mCardY, mCardW, mCardH, mobile ? 5 : 8);
        ctx.fillStyle = `${mut.color}18`;
        ctx.fill();
        ctx.strokeStyle = `${mut.color}66`;
        ctx.lineWidth = 1;
        ctx.stroke();

        if (mobile) {
          ctx.font = `900 8.8px ${FONT_SANS}`;
          ctx.fillStyle = mut.color;
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          const titleStr = `${mut.icon}${mut.name}`;
          ctx.fillText(titleStr, mx + 5, mCardY + mCardH * 0.5 + 0.5, mCardW * 0.42);
          const titleW = Math.min(mCardW * 0.42, ctx.measureText(titleStr).width);
          ctx.font = `700 8px ${FONT_SANS}`;
          ctx.fillStyle = '#eef4ff';
          ctx.fillText(
            `· ${mut.desc}`,
            mx + 5 + titleW + 3,
            mCardY + mCardH * 0.5 + 0.5,
            Math.max(24, mCardW - titleW - 12)
          );
        } else {
          ctx.font = `900 11.5px ${FONT_SANS}`;
          ctx.fillStyle = mut.color;
          ctx.textAlign = 'left';
          ctx.textBaseline = 'top';
          ctx.fillText(`${mut.icon} ${mut.name}`, mx + 8, mCardY + 4, mCardW - 16);
          ctx.font = `700 10.5px ${FONT_SANS}`;
          ctx.fillStyle = '#eef4ff';
          ctx.fillText(mut.desc, mx + 8, mCardY + 20, mCardW - 16);
        }
      }
      ctx.restore();
    }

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
  // CONTROLS AREA (Unified 5-Row Structured Grid on Mobile, Portrait & Desktop)
  // =========================================================================
  const swapCompactLabel = ui.weaponSlotsSwapped ? '⇄ 2下1中' : '⇄ 1下2中';
  const swapSub = ui.weaponSlotsSwapped ? '当前：2下 · 1中' : '当前：1下 · 2中';
  const homeSub = run && !run.isTutorial ? '保留自动存档' : '返回标题页';

  const pauseButtons: {
    id: string;
    label: string;
    compactLabel?: string;
    sub?: string;
    color: string;
    tint?: string;
  }[] = [
    { id: 'pause:resume', label: '▶ 继续游戏', color: '#2ed573', tint: 'rgba(46, 213, 115, 0.22)' },
    {
      id: 'pause:home',
      label: '⌂ 返回主页',
      compactLabel: '⌂ 返回主页',
      sub: homeSub,
      color: '#82aaff',
      tint: 'rgba(130, 170, 255, 0.14)',
    },
    {
      id: 'pause:layout',
      label: '⚙ UI 布局',
      compactLabel: '⚙ UI 布局',
      sub: '自定义按键布局',
      color: '#5cf2ff',
    },
    {
      id: 'pause:swap_weapon_pos',
      label: '⇄ 武器位置',
      compactLabel: swapCompactLabel,
      sub: swapSub,
      color: '#74b9ff',
    },
    {
      id: 'pause:mute',
      label: ui.muted ? '🔇 音效：关' : '🔊 音效：开',
      color: ui.muted ? '#ff6b81' : '#a29bfe',
    },
    { id: 'pause:dev', label: '🛠 调试面板', color: '#feca57' },
    { id: 'pause:retry', label: '↻ 重开本关', color: '#ffd166' },
    {
      id: 'pause:abandon',
      label: '✕ 放弃本局',
      sub: '清空当前进度',
      color: '#ff6b81',
      tint: 'rgba(255, 107, 129, 0.14)',
    },
  ];

  const selIdx = clamp(ui.selectedIndex, 0, pauseButtons.length - 1);
  const btnById = new Map(pauseButtons.map((b, idx) => [b.id, { b, idx }]));
  const rows: string[][] = [
    ['pause:resume'],
    ['pause:home', 'pause:layout'],
    ['pause:swap_weapon_pos', 'pause:mute'],
    ['pause:dev', 'pause:retry'],
    ['pause:abandon'],
  ];

  let gridTopY = rightY;
  let gridAvailH = rightH;

  if (!mobile) {
    // Desktop: Vitals summary card above the 5-row action grid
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
        { label: `♥${run.hp}/${run.maxHp}`, color: '#ff6b81', isCoin: false },
        { label: `◈${run.shield}/${run.maxShield}`, color: '#74f2ff', isCoin: false },
        { label: `✦${Math.floor(run.mp)}`, color: '#70a1ff', isCoin: false },
        { label: `${run.diamonds}`, color: '#ffd166', isCoin: true },
      ];
      ctx.font = `800 12px ${FONT_DISPLAY}`;
      for (let i = 0; i < vitals.length; i++) {
        const vx = rightX + 6 + segW * (i + 0.5);
        if (vitals[i].isCoin) {
          drawCoinText(ctx, vitals[i].label, vx, rowY, 5.2, vitals[i].color, 'center', { maxWidth: segW - 2 });
        } else {
          ctx.fillStyle = vitals[i].color;
          ctx.textAlign = 'center';
          ctx.fillText(vitals[i].label, vx, rowY, segW - 2);
        }
      }
    } else {
      ctx.font = `800 12px ${FONT_SANS}`;
      ctx.fillStyle = '#9ceeff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('⏸ 暂停中', rightX + rightW / 2, rightY + vitalsH / 2);
    }

    gridTopY = rightY + vitalsH + 10;
    gridAvailH = Math.max(160, rightY + rightH - gridTopY);
  }

  const rowGap = mobile ? (tiny ? 5 : 7) : 10;
  const colBtnGap = mobile ? (tiny ? 5 : 7) : 10;
  const maxRowH = mobile ? 54 : 66;
  const rowH = Math.min(maxRowH, Math.floor((gridAvailH - rowGap * (rows.length - 1)) / rows.length));
  const totalGridH = rowH * rows.length + rowGap * (rows.length - 1);
  const startY = gridTopY + Math.max(0, Math.floor((gridAvailH - totalGridH) / 2));
  const btnRadius = Math.min(mobile ? 12 : 14, Math.floor(rowH / 2));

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
        active ? b.color : (b.tint ?? 'rgba(255, 255, 255, 0.08)'),
        active ? '#ffffff' : b.color,
        active ? 2.2 : isPrimary ? 1.8 : 1.35,
        active || isPrimary
      );

      const showSub = Boolean(b.sub && rowH >= 50 && wActual >= 145);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      if (showSub && b.sub) {
        ctx.font = `900 ${mobile ? 12.5 : 14}px ${FONT_SANS}`;
        ctx.fillStyle = active ? '#140d21' : '#ffffff';
        ctx.fillText(b.label, bx + wActual / 2, by + rowH * 0.37, wActual - 12);
        ctx.font = `700 ${mobile ? 9.5 : 10.5}px ${FONT_SANS}`;
        ctx.fillStyle = active
          ? 'rgba(20, 13, 33, 0.85)'
          : b.id === 'pause:abandon'
            ? 'rgba(255, 198, 208, 0.84)'
            : 'rgba(204, 232, 255, 0.82)';
        ctx.fillText(b.sub, bx + wActual / 2, by + rowH * 0.72, wActual - 12);
      } else {
        const displayLabel = colsInRow > 1 && b.compactLabel ? b.compactLabel : b.label;
        ctx.font = `900 ${
          isPrimary
            ? mobile
              ? tiny
                ? 13
                : 14.5
              : 16
            : mobile
              ? tiny
                ? 10.5
                : 12
              : 14
        }px ${FONT_SANS}`;
        ctx.fillStyle = active ? '#140d21' : '#ffffff';
        ctx.fillText(displayLabel, bx + wActual / 2, by + rowH / 2 + 0.5, wActual - 10);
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
      confirmActive ? 'Enter 确认 · Esc 取消' : '↑ / ↓ 选择 · Enter 确认 · Shift / L / Q 切换武器 · Esc 继续'
    );
  }
  void compact;
}

// ============================================================================
// Screen 8: VICTORY & GAME_OVER
// ============================================================================

function formatStyleDuration(sec: number | undefined): string {
  const s = Math.max(0, Math.round(sec ?? 0));
  if (s >= 60) {
    const mins = Math.floor(s / 60);
    const rem = s % 60;
    return `${mins}m${rem < 10 ? `0${rem}` : rem}s`;
  }
  return `${s}s`;
}

function getRunStyleSummary(run: RunState): {
  rankLabel: string;
  rankColor: string;
  sTimeLabel: string;
  sTimeColor: string;
  hasRank: boolean;
} {
  const maxRank = run.maxStyleRank ?? 'NONE';
  const sTimeSec = Math.max(0, Math.round(run.styleSTimeSec ?? 0));
  const sTimeLabel = formatStyleDuration(sTimeSec);
  const sTimeColor = sTimeSec > 0 ? '#ffd166' : '#9aa4b8';
  if (maxRank === 'S') {
    return {
      rankLabel: 'S · 超新星',
      rankColor: '#ffd166',
      sTimeLabel,
      sTimeColor,
      hasRank: true,
    };
  }
  if (maxRank === 'A') {
    return {
      rankLabel: 'A · 星流',
      rankColor: '#48f5ff',
      sTimeLabel,
      sTimeColor,
      hasRank: true,
    };
  }
  return {
    rankLabel: '—',
    rankColor: '#9aa4b8',
    sTimeLabel,
    sTimeColor,
    hasRank: false,
  };
}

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
    ? '噬星古神已被喂饱！'
    : victory
      ? '星海巨兽心满意足！'
      : '旅途暂歇，再战星海';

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
      const modeTag = formatModeTag(run.difficulty, run.mapComplexity);
      ctx.font = `700 ${tiny ? 10 : 11.5}px ${FONT_SANS}`;
      ctx.fillStyle = accent;
      ctx.fillText(
        `星域 ${run.sectorIndex + 1} · ${formatStageCode(run.sectorIndex, run.stageIndex)}${modeTag ? ` · ${modeTag}` : ''}`,
        idX,
        cardY + cp + (tiny ? 22 : 26),
        idW
      );

      const relicTotal = Object.values(run.relicCounts).reduce((a, b) => a + b, 0);
      const styleSum = getRunStyleSummary(run);
      const statItems = [
        { label: '通过关卡', value: `${run.stagesCleared}`, color: '#5cf2ff', isCoin: false, isText: false },
        { label: '击退敌人', value: `${run.totalKills}`, color: '#ff6b81', isCoin: false, isText: false },
        { label: '结余金币', value: `${run.diamonds}`, color: '#ffd166', isCoin: true, isText: false },
        { label: '觉醒天赋', value: `${relicTotal}`, color: '#a29bfe', isCoin: false, isText: false },
        { label: '最高星轨评价', value: styleSum.rankLabel, color: styleSum.rankColor, isCoin: false, isText: styleSum.hasRank },
        { label: 'S级保持时长', value: styleSum.sTimeLabel, color: styleSum.sTimeColor, isCoin: false, isText: false },
      ];
      const statsTop = cardY + cp + portR * 2 + (tiny ? 6 : 10);
      const statsAvailH = Math.max(96, cardY + cardH - cp - statsTop);
      const sGap = tiny ? 5 : 6;
      const sCellW = Math.floor((leftW - sGap) / 2);
      const sCellH = Math.min(tiny ? 46 : 52, Math.floor((statsAvailH - sGap * 2) / 3));

      for (let i = 0; i < statItems.length; i++) {
        const st = statItems[i];
        const sx = leftX + (i % 2) * (sCellW + sGap);
        const sy = statsTop + Math.floor(i / 2) * (sCellH + sGap);
        drawPanel(ctx, sx, sy, sCellW, sCellH, 9, 'rgba(255, 255, 255, 0.06)', st.color, 1.2, false);
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = `700 ${tiny ? 9.5 : 10.5}px ${FONT_SANS}`;
        ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
        ctx.fillText(st.label, sx + sCellW / 2, sy + sCellH * 0.3, sCellW - 8);
        ctx.font = st.isText
          ? `900 ${tiny ? 12 : 14}px ${FONT_SANS}`
          : `900 ${tiny ? 13.5 : 16}px ${FONT_DISPLAY}`;
        if (st.isCoin) {
          drawCoinText(ctx, st.value, sx + sCellW / 2, sy + sCellH * 0.7, tiny ? 5.2 : 6, st.color, 'center', { maxWidth: sCellW - 8 });
        } else {
          ctx.fillStyle = st.color;
          ctx.fillText(st.value, sx + sCellW / 2, sy + sCellH * 0.7, sCellW - 8);
        }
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
        drawWeaponBadgePill(
          ctx,
          w.weaponId,
          w.rarity,
          txt,
          rightX,
          ry,
          rightW,
          wPillH,
          tiny ? 10.5 : 11.5,
          time,
          `${rar.color}18`
        );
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
      const modeTag = formatModeTag(run.difficulty, run.mapComplexity);
      ctx.font = `700 12px ${FONT_SANS}`;
      ctx.fillStyle = accent;
      ctx.fillText(
        `星域 ${run.sectorIndex + 1} · ${formatStageCode(run.sectorIndex, run.stageIndex)}${modeTag ? ` · ${modeTag}` : ''}`,
        padX + 82,
        cardY + 46,
        innerW - 94
      );

      const relicTotal = Object.values(run.relicCounts).reduce((a, b) => a + b, 0);
      const styleSum = getRunStyleSummary(run);
      const statItems = [
        { label: '通过关卡', value: `${run.stagesCleared}`, color: '#5cf2ff', isCoin: false, isText: false },
        { label: '击退敌人', value: `${run.totalKills}`, color: '#ff6b81', isCoin: false, isText: false },
        { label: '结余金币', value: `${run.diamonds}`, color: '#ffd166', isCoin: true, isText: false },
        { label: '觉醒天赋', value: `${relicTotal}`, color: '#a29bfe', isCoin: false, isText: false },
        { label: '最高星轨评价', value: styleSum.rankLabel, color: styleSum.rankColor, isCoin: false, isText: styleSum.hasRank },
        { label: 'S级保持时长', value: styleSum.sTimeLabel, color: styleSum.sTimeColor, isCoin: false, isText: false },
      ];
      const statsTopY = cardY + (cardH < 410 ? 80 : 86);
      const sGap = cardH < 360 ? 6 : 7;
      const sW = Math.floor((innerW - 28 - sGap) / 2);
      const sH = clamp(Math.floor((cardH - 234) / 3), 38, 52);
      const tightTiles = sH <= 44;
      for (let i = 0; i < statItems.length; i++) {
        const st = statItems[i];
        const sx = padX + 14 + (i % 2) * (sW + sGap);
        const sy = statsTopY + Math.floor(i / 2) * (sH + sGap);
        drawPanel(ctx, sx, sy, sW, sH, 10, 'rgba(255, 255, 255, 0.06)', st.color, 1.3, false);
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = `700 ${tightTiles ? 10 : 11}px ${FONT_SANS}`;
        ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
        ctx.fillText(st.label, sx + sW / 2, sy + sH * 0.3, sW - 10);
        ctx.font = st.isText
          ? `900 ${tightTiles ? 13.5 : 15}px ${FONT_SANS}`
          : `900 ${tightTiles ? 15.5 : 17.5}px ${FONT_DISPLAY}`;
        if (st.isCoin) {
          drawCoinText(ctx, st.value, sx + sW / 2, sy + sH * 0.7, tightTiles ? 5.6 : 6.4, st.color, 'center', { maxWidth: sW - 10 });
        } else {
          ctx.fillStyle = st.color;
          ctx.fillText(st.value, sx + sW / 2, sy + sH * 0.7, sW - 10);
        }
      }

      let wy = statsTopY + 3 * sH + 2 * sGap + (tightTiles ? 10 : 12);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.font = `800 12px ${FONT_SANS}`;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
      ctx.fillText('携带武器', padX + 14, wy);
      wy += tightTiles ? 18 : 19;
      const wPillH = tightTiles ? 24 : 25;
      for (const w of run.weapons.slice(0, 2)) {
        const wd = getWeaponDef(w.weaponId);
        const rar = RARITY_META[w.rarity];
        drawWeaponBadgePill(
          ctx,
          w.weaponId,
          w.rarity,
          `${wd.name} (${rar.label})`,
          padX + 14,
          wy,
          innerW - 28,
          wPillH,
          12,
          time,
          `${rar.color}18`
        );
        wy += wPillH + 5;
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

    const modeTag = formatModeTag(run.difficulty, run.mapComplexity);
    ctx.font = `700 13px ${FONT_SANS}`;
    ctx.fillStyle = accent;
    ctx.fillText(
      `第 ${run.sectorIndex + 1} 星域 ${formatStageCode(run.sectorIndex, run.stageIndex)} · ${getBiomePalette(run.sectorIndex).name}${modeTag ? ` · ${modeTag}` : ''}`,
      cardX + 138,
      cardY + 66,
      cardW - 156
    );

    const relicTotal = Object.values(run.relicCounts).reduce((a, b) => a + b, 0);
    const styleSum = getRunStyleSummary(run);
    const statItems = [
      { label: '通过关卡', value: `${run.stagesCleared}`, color: '#5cf2ff', isCoin: false, isText: false },
      { label: '击退敌人', value: `${run.totalKills}`, color: '#ff6b81', isCoin: false, isText: false },
      { label: '结余金币', value: `${run.diamonds}`, color: '#ffd166', isCoin: true, isText: false },
      { label: '觉醒天赋', value: `${relicTotal}`, color: '#a29bfe', isCoin: false, isText: false },
      { label: '最高星轨评价', value: styleSum.rankLabel, color: styleSum.rankColor, isCoin: false, isText: styleSum.hasRank },
      { label: 'S级保持时长', value: styleSum.sTimeLabel, color: styleSum.sTimeColor, isCoin: false, isText: false },
    ];

    const statGap = 8;
    const statW = (cardW - 48 - statGap * (statItems.length - 1)) / statItems.length;
    for (let i = 0; i < statItems.length; i++) {
      const st = statItems[i];
      const sx = cardX + 24 + i * (statW + statGap);
      const sy = cardY + 120;
      drawPanel(ctx, sx, sy, statW, 66, 12, 'rgba(255, 255, 255, 0.06)', st.color, 1.4, false);
      ctx.font = `700 10.5px ${FONT_SANS}`;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText(st.label, sx + statW / 2, sy + 12, statW - 8);
      ctx.font = st.isText ? `900 14.5px ${FONT_SANS}` : `900 19px ${FONT_DISPLAY}`;
      ctx.textBaseline = 'middle';
      if (st.isCoin) {
        drawCoinText(ctx, st.value, sx + statW / 2, sy + 44, 6.8, st.color, 'center', { maxWidth: statW - 10 });
      } else {
        ctx.fillStyle = st.color;
        ctx.fillText(st.value, sx + statW / 2, sy + 44, statW - 10);
      }
    }

    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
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
      const pw = Math.min(cardW / 2 - 26, ctx.measureText(txt).width + 42);
      drawWeaponBadgePill(
        ctx,
        w.weaponId,
        w.rarity,
        txt,
        wx,
        cardY + 225,
        pw,
        28,
        12,
        time,
        'rgba(255, 255, 255, 0.08)'
      );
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
// Screen 9: FORGE (Cosmic Forge — Fusion, Dismantle Offhand, Escalating Gacha)
// ============================================================================

function renderForgeScreen(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  run: RunState,
  ui: UiState,
  time: number
): void {
  const { portrait, mobile, tiny, showKeyHints } = getViewportMode(width, height, ui);
  const pulse = 0.5 + 0.5 * Math.sin(time * 4.2);

  // Translucent molten-gold & cosmic violet scrim over live stage world
  ctx.save();
  const scrim = ctx.createRadialGradient(
    width * 0.5,
    height * 0.45,
    Math.min(width, height) * 0.08,
    width * 0.5,
    height * 0.5,
    Math.max(width, height) * 0.8
  );
  scrim.addColorStop(0, 'rgba(48, 22, 18, 0.86)');
  scrim.addColorStop(0.55, 'rgba(20, 10, 34, 0.93)');
  scrim.addColorStop(1, 'rgba(9, 4, 18, 0.97)');
  ctx.fillStyle = scrim;
  ctx.fillRect(0, 0, width, height);

  // Subtle rotating cosmic forge ring
  ctx.save();
  ctx.translate(width * 0.5, height * 0.52);
  ctx.rotate(time * 0.16);
  ctx.strokeStyle = 'rgba(255, 159, 67, 0.16)';
  ctx.lineWidth = 2;
  ctx.setLineDash([12, 10]);
  ctx.beginPath();
  ctx.arc(0, 0, Math.min(width, height) * 0.44, 0, Math.PI * 2);
  ctx.stroke();
  ctx.rotate(-time * 0.28);
  ctx.strokeStyle = 'rgba(255, 209, 102, 0.14)';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([6, 8]);
  ctx.beginPath();
  ctx.arc(0, 0, Math.min(width, height) * 0.34, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
  ctx.restore();

  const margin = mobile ? 8 : 20;
  const cx = width / 2;

  const activeIdx = clamp(run.activeWeaponIdx, 0, Math.max(0, run.weapons.length - 1));
  const activeWeapon: WeaponInstance | undefined = run.weapons[activeIdx] ?? run.weapons[0];
  const offhandIdx = run.weapons.length >= 2 ? (activeIdx === 0 ? 1 : 0) : -1;
  const offhandWeapon: WeaponInstance | null = offhandIdx >= 0 ? (run.weapons[offhandIdx] ?? null) : null;

  const forgeMode = ui.activeForgeMode ?? 'reforge';
  const matchedRecipe = findMatchingFusionRecipe(run.weapons);
  const reforgeCount = run.forgeGachaCount ?? 0;
  const reforgeCost = getForgeReforgeCost(reforgeCount);
  const nextReforgeCost = getForgeReforgeCost(reforgeCount + 1);
  const canAffordReforge = Boolean(activeWeapon && run.diamonds >= reforgeCost);

  // Top-right Leave Forge button (`forge:leave`)
  const leaveW = mobile ? (tiny ? 86 : 98) : 124;
  const leaveH = mobile ? (tiny ? 28 : 32) : 38;
  const leaveX = width - margin - leaveW;
  const leaveY = mobile ? 6 : 14;
  const leaveHov = ui.hoveredId === 'forge:leave';
  pushRect(ui, { id: 'forge:leave', x: leaveX, y: leaveY, w: leaveW, h: leaveH });
  drawPill(
    ctx,
    leaveX,
    leaveY,
    leaveW,
    leaveH,
    leaveHov ? '#2ed573' : 'rgba(46, 213, 115, 0.2)',
    leaveHov ? '#ffffff' : '#2ed573',
    leaveHov ? 2.2 : 1.5
  );
  ctx.font = `900 ${mobile ? (tiny ? 11 : 12) : 13.5}px ${FONT_SANS}`;
  ctx.fillStyle = leaveHov ? '#140c24' : '#d8ffec';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('离开锻造炉', leaveX + leaveW / 2, leaveY + leaveH / 2 + 0.5, leaveW - 10);

  // Top Header Bar (Title + Gold Coin Pill + Held Weapons summary)
  const topBarY = leaveY;
  const topBarH = leaveH;
  const topBarW = Math.max(160, leaveX - margin - (mobile ? 6 : 12));
  drawPanel(
    ctx,
    margin,
    topBarY,
    topBarW,
    topBarH,
    mobile ? 11 : 14,
    'rgba(24, 12, 34, 0.94)',
    '#ff9f43',
    1.7,
    false
  );

  const headMidY = topBarY + topBarH / 2;
  let hx = margin + (mobile ? 10 : 16);
  ctx.font = `900 ${mobile ? (tiny ? 12.5 : 14.5) : 18}px ${FONT_SANS}`;
  ctx.fillStyle = '#ffd166';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  const forgeTitle =
    forgeMode === 'fuse'
      ? '⚒ 融合炉'
      : forgeMode === 'dismantle'
        ? '⚒ 拆解炉'
        : '⚒ 重铸炉';
  ctx.fillText(forgeTitle, hx, headMidY + 0.5);
  hx += ctx.measureText(forgeTitle).width + (mobile ? 8 : 14);

  const coinR = mobile ? 5.2 : 6.6;
  const goldStr = `${run.diamonds}`;
  ctx.font = `900 ${mobile ? (tiny ? 11 : 12.5) : 14}px ${FONT_DISPLAY}`;
  const goldW = Math.max(mobile ? 46 : 58, ctx.measureText(goldStr).width + coinR * 2 + 18);
  const gPillH = mobile ? 20 : 26;
  drawPill(ctx, hx, headMidY - gPillH / 2, goldW, gPillH, 'rgba(255, 209, 102, 0.18)', '#ffd166', 1.2);
  drawCoinText(ctx, goldStr, hx + goldW / 2, headMidY, coinR, '#ffeaa7', 'center');
  hx += goldW + (mobile ? 8 : 14);

  // Quick Swap Main/Off-Hand weapon button when player holds 2 weapons
  let headRightLimit = margin + topBarW - (mobile ? 8 : 14);
  if (run.weapons.length >= 2) {
    const swapW = mobile ? (tiny ? 76 : 86) : 108;
    const swapH = gPillH;
    const swapX = headRightLimit - swapW;
    const swapY = headMidY - swapH / 2;
    const swapHov = ui.hoveredId === 'forge:swap';
    pushRect(ui, { id: 'forge:swap', x: swapX, y: swapY, w: swapW, h: swapH });
    drawPill(
      ctx,
      swapX,
      swapY,
      swapW,
      swapH,
      swapHov ? '#5cf2ff' : 'rgba(92, 242, 255, 0.16)',
      swapHov ? '#ffffff' : '#5cf2ff',
      1.2
    );
    ctx.font = `800 ${mobile ? 9.5 : 11.5}px ${FONT_SANS}`;
    ctx.fillStyle = swapHov ? '#140c24' : '#d8f9ff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('⇄ 切主副手', swapX + swapW / 2, swapY + swapH / 2 + 0.5, swapW - 6);
    headRightLimit = swapX - (mobile ? 6 : 12);
  }

  if (!portrait && headRightLimit - hx >= 90 && activeWeapon) {
    const actName = getWeaponDef(activeWeapon.weaponId).name;
    const offName = offhandWeapon ? getWeaponDef(offhandWeapon.weaponId).name : '空槽';
    ctx.font = `800 ${mobile ? (tiny ? 9.5 : 10.5) : 12.5}px ${FONT_SANS}`;
    ctx.fillStyle = '#dfe6ff';
    ctx.textAlign = 'left';
    ctx.fillText(`主手:${actName}  ·  副手:${offName}`, hx, headMidY + 0.5, headRightLimit - hx);
  }

  let bodyTopY = topBarY + topBarH + (mobile ? 6 : 12);

  // Optional Forge Feedback Banner (`ui.forgeFeedback`)
  if (ui.forgeFeedback) {
    const fbH = mobile ? (tiny ? 22 : 26) : 32;
    const fbW = Math.min(width - margin * 2, mobile ? 520 : 720);
    const fbX = Math.floor(cx - fbW / 2);
    drawPill(ctx, fbX, bodyTopY, fbW, fbH, 'rgba(255, 209, 102, 0.2)', '#ffd166', 1.5);
    ctx.font = `900 ${mobile ? (tiny ? 10.5 : 11.5) : 13.5}px ${FONT_SANS}`;
    ctx.fillStyle = '#fff5cc';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`✦ ${ui.forgeFeedback}`, cx, bodyTopY + fbH / 2 + 0.5, fbW - 20);
    bodyTopY += fbH + (mobile ? 6 : 12);
  }

  // Helper to draw a crisp weapon icon pedestal
  const drawMiniWeaponPedestal = (
    wId: WeaponId,
    rarity: WeaponRarity,
    px: number,
    py: number,
    sz: number,
    glow = false
  ) => {
    const rar = RARITY_META[rarity];
    const mCx = px + sz / 2;
    const mCy = py + sz / 2;
    ctx.save();
    if (glow) {
      const g = ctx.createRadialGradient(mCx, mCy, sz * 0.1, mCx, mCy, sz * 0.65);
      g.addColorStop(0, `${rar.color}55`);
      g.addColorStop(1, 'rgba(20, 12, 36, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(mCx, mCy, sz * 0.65, 0, Math.PI * 2);
      ctx.fill();
    }
    roundRectPath(ctx, px, py, sz, sz, Math.max(6, Math.round(sz * 0.22)));
    ctx.fillStyle = 'rgba(14, 8, 28, 0.9)';
    ctx.fill();
    ctx.strokeStyle = rar.color;
    ctx.lineWidth = glow ? 2 : 1.4;
    ctx.stroke();
    drawWeaponIcon(ctx, wId, rarity, mCx, mCy, sz * 0.82, time);
    ctx.restore();
  };

  // =========================================================================
  // Card 1: 武器融合 (`forge:fuse`)
  // =========================================================================
  const drawFusionCard = (x: number, y: number, w: number, h: number, compactCard: boolean) => {
    const isMatched = matchedRecipe !== null;
    const accent = isMatched ? '#ffd166' : '#c77dff';
    drawPanel(
      ctx,
      x,
      y,
      w,
      h,
      compactCard ? 12 : 18,
      isMatched ? 'rgba(38, 22, 16, 0.95)' : 'rgba(20, 12, 36, 0.92)',
      isMatched ? '#ffd166' : 'rgba(199, 125, 255, 0.55)',
      isMatched ? 2.4 + pulse * 0.4 : 1.6,
      isMatched
    );

    const pad = compactCard ? (tiny ? 8 : 10) : 18;
    const innerW = w - pad * 2;
    const ix = x + pad;
    const ctaH = compactCard ? (tiny ? 30 : 34) : 46;
    const ctaY = y + h - pad - ctaH;

    // Header tag + title
    const tagH = compactCard ? 17 : 22;
    const tagW = Math.min(innerW, compactCard ? 74 : 96);
    drawPill(ctx, ix, y + pad, tagW, tagH, `${accent}26`, accent, 1.1);
    ctx.font = `900 ${compactCard ? 9.5 : 11}px ${FONT_SANS}`;
    ctx.fillStyle = accent;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(isMatched ? '✦ 可融合神武' : '隐藏融合配方', ix + tagW / 2, y + pad + tagH / 2 + 0.5, tagW - 6);

    const titleY = y + pad + tagH + (compactCard ? 13 : 20);
    ctx.font = `900 ${compactCard ? (tiny ? 13.5 : 15) : 19}px ${FONT_SANS}`;
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'left';
    ctx.fillText('武器融合', ix, titleY, innerW);

    const bodyTop = titleY + (compactCard ? 12 : 18);
    const bodyLimit = ctaY - (compactCard ? 6 : 12);

    ctx.save();
    roundRectPath(ctx, x + 2, bodyTop, w - 4, Math.max(10, bodyLimit - bodyTop), 8);
    ctx.clip();

    if (isMatched && matchedRecipe) {
      const defA = getWeaponDef(matchedRecipe.ingredientA);
      const defB = getWeaponDef(matchedRecipe.ingredientB);
      const defRes = getWeaponDef(matchedRecipe.result);

      const iconSz = compactCard
        ? clamp(Math.floor(Math.min((innerW - 38) / 3, (bodyLimit - bodyTop) * 0.45)), 26, 40)
        : clamp(Math.floor((innerW - 56) / 3), 48, 66);
      const symW = compactCard ? 14 : 22;
      const rowW = iconSz * 3 + symW * 2;
      const rowX = x + Math.floor((w - rowW) / 2);
      const iconY = bodyTop + (compactCard ? 4 : 10);

      drawMiniWeaponPedestal(defA.id, defA.rarity, rowX, iconY, iconSz, false);
      ctx.font = `900 ${compactCard ? 13 : 18}px ${FONT_SANS}`;
      ctx.fillStyle = '#ffd166';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('+', rowX + iconSz + symW / 2, iconY + iconSz / 2);

      const xB = rowX + iconSz + symW;
      drawMiniWeaponPedestal(defB.id, defB.rarity, xB, iconY, iconSz, false);
      ctx.fillStyle = '#5cf2ff';
      ctx.fillText('→', xB + iconSz + symW / 2, iconY + iconSz / 2);

      const xR = xB + iconSz + symW;
      drawMiniWeaponPedestal(defRes.id, defRes.rarity, xR, iconY, iconSz, true);

      // Result weapon name + desc
      let ty = iconY + iconSz + (compactCard ? 8 : 16);
      ctx.font = `900 ${compactCard ? (tiny ? 12 : 13.5) : 17}px ${FONT_SANS}`;
      ctx.fillStyle = '#ffd166';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText(`★ ${defRes.name}（传说融合）`, x + w / 2, ty, innerW);
      ty += compactCard ? 16 : 24;

      if (ty + 12 <= bodyLimit) {
        ctx.font = `700 ${compactCard ? (tiny ? 9.5 : 10.5) : 12.5}px ${FONT_SANS}`;
        ctx.fillStyle = '#fff5cc';
        const lh = compactCard ? 13 : 18;
        const maxL = Math.max(1, Math.min(3, Math.floor((bodyLimit - ty) / lh)));
        drawWrappedText(ctx, defRes.desc, ix, ty, innerW, lh, 'left', maxL);
      }
    } else {
      // Collect fusion hints matching player's currently held weapons first, then sample recipes
      const heldHints: WeaponFusionRecipe[] = [];
      const seen = new Set<string>();
      for (const inst of run.weapons) {
        for (const r of getFusionHintsForWeapon(inst.weaponId)) {
          if (!seen.has(r.id)) {
            seen.add(r.id);
            heldHints.push(r);
          }
        }
      }
      const list = heldHints.length > 0 ? heldHints : WEAPON_FUSION_RECIPES.slice(0, 3);
      const subHeader = heldHints.length > 0 ? '当前武器可参与以下融合：' : '部分隐藏传说融合配方预览：';

      let ty = bodyTop + 2;
      ctx.font = `800 ${compactCard ? (tiny ? 9.5 : 10.5) : 12.5}px ${FONT_SANS}`;
      ctx.fillStyle = heldHints.length > 0 ? '#ffeaa7' : '#d6c8f5';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(subHeader, ix, ty, innerW);
      ty += compactCard ? 15 : 22;

      const rowH = compactCard ? (tiny ? 24 : 28) : 44;
      const rowGap = compactCard ? 4 : 8;
      for (const r of list) {
        if (ty + rowH > bodyLimit) break;
        const nA = getWeaponDef(r.ingredientA).name;
        const nB = getWeaponDef(r.ingredientB).name;
        const hasA = run.weapons.some((inst) => inst.weaponId === r.ingredientA);
        const hasB = run.weapons.some((inst) => inst.weaponId === r.ingredientB);

        roundRectPath(ctx, ix, ty, innerW, rowH, compactCard ? 7 : 10);
        ctx.fillStyle = hasA || hasB ? 'rgba(255, 209, 102, 0.12)' : 'rgba(255, 255, 255, 0.05)';
        ctx.fill();
        ctx.strokeStyle = hasA || hasB ? 'rgba(255, 209, 102, 0.5)' : 'rgba(255, 255, 255, 0.14)';
        ctx.lineWidth = 1;
        ctx.stroke();

        const resDef = getWeaponDef(r.result);
        const miniSz = Math.min(rowH - 6, compactCard ? 18 : 28);
        drawWeaponIcon(ctx, resDef.id, resDef.rarity, ix + 6 + miniSz / 2, ty + rowH / 2, miniSz, time);

        const tx = ix + miniSz + 11;
        const tw = Math.max(40, ix + innerW - tx - 6);
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        if (compactCard && rowH < 32) {
          ctx.font = `800 ${tiny ? 9 : 10}px ${FONT_SANS}`;
          ctx.fillStyle = '#ffeaa7';
          ctx.fillText(`${nA}+${nB} → ${r.name}`, tx, ty + rowH / 2 + 0.5, tw);
        } else {
          ctx.font = `900 ${compactCard ? 10 : 12.5}px ${FONT_SANS}`;
          ctx.fillStyle = '#ffd166';
          ctx.fillText(r.name, tx, ty + rowH * 0.34, tw);
          ctx.font = `700 ${compactCard ? 9 : 11}px ${FONT_SANS}`;
          ctx.fillStyle = '#e6e0f8';
          ctx.fillText(`${nA} + ${nB}`, tx, ty + rowH * 0.72, tw);
        }
        ty += rowH + rowGap;
      }
    }
    ctx.restore();

    // Bottom CTA
    if (isMatched) {
      pushRect(ui, { id: 'forge:fuse', x: ix, y: ctaY, w: innerW, h: ctaH });
      const hov = ui.hoveredId === 'forge:fuse';
      ctx.save();
      const grad = ctx.createLinearGradient(ix, ctaY, ix + innerW, ctaY + ctaH);
      if (hov) {
        grad.addColorStop(0, '#ffffff');
        grad.addColorStop(1, '#fff3bf');
      } else {
        grad.addColorStop(0, '#ffd166');
        grad.addColorStop(1, '#ff9f43');
      }
      ctx.shadowColor = 'rgba(255, 209, 102, 0.55)';
      ctx.shadowBlur = hov ? 16 : 10;
      roundRectPath(ctx, ix, ctaY, innerW, ctaH, ctaH / 2);
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = hov ? 2.4 : 1.7;
      ctx.stroke();
      ctx.restore();

      ctx.font = `900 ${compactCard ? (tiny ? 12 : 13.5) : 16}px ${FONT_SANS}`;
      ctx.fillStyle = '#140c24';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('✦ 立即融合', ix + innerW / 2, ctaY + ctaH / 2 + 0.5, innerW - 12);
    } else {
      drawPanel(ctx, ix, ctaY, innerW, ctaH, ctaH / 2, 'rgba(255, 255, 255, 0.05)', 'rgba(255, 255, 255, 0.16)', 1.2, false);
      ctx.font = `800 ${compactCard ? (tiny ? 10 : 11) : 13}px ${FONT_SANS}`;
      ctx.fillStyle = 'rgba(220, 214, 244, 0.55)';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('集齐配方双武器可融合', ix + innerW / 2, ctaY + ctaH / 2 + 0.5, innerW - 12);
    }
  };

  // =========================================================================
  // Card 2: 拆解副手取星核模组 (`forge:dismantle`)
  // =========================================================================
  const drawDismantleCard = (x: number, y: number, w: number, h: number, compactCard: boolean) => {
    const canDismantle = run.weapons.length >= 2 && offhandWeapon !== null && activeWeapon !== undefined;
    const accent = '#5cf2ff';
    drawPanel(
      ctx,
      x,
      y,
      w,
      h,
      compactCard ? 12 : 18,
      canDismantle ? 'rgba(16, 22, 42, 0.94)' : 'rgba(18, 12, 32, 0.86)',
      canDismantle ? accent : 'rgba(255, 255, 255, 0.2)',
      canDismantle ? 2 : 1.4,
      canDismantle
    );

    const pad = compactCard ? (tiny ? 8 : 10) : 18;
    const innerW = w - pad * 2;
    const ix = x + pad;
    const ctaH = compactCard ? (tiny ? 30 : 34) : 46;
    const ctaY = y + h - pad - ctaH;

    const tagH = compactCard ? 17 : 22;
    const tagW = Math.min(innerW, compactCard ? 66 : 86);
    drawPill(ctx, ix, y + pad, tagW, tagH, `${accent}24`, accent, 1.1);
    ctx.font = `900 ${compactCard ? 9.5 : 11}px ${FONT_SANS}`;
    ctx.fillStyle = accent;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('免费提炼', ix + tagW / 2, y + pad + tagH / 2 + 0.5, tagW - 6);

    const titleY = y + pad + tagH + (compactCard ? 13 : 20);
    ctx.font = `900 ${compactCard ? (tiny ? 13.5 : 15) : 19}px ${FONT_SANS}`;
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'left';
    ctx.fillText('拆解副手取星核', ix, titleY, innerW);

    const bodyTop = titleY + (compactCard ? 12 : 18);
    const bodyLimit = ctaY - (compactCard ? 6 : 12);

    ctx.save();
    roundRectPath(ctx, x + 2, bodyTop, w - 4, Math.max(10, bodyLimit - bodyTop), 8);
    ctx.clip();

    if (canDismantle && offhandWeapon && activeWeapon) {
      const offDef = getWeaponDef(offhandWeapon.weaponId);
      const actDef = getWeaponDef(activeWeapon.weaponId);
      const iconSz = compactCard
        ? clamp(Math.floor(Math.min((innerW - 32) / 2.6, (bodyLimit - bodyTop) * 0.44)), 28, 42)
        : 60;
      const arrowW = compactCard ? 28 : 42;
      const rowW = iconSz * 2 + arrowW;
      const rowX = x + Math.floor((w - rowW) / 2);
      const iconY = bodyTop + (compactCard ? 4 : 12);

      // Left: off-hand weapon to be dismantled
      drawMiniWeaponPedestal(offDef.id, offhandWeapon.rarity, rowX, iconY, iconSz, false);
      ctx.font = `900 ${compactCard ? 15 : 22}px ${FONT_SANS}`;
      ctx.fillStyle = '#5cf2ff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('➔', rowX + iconSz + arrowW / 2, iconY + iconSz / 2);

      // Right: Star Core Mod orb
      const modCx = rowX + iconSz + arrowW + iconSz / 2;
      const modCy = iconY + iconSz / 2;
      ctx.save();
      ctx.beginPath();
      ctx.arc(modCx, modCy, iconSz * 0.48, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(92, 242, 255, 0.2)';
      ctx.fill();
      ctx.strokeStyle = '#5cf2ff';
      ctx.lineWidth = 2;
      ctx.stroke();
      drawStarIcon(ctx, modCx, modCy, iconSz * 0.28, iconSz * 0.13, 4, '#ffd166');
      ctx.restore();

      let ty = iconY + iconSz + (compactCard ? 8 : 16);
      ctx.font = `800 ${compactCard ? (tiny ? 10 : 11) : 13.5}px ${FONT_SANS}`;
      ctx.fillStyle = '#ff9eb5';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText(`拆解副手：${offDef.name}`, x + w / 2, ty, innerW);
      ty += compactCard ? 15 : 22;

      if (ty + 12 <= bodyLimit) {
        ctx.font = `800 ${compactCard ? (tiny ? 10 : 11) : 13.5}px ${FONT_SANS}`;
        ctx.fillStyle = '#9ceeff';
        ctx.fillText(`装配主手：${actDef.name} (${activeWeapon.mods.length}/2 星核)`, x + w / 2, ty, innerW);
        ty += compactCard ? 15 : 22;
      }

      if (ty + 12 <= bodyLimit) {
        ctx.font = `700 ${compactCard ? (tiny ? 9.5 : 10.5) : 12}px ${FONT_SANS}`;
        ctx.fillStyle = 'rgba(225, 236, 255, 0.78)';
        const lh = compactCard ? 13 : 18;
        drawWrappedText(ctx, '销毁副手武器，立刻为主手镶嵌 1 颗随机星核模组', ix, ty, innerW, lh, 'center', 2);
      }
    } else {
      const midY = bodyTop + (bodyLimit - bodyTop) * 0.46;
      ctx.font = `900 ${compactCard ? 12 : 15}px ${FONT_SANS}`;
      ctx.fillStyle = 'rgba(255, 184, 198, 0.85)';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('仅持有 1 把武器', x + w / 2, midY - (compactCard ? 9 : 14), innerW);
      ctx.font = `700 ${compactCard ? 10 : 12.5}px ${FONT_SANS}`;
      ctx.fillStyle = 'rgba(210, 220, 245, 0.65)';
      ctx.fillText('需持有 2 把武器才可拆解副手', x + w / 2, midY + (compactCard ? 9 : 14), innerW);
    }
    ctx.restore();

    if (canDismantle) {
      pushRect(ui, { id: 'forge:dismantle', x: ix, y: ctaY, w: innerW, h: ctaH });
      const hov = ui.hoveredId === 'forge:dismantle';
      drawPanel(
        ctx,
        ix,
        ctaY,
        innerW,
        ctaH,
        ctaH / 2,
        hov ? '#ffffff' : accent,
        '#ffffff',
        hov ? 2.4 : 1.7,
        true
      );
      ctx.font = `900 ${compactCard ? (tiny ? 10.5 : 11.5) : 13.5}px ${FONT_SANS}`;
      ctx.fillStyle = '#140c24';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(
        compactCard && innerW < 185 ? '拆解副手 → +1星核' : '拆解副手 → 提取 1 颗星核模组',
        ix + innerW / 2,
        ctaY + ctaH / 2 + 0.5,
        innerW - 10
      );
    } else {
      drawPanel(ctx, ix, ctaY, innerW, ctaH, ctaH / 2, 'rgba(255, 255, 255, 0.05)', 'rgba(255, 255, 255, 0.16)', 1.2, false);
      ctx.font = `800 ${compactCard ? (tiny ? 10 : 11) : 13}px ${FONT_SANS}`;
      ctx.fillStyle = 'rgba(220, 214, 244, 0.48)';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('需持有 2 把武器', ix + innerW / 2, ctaY + ctaH / 2 + 0.5, innerW - 10);
    }
  };

  // =========================================================================
  // Card 3: 武器重铸 (`forge:reforge`)
  // =========================================================================
  const drawReforgeCard = (x: number, y: number, w: number, h: number, compactCard: boolean) => {
    const accent = '#ff9f43';
    drawPanel(
      ctx,
      x,
      y,
      w,
      h,
      compactCard ? 12 : 18,
      'rgba(28, 14, 38, 0.94)',
      canAffordReforge ? accent : 'rgba(255, 107, 129, 0.45)',
      canAffordReforge ? 2 : 1.5,
      canAffordReforge
    );

    const pad = compactCard ? (tiny ? 10 : 12) : 22;
    const innerW = w - pad * 2;
    const ix = x + pad;
    const ctaH = compactCard ? (tiny ? 32 : 36) : 48;
    const ctaY = y + h - pad - ctaH;

    const tagH = compactCard ? 17 : 22;
    const tagW = Math.min(innerW, compactCard ? 74 : 94);
    drawPill(ctx, ix, y + pad, tagW, tagH, `${accent}26`, accent, 1.1);
    ctx.font = `900 ${compactCard ? 9.5 : 11}px ${FONT_SANS}`;
    ctx.fillStyle = accent;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('随机锻造', ix + tagW / 2, y + pad + tagH / 2 + 0.5, tagW - 6);

    const titleY = y + pad + tagH + (compactCard ? 14 : 22);
    ctx.font = `900 ${compactCard ? (tiny ? 14.5 : 16.5) : 21}px ${FONT_SANS}`;
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'left';
    ctx.fillText('武器重铸', ix, titleY, innerW);

    const bodyTop = titleY + (compactCard ? 12 : 18);
    const bodyLimit = ctaY - (compactCard ? 8 : 14);

    ctx.save();
    roundRectPath(ctx, x + 2, bodyTop, w - 4, Math.max(10, bodyLimit - bodyTop), 8);
    ctx.clip();

    if (activeWeapon) {
      const actDef = getWeaponDef(activeWeapon.weaponId);
      const actRar = RARITY_META[activeWeapon.rarity];
      const iconSz = compactCard
        ? clamp(Math.floor(Math.min((innerW - 36) / 2.6, (bodyLimit - bodyTop) * 0.46)), 32, 48)
        : 66;
      const arrowW = compactCard ? 32 : 48;
      const rowW = iconSz * 2 + arrowW;
      const rowX = x + Math.floor((w - rowW) / 2);
      const iconY = bodyTop + (compactCard ? 6 : 16);

      // Left: current active weapon
      drawMiniWeaponPedestal(actDef.id, activeWeapon.rarity, rowX, iconY, iconSz, false);
      ctx.font = `900 ${compactCard ? 16 : 24}px ${FONT_SANS}`;
      ctx.fillStyle = '#ffd166';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('➔', rowX + iconSz + arrowW / 2, iconY + iconSz / 2);

      // Right: Mystery weapon box
      const boxX = rowX + iconSz + arrowW;
      roundRectPath(ctx, boxX, iconY, iconSz, iconSz, Math.max(6, Math.round(iconSz * 0.22)));
      ctx.fillStyle = 'rgba(255, 159, 67, 0.16)';
      ctx.fill();
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = 1.8;
      ctx.stroke();
      ctx.font = `900 ${Math.round(iconSz * 0.48)}px ${FONT_DISPLAY}`;
      ctx.fillStyle = '#ffd166';
      ctx.fillText('?', boxX + iconSz / 2, iconY + iconSz / 2 + 1);

      let ty = iconY + iconSz + (compactCard ? 10 : 18);
      ctx.font = `800 ${compactCard ? (tiny ? 10.5 : 11.5) : 14}px ${FONT_SANS}`;
      ctx.fillStyle = actRar.color;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText(`当前主手：${actDef.name} (${actRar.label})`, x + w / 2, ty, innerW);
      ty += compactCard ? 16 : 24;

      if (ty + 12 <= bodyLimit) {
        ctx.font = `800 ${compactCard ? (tiny ? 10 : 11) : 13}px ${FONT_SANS}`;
        ctx.fillStyle = '#ffeaa7';
        ctx.fillText(
          `本次 ${reforgeCost} 金币 · 下次 ${nextReforgeCost} 金币`,
          x + w / 2,
          ty,
          innerW
        );
        ty += compactCard ? 16 : 24;
      }

      if (ty + 12 <= bodyLimit) {
        ctx.font = `700 ${compactCard ? (tiny ? 9.5 : 11) : 12.5}px ${FONT_SANS}`;
        ctx.fillStyle = 'rgba(225, 236, 255, 0.8)';
        const lh = compactCard ? 14 : 19;
        drawWrappedText(ctx, '投入当前主手，重铸一把随机新武器', ix, ty, innerW, lh, 'center', 2);
      }
    }
    ctx.restore();

    pushRect(ui, { id: 'forge:reforge', x: ix, y: ctaY, w: innerW, h: ctaH });
    const reforgeHov = ui.hoveredId === 'forge:reforge';
    drawPanel(
      ctx,
      ix,
      ctaY,
      innerW,
      ctaH,
      ctaH / 2,
      !canAffordReforge
        ? 'rgba(255, 71, 87, 0.18)'
        : reforgeHov
          ? '#ffffff'
          : accent,
      !canAffordReforge ? '#ff6b81' : '#ffffff',
      reforgeHov && canAffordReforge ? 2.4 : 1.7,
      canAffordReforge
    );
    ctx.font = `900 ${compactCard ? (tiny ? 12 : 13) : 15.5}px ${FONT_SANS}`;
    drawCoinText(
      ctx,
      `${reforgeCost}`,
      ix + innerW / 2,
      ctaY + ctaH / 2,
      compactCard ? 5.2 : 6.8,
      !canAffordReforge ? '#ff9eb5' : '#140c24',
      'center',
      {
        prefix: canAffordReforge ? '武器重铸' : '金币不足',
        prefixColor: !canAffordReforge ? '#ffb8c4' : '#140c24',
        gap: 6,
        maxWidth: innerW - 16,
      }
    );
  };

  // Layout the single active Forge mode card centered cleanly
  const botReserve = showKeyHints ? 44 : mobile ? 8 : 20;
  const availH = Math.max(160, height - bodyTopY - botReserve);
  const singleCardW = portrait
    ? width - margin * 2
    : mobile
      ? Math.min(width - margin * 2, 460)
      : Math.min(width - 64, 520);
  const singleCardH = mobile ? Math.min(availH, 290) : Math.min(availH, 420);
  const singleCardX = Math.floor(cx - singleCardW / 2);
  const singleCardY = Math.floor(bodyTopY + Math.max(0, (availH - singleCardH) * 0.45));

  if (forgeMode === 'fuse') {
    drawFusionCard(singleCardX, singleCardY, singleCardW, singleCardH, mobile);
  } else if (forgeMode === 'dismantle') {
    drawDismantleCard(singleCardX, singleCardY, singleCardW, singleCardH, mobile);
  } else {
    drawReforgeCard(singleCardX, singleCardY, singleCardW, singleCardH, mobile);
  }

  if (showKeyHints) {
    drawFooterHint(ctx, width, height, '点击执行操作 · Shift/Q 切换主副手 · Esc 离开');
  }
}

// ============================================================================
// Screen 10: CODEX (Starlight Encyclopedia — Weapons, Relics, Enemies, Achievements)
// ============================================================================

function renderCodexScreen(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  ui: UiState,
  time: number
): void {
  const palette = getBiomePalette(0);
  const { portrait, mobile, tiny, showKeyHints } = getViewportMode(width, height, ui);
  drawMenuBackdrop(ctx, width, height, palette, time, 'normal');

  const backRect = drawTopBackPill(ctx, ui, 'codex:back', mobile, '← 返回');
  const muteRect = drawGlobalMutePill(ctx, width, ui, mobile);

  const cx = width / 2;
  const codex: CodexData = ui.codexData ?? getEmptyCodexData();
  const discoveredWeaponSet = new Set<WeaponId>(codex.discoveredWeapons ?? []);
  const discoveredRelicSet = new Set<string>(codex.discoveredRelics ?? []);
  const unlockedAchSet = new Set<string>(codex.unlockedAchievements ?? []);
  const chromaticSet = new Set<string>(codex.unlockedChromaticChars ?? []);

  // Top Header Title cleanly centered between Back and Mute pills
  const topMidY = muteRect.y + muteRect.h / 2;
  const titleAvailW = Math.max(100, muteRect.x - (backRect.x + backRect.w) - 16);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `900 ${mobile ? (tiny ? 15.5 : 18) : 24}px ${FONT_SANS}`;
  ctx.fillStyle = 'rgba(20, 12, 36, 0.7)';
  ctx.fillText('星海图鉴', cx + 2, topMidY + 2, titleAvailW);
  ctx.fillStyle = '#ffffff';
  ctx.fillText('星海图鉴', cx, topMidY + 0.5, titleAvailW);
  ctx.restore();

  const margin = mobile ? 8 : 24;
  const contentW = mobile ? width - margin * 2 : Math.min(width - margin * 2, 1080);
  const contentX = Math.floor(cx - contentW / 2);

  // 4 Tab Pills Row
  const activeTab = ui.codexTab ?? 'weapons';
  const tabY = Math.max(backRect.y + backRect.h, muteRect.y + muteRect.h) + (mobile ? 5 : 12);
  const tabH = mobile ? (tiny ? 24 : 28) : 34;
  const tabGap = mobile ? 5 : 10;
  const tabW = Math.floor((contentW - tabGap * 3) / 4);
  const useShortTabs = tabW < 110;

  const tabs: Array<{
    key: 'weapons' | 'relics' | 'enemies' | 'achievements';
    id: string;
    label: string;
    shortLabel: string;
    accent: string;
  }> = [
    {
      key: 'weapons',
      id: 'codex:tab:weapons',
      label: `武器 (${discoveredWeaponSet.size}/${ALL_WEAPON_IDS.length})`,
      shortLabel: `武器 ${discoveredWeaponSet.size}/${ALL_WEAPON_IDS.length}`,
      accent: '#5cf2ff',
    },
    {
      key: 'relics',
      id: 'codex:tab:relics',
      label: `天赋 (${discoveredRelicSet.size}/${RELICS.length})`,
      shortLabel: `天赋 ${discoveredRelicSet.size}/${RELICS.length}`,
      accent: '#c77dff',
    },
    {
      key: 'enemies',
      id: 'codex:tab:enemies',
      label: '敌怪与战绩',
      shortLabel: '敌怪战绩',
      accent: '#ff9f43',
    },
    {
      key: 'achievements',
      id: 'codex:tab:achievements',
      label: `趣味成就 (${unlockedAchSet.size}/${ACHIEVEMENTS.length})`,
      shortLabel: `成就 ${unlockedAchSet.size}/${ACHIEVEMENTS.length}`,
      accent: '#ffd166',
    },
  ];

  for (let i = 0; i < tabs.length; i++) {
    const t = tabs[i];
    const tx = contentX + i * (tabW + tabGap);
    const tw = i === tabs.length - 1 ? contentX + contentW - tx : tabW;
    const isSel = activeTab === t.key;
    const isHov = ui.hoveredId === t.id;
    pushRect(ui, { id: t.id, x: tx, y: tabY, w: tw, h: tabH });
    drawPill(
      ctx,
      tx,
      tabY,
      tw,
      tabH,
      isSel ? t.accent : isHov ? `${t.accent}2e` : 'rgba(18, 11, 34, 0.88)',
      isSel ? '#ffffff' : isHov ? t.accent : 'rgba(255, 255, 255, 0.22)',
      isSel ? 2 : 1.2
    );
    ctx.font = `900 ${mobile ? (tiny ? 9.5 : 10.5) : 13}px ${FONT_SANS}`;
    ctx.fillStyle = isSel ? '#140c24' : isHov ? '#ffffff' : 'rgba(235, 232, 255, 0.85)';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(useShortTabs ? t.shortLabel : t.label, tx + tw / 2, tabY + tabH / 2 + 0.5, tw - 8);
  }

  // Compute pagination per active tab
  let totalPages = 1;
  let weaponCols = 4;
  let weaponRows = 3;
  let relicCols = 4;
  let relicRows = 4;

  if (activeTab === 'weapons') {
    weaponCols = portrait ? 2 : mobile ? (tiny ? 3 : 4) : 4;
    weaponRows = portrait ? 4 : mobile ? 2 : 3;
    totalPages = Math.max(1, Math.ceil(ALL_WEAPON_IDS.length / (weaponCols * weaponRows)));
  } else if (activeTab === 'relics') {
    relicCols = portrait ? 2 : mobile ? (tiny ? 3 : 4) : 4;
    relicRows = portrait ? 4 : mobile ? 2 : 4;
    totalPages = Math.max(1, Math.ceil(RELICS.length / (relicCols * relicRows)));
  } else if (activeTab === 'enemies') {
    totalPages = mobile ? 2 : 1;
  } else {
    totalPages = 1;
  }

  const page = clamp(ui.codexPage ?? 0, 0, totalPages - 1);
  const botReserve = showKeyHints ? 44 : mobile ? 6 : 16;
  const pagH = totalPages > 1 ? (mobile ? (tiny ? 26 : 30) : 36) : 0;
  const pagY = height - botReserve - pagH;

  const gridTop = tabY + tabH + (mobile ? 6 : 12);
  const gridBottom = totalPages > 1 ? pagY - (mobile ? 6 : 12) : height - botReserve;
  const gridH = Math.max(100, gridBottom - gridTop);

  // =========================================================================
  // TAB 1: WEAPONS (29 total — 24 droppable + 5 hidden fusion legendaries)
  // =========================================================================
  if (activeTab === 'weapons') {
    const pageSize = weaponCols * weaponRows;
    const slice = ALL_WEAPON_IDS.slice(page * pageSize, page * pageSize + pageSize);
    const gapX = mobile ? (tiny ? 5 : 7) : 12;
    const gapY = mobile ? (tiny ? 5 : 7) : 12;
    const cellW = Math.floor((contentW - gapX * (weaponCols - 1)) / weaponCols);
    const cellH = Math.floor((gridH - gapY * (weaponRows - 1)) / weaponRows);

    for (let i = 0; i < slice.length; i++) {
      const wId = slice[i];
      const def = WEAPONS[wId];
      const rar = RARITY_META[def.rarity];
      const discovered = discoveredWeaponSet.has(wId);
      const col = i % weaponCols;
      const row = Math.floor(i / weaponCols);
      const cxCard = contentX + col * (cellW + gapX);
      const cyCard = gridTop + row * (cellH + gapY);

      drawPanel(
        ctx,
        cxCard,
        cyCard,
        cellW,
        cellH,
        mobile ? 9 : 14,
        discovered ? 'rgba(20, 12, 38, 0.94)' : 'rgba(14, 9, 26, 0.72)',
        discovered ? (def.isFusion ? '#ffd166' : rar.color) : 'rgba(255, 255, 255, 0.14)',
        discovered ? (def.isFusion ? 2 : 1.5) : 1.1,
        discovered && Boolean(def.isFusion)
      );

      ctx.save();
      roundRectPath(ctx, cxCard + 1, cyCard + 1, cellW - 2, cellH - 2, mobile ? 8 : 13);
      ctx.clip();

      const pad = mobile ? 6 : 11;
      const iconSz = mobile ? clamp(Math.floor(cellH * 0.42), 24, 34) : clamp(Math.floor(cellH * 0.44), 38, 52);
      const iconX = cxCard + pad;
      const iconY = cyCard + pad;

      if (discovered) {
        roundRectPath(ctx, iconX, iconY, iconSz, iconSz, mobile ? 7 : 10);
        ctx.fillStyle = 'rgba(12, 7, 24, 0.9)';
        ctx.fill();
        ctx.strokeStyle = `${rar.color}aa`;
        ctx.lineWidth = 1.3;
        ctx.stroke();
        drawWeaponIcon(ctx, wId, def.rarity, iconX + iconSz / 2, iconY + iconSz / 2, iconSz * 0.84, time);
      } else {
        roundRectPath(ctx, iconX, iconY, iconSz, iconSz, mobile ? 7 : 10);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.04)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
        ctx.setLineDash([4, 3]);
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.font = `900 ${Math.round(iconSz * 0.46)}px ${FONT_DISPLAY}`;
        ctx.fillStyle = 'rgba(210, 214, 240, 0.35)';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('?', iconX + iconSz / 2, iconY + iconSz / 2 + 1);
      }

      const tx = iconX + iconSz + (mobile ? 6 : 10);
      const tw = Math.max(40, cxCard + cellW - pad - tx);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.font = `900 ${mobile ? (tiny ? 10.5 : 11.5) : 14}px ${FONT_SANS}`;
      ctx.fillStyle = discovered ? '#ffffff' : 'rgba(210, 214, 240, 0.42)';
      ctx.fillText(discovered ? def.name : '???', tx, iconY + 1, tw);

      // Rarity + Fusion badge pill
      const badgeY = iconY + (mobile ? 15 : 21);
      const badgeH = mobile ? 14 : 18;
      const badgeTxt = def.isFusion ? '✦ 融合神武' : `${rar.label} · ${CATEGORY_LABEL[def.category]}`;
      ctx.font = `800 ${mobile ? 8.5 : 10}px ${FONT_SANS}`;
      const bW = Math.min(tw, ctx.measureText(badgeTxt).width + 10);
      drawPill(
        ctx,
        tx,
        badgeY,
        bW,
        badgeH,
        discovered ? (def.isFusion ? 'rgba(255, 209, 102, 0.24)' : `${rar.color}24`) : 'rgba(255, 255, 255, 0.05)',
        discovered ? (def.isFusion ? '#ffd166' : rar.color) : 'rgba(255, 255, 255, 0.2)',
        1
      );
      ctx.fillStyle = discovered ? (def.isFusion ? '#ffeaa7' : rar.color) : 'rgba(205, 210, 235, 0.45)';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(badgeTxt, tx + bW / 2, badgeY + badgeH / 2 + 0.5, bW - 4);

      // Bottom description / fusion recipe line
      const descY = iconY + iconSz + (mobile ? 5 : 9);
      const descAvailH = cyCard + cellH - pad - descY;
      if (descAvailH >= 11) {
        const lh = mobile ? 12 : 16;
        const maxL = Math.max(1, Math.min(2, Math.floor(descAvailH / lh)));
        ctx.font = `700 ${mobile ? (tiny ? 8.8 : 9.5) : 11.5}px ${FONT_SANS}`;
        if (discovered) {
          if (def.isFusion) {
            const recipe = WEAPON_FUSION_RECIPES.find((r) => r.result === wId);
            const recipeLine = recipe
              ? `配方：${WEAPONS[recipe.ingredientA].name} + ${WEAPONS[recipe.ingredientB].name}`
              : def.desc;
            ctx.fillStyle = '#ffeaa7';
            drawWrappedText(ctx, recipeLine, cxCard + pad, descY, cellW - pad * 2, lh, 'left', maxL);
          } else {
            ctx.fillStyle = '#dcd6f2';
            drawWrappedText(ctx, def.desc, cxCard + pad, descY, cellW - pad * 2, lh, 'left', maxL);
          }
        } else {
          ctx.fillStyle = def.isFusion ? 'rgba(255, 209, 102, 0.55)' : 'rgba(186, 194, 224, 0.42)';
          drawWrappedText(
            ctx,
            def.isFusion ? '在星穹锻造炉融合对应双武器解锁' : '在星域冒险中拾取或购买以收录',
            cxCard + pad,
            descY,
            cellW - pad * 2,
            lh,
            'left',
            maxL
          );
        }
      }
      ctx.restore();
    }
  }

  // =========================================================================
  // TAB 2: RELICS / TALENTS (16 total)
  // =========================================================================
  else if (activeTab === 'relics') {
    const pageSize = relicCols * relicRows;
    const slice = RELICS.slice(page * pageSize, page * pageSize + pageSize);
    const gapX = mobile ? (tiny ? 5 : 7) : 12;
    const gapY = mobile ? (tiny ? 5 : 7) : 10;
    const cellW = Math.floor((contentW - gapX * (relicCols - 1)) / relicCols);
    const cellH = Math.floor((gridH - gapY * (relicRows - 1)) / relicRows);

    for (let i = 0; i < slice.length; i++) {
      const rel = slice[i];
      const discovered = discoveredRelicSet.has(rel.id);
      const col = i % relicCols;
      const row = Math.floor(i / relicCols);
      const rx = contentX + col * (cellW + gapX);
      const ry = gridTop + row * (cellH + gapY);

      drawPanel(
        ctx,
        rx,
        ry,
        cellW,
        cellH,
        mobile ? 9 : 13,
        discovered ? 'rgba(22, 13, 42, 0.94)' : 'rgba(14, 9, 26, 0.72)',
        discovered ? rel.color : 'rgba(255, 255, 255, 0.14)',
        discovered ? 1.8 : 1.1,
        discovered
      );

      ctx.save();
      roundRectPath(ctx, rx + 1, ry + 1, cellW - 2, cellH - 2, mobile ? 8 : 12);
      ctx.clip();

      const pad = mobile ? 6 : 10;
      const iconR = mobile ? (tiny ? 12 : 14) : 18;
      const iconCx = rx + pad + iconR;
      const iconCy = ry + pad + iconR;

      ctx.beginPath();
      ctx.arc(iconCx, iconCy, iconR, 0, Math.PI * 2);
      ctx.fillStyle = discovered ? `${rel.color}28` : 'rgba(255, 255, 255, 0.05)';
      ctx.fill();
      ctx.strokeStyle = discovered ? rel.color : 'rgba(255, 255, 255, 0.18)';
      ctx.lineWidth = 1.4;
      ctx.stroke();

      ctx.font = `900 ${Math.round(iconR * 1.05)}px ${FONT_SANS}`;
      ctx.fillStyle = discovered ? '#ffffff' : 'rgba(255, 255, 255, 0.35)';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(rel.icon, iconCx, iconCy + 0.5);

      const tx = iconCx + iconR + (mobile ? 6 : 9);
      const tw = Math.max(40, rx + cellW - pad - tx);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.font = `900 ${mobile ? (tiny ? 10.5 : 11.5) : 13.5}px ${FONT_SANS}`;
      ctx.fillStyle = discovered ? '#ffffff' : 'rgba(210, 214, 240, 0.55)';
      ctx.fillText(rel.name, tx, ry + pad, tw);

      const tagY = ry + pad + (mobile ? 14 : 19);
      const tagH = mobile ? 13 : 16;
      const tagTxt = discovered ? `✓ ${rel.tag}` : rel.tag;
      ctx.font = `800 ${mobile ? 8 : 9.5}px ${FONT_SANS}`;
      const tagW = Math.min(tw, ctx.measureText(tagTxt).width + 10);
      drawPill(
        ctx,
        tx,
        tagY,
        tagW,
        tagH,
        discovered ? `${rel.color}28` : 'rgba(255, 255, 255, 0.05)',
        discovered ? rel.color : 'rgba(255, 255, 255, 0.2)',
        1
      );
      ctx.fillStyle = discovered ? rel.color : 'rgba(200, 204, 230, 0.48)';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(tagTxt, tx + tagW / 2, tagY + tagH / 2 + 0.5, tagW - 4);

      const descY = iconCy + iconR + (mobile ? 5 : 8);
      const descAvailH = ry + cellH - pad - descY;
      if (descAvailH >= 11) {
        const lh = mobile ? 12 : 16;
        const maxL = Math.max(1, Math.min(3, Math.floor(descAvailH / lh)));
        ctx.font = `700 ${mobile ? (tiny ? 8.8 : 9.5) : 11.5}px ${FONT_SANS}`;
        ctx.fillStyle = discovered ? '#ebe5fa' : 'rgba(195, 200, 226, 0.48)';
        drawWrappedText(ctx, rel.desc, rx + pad, descY, cellW - pad * 2, lh, 'left', maxL);
      }
      ctx.restore();
    }
  }

  // =========================================================================
  // TAB 3: ENEMIES & RECORDS (7 Hero Medals + 6 Boss Kills + Top Enemy Kills)
  // =========================================================================
  else if (activeTab === 'enemies') {
    const drawHeroMedalsSection = (sx: number, sy: number, sw: number, sh: number, compactSec: boolean) => {
      drawPanel(ctx, sx, sy, sw, sh, compactSec ? 11 : 15, 'rgba(18, 11, 34, 0.9)', 'rgba(92, 242, 255, 0.36)', 1.4, false);
      const pad = compactSec ? 8 : 12;
      const headH = compactSec ? 18 : 22;
      ctx.font = `900 ${compactSec ? 11 : 13.5}px ${FONT_SANS}`;
      ctx.fillStyle = '#5cf2ff';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText('★ 角色最高通关勋章（7 位旅人）', sx + pad, sy + pad + headH / 2 - 2);

      const innerY = sy + pad + headH + 4;
      const innerH = Math.max(40, sy + sh - pad - innerY);
      const innerW = sw - pad * 2;

      if (!compactSec) {
        // Desktop: sleek single 7-card horizontal row
        const cGap = 8;
        const cW = Math.floor((innerW - cGap * (CHARACTERS.length - 1)) / CHARACTERS.length);
        for (let i = 0; i < CHARACTERS.length; i++) {
          const ch = CHARACTERS[i];
          const best = codex.charBestDifficulty?.[ch.id];
          const hasChrom = chromaticSet.has(ch.id);
          const x = sx + pad + i * (cW + cGap);
          const w = i === CHARACTERS.length - 1 ? sx + sw - pad - x : cW;
          const mCol = best ? DIFFICULTY_COLOR[best] : 'rgba(255, 255, 255, 0.16)';

          drawPanel(ctx, x, innerY, w, innerH, 10, best ? 'rgba(28, 17, 52, 0.94)' : 'rgba(14, 9, 26, 0.72)', mCol, best ? 1.6 : 1, false);
          drawCharacterPortrait(ctx, ch, x + w / 2, innerY + innerH * 0.32, clamp(innerH / 160, 0.46, 0.66), time, Boolean(best));

          ctx.font = `900 12px ${FONT_SANS}`;
          ctx.fillStyle = best ? '#ffffff' : 'rgba(220, 224, 244, 0.56)';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(ch.name, x + w / 2, innerY + innerH * 0.65, w - 8);

          const bPillH = 18;
          const bPillW = Math.min(w - 10, 74);
          const bPillY = innerY + innerH - bPillH - 6;
          const bLabel = best ? (hasChrom ? `✦ ${DIFFICULTY_LABEL[best]}` : `★ ${DIFFICULTY_LABEL[best]}`) : '未通关';
          drawPill(ctx, x + (w - bPillW) / 2, bPillY, bPillW, bPillH, best ? `${mCol}26` : 'rgba(255, 255, 255, 0.05)', mCol, 1.1);
          ctx.font = `800 10px ${FONT_SANS}`;
          ctx.fillStyle = best ? (best === 'hell' ? '#ffeaa7' : mCol) : 'rgba(200, 204, 230, 0.45)';
          ctx.fillText(bLabel, x + w / 2, bPillY + bPillH / 2 + 0.5, bPillW - 6);
        }
      } else {
        // Mobile (Portrait or Landscape Page 0): clean 4+3 grid
        const cols = portrait ? 2 : 4;
        const rows = Math.ceil(CHARACTERS.length / cols);
        const cGap = 6;
        const cW = Math.floor((innerW - cGap * (cols - 1)) / cols);
        const cH = Math.floor((innerH - cGap * (rows - 1)) / rows);

        for (let i = 0; i < CHARACTERS.length; i++) {
          const ch = CHARACTERS[i];
          const best = codex.charBestDifficulty?.[ch.id];
          const hasChrom = chromaticSet.has(ch.id);
          const col = i % cols;
          const row = Math.floor(i / cols);
          const x = sx + pad + col * (cW + cGap);
          const y = innerY + row * (cH + cGap);
          const mCol = best ? DIFFICULTY_COLOR[best] : 'rgba(255, 255, 255, 0.16)';

          drawPanel(ctx, x, y, cW, cH, 9, best ? 'rgba(28, 17, 52, 0.94)' : 'rgba(14, 9, 26, 0.72)', mCol, best ? 1.5 : 1, false);
          const pScale = clamp(cH / 120, 0.36, 0.58);
          drawCharacterPortrait(ctx, ch, x + (portrait ? 24 : 20), y + cH / 2, pScale, time, Boolean(best));

          const tx = x + (portrait ? 46 : 38);
          const tw = Math.max(36, x + cW - tx - 6);
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          ctx.font = `900 ${tiny ? 10.5 : 12}px ${FONT_SANS}`;
          ctx.fillStyle = best ? '#ffffff' : 'rgba(220, 224, 244, 0.58)';
          ctx.fillText(ch.name, tx, y + cH * 0.34, tw);

          const bLabel = best ? (hasChrom ? `✦ ${DIFFICULTY_LABEL[best]}·炫彩` : `★ ${DIFFICULTY_LABEL[best]}通关`) : '未通关';
          ctx.font = `800 ${tiny ? 9 : 10}px ${FONT_SANS}`;
          ctx.fillStyle = best ? (best === 'hell' ? '#ffeaa7' : mCol) : 'rgba(200, 204, 230, 0.45)';
          ctx.fillText(bLabel, tx, y + cH * 0.7, tw);
        }
      }
    };

    const drawBossAndEnemiesSection = (sx: number, sy: number, sw: number, sh: number, compactSec: boolean) => {
      const gap = compactSec ? 7 : 14;
      const bossBoxX = sx;
      const bossBoxY = sy;
      const bossBoxW = portrait ? sw : Math.floor((sw - gap) * 0.52);
      const bossBoxH = portrait ? Math.floor((sh - gap) * 0.52) : sh;

      const enemyBoxX = portrait ? sx : sx + bossBoxW + gap;
      const enemyBoxY = portrait ? sy + bossBoxH + gap : sy;
      const enemyBoxW = portrait ? sw : sw - bossBoxW - gap;
      const enemyBoxH = portrait ? sh - bossBoxH - gap : sh;

      // Left / Top: All 6 Bosses Kill Counts
      drawPanel(ctx, bossBoxX, bossBoxY, bossBoxW, bossBoxH, compactSec ? 11 : 15, 'rgba(20, 11, 34, 0.92)', 'rgba(255, 159, 67, 0.45)', 1.4, false);
      const pad = compactSec ? 7 : 12;
      const headH = compactSec ? 16 : 22;
      ctx.font = `900 ${compactSec ? 10.5 : 13.5}px ${FONT_SANS}`;
      ctx.fillStyle = '#ff9f43';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText('👑 星域 Boss 讨伐记录 (6)', bossBoxX + pad, bossBoxY + pad + headH / 2 - 2);

      const bGridY = bossBoxY + pad + headH + 4;
      const bGridH = Math.max(40, bossBoxY + bossBoxH - pad - bGridY);
      const bGridW = bossBoxW - pad * 2;
      const bCols = 2;
      const bRows = 3;
      const bGap = compactSec ? 5 : 8;
      const bW = Math.floor((bGridW - bGap * (bCols - 1)) / bCols);
      const bH = Math.floor((bGridH - bGap * (bRows - 1)) / bRows);

      for (let i = 0; i < CODEX_BOSSES.length; i++) {
        const boss = CODEX_BOSSES[i];
        const kills = codex.bossKills?.[boss.id] ?? 0;
        const bx = bossBoxX + pad + (i % bCols) * (bW + bGap);
        const by = bGridY + Math.floor(i / bCols) * (bH + bGap);

        roundRectPath(ctx, bx, by, bW, bH, compactSec ? 7 : 10);
        ctx.fillStyle = kills > 0 ? `${boss.color}1c` : 'rgba(255, 255, 255, 0.04)';
        ctx.fill();
        ctx.strokeStyle = kills > 0 ? boss.color : 'rgba(255, 255, 255, 0.14)';
        ctx.lineWidth = kills > 0 ? 1.4 : 1;
        ctx.stroke();

        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.font = `900 ${compactSec ? (tiny ? 9.5 : 10.5) : 13}px ${FONT_SANS}`;
        ctx.fillStyle = kills > 0 ? '#ffffff' : 'rgba(215, 218, 240, 0.5)';
        ctx.fillText(boss.name, bx + (compactSec ? 6 : 10), by + bH * 0.35, bW - (compactSec ? 12 : 20));

        ctx.font = `700 ${compactSec ? 8.5 : 10.5}px ${FONT_SANS}`;
        ctx.fillStyle = kills > 0 ? boss.color : 'rgba(200, 204, 230, 0.42)';
        ctx.fillText(boss.sectorTag, bx + (compactSec ? 6 : 10), by + bH * 0.72, bW * 0.5);

        ctx.font = `900 ${compactSec ? (tiny ? 9.5 : 10.5) : 12.5}px ${FONT_DISPLAY}`;
        ctx.fillStyle = kills > 0 ? '#ffeaa7' : 'rgba(200, 204, 230, 0.4)';
        ctx.textAlign = 'right';
        ctx.fillText(`×${kills}`, bx + bW - (compactSec ? 6 : 10), by + bH * 0.72);
      }

      // Right / Bottom: Top Enemy Kill Counts
      drawPanel(ctx, enemyBoxX, enemyBoxY, enemyBoxW, enemyBoxH, compactSec ? 11 : 15, 'rgba(18, 11, 34, 0.92)', 'rgba(255, 107, 129, 0.42)', 1.4, false);
      ctx.font = `900 ${compactSec ? 10.5 : 13.5}px ${FONT_SANS}`;
      ctx.fillStyle = '#ff6b81';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText('⚔ 星海敌怪讨伐榜', enemyBoxX + pad, enemyBoxY + pad + headH / 2 - 2);

      const eListY = enemyBoxY + pad + headH + 4;
      const eListH = Math.max(40, enemyBoxY + enemyBoxH - pad - eListY);
      const eListW = enemyBoxW - pad * 2;
      const entries = Object.entries(codex.enemyKills ?? {})
        .filter(([, cnt]) => cnt > 0)
        .sort((a, b) => b[1] - a[1]);

      if (entries.length === 0) {
        ctx.font = `700 ${compactSec ? 10.5 : 13}px ${FONT_SANS}`;
        ctx.fillStyle = 'rgba(215, 212, 240, 0.52)';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('尚未记录敌怪讨伐数据', enemyBoxX + enemyBoxW / 2, eListY + eListH / 2, eListW);
      } else {
        const maxRows = compactSec ? (tiny ? 5 : 6) : 8;
        const shown = entries.slice(0, maxRows);
        const topMax = Math.max(1, shown[0][1]);
        const rGap = compactSec ? 3 : 6;
        const rH = Math.min(compactSec ? 24 : 34, Math.floor((eListH - rGap * (shown.length - 1)) / shown.length));

        for (let i = 0; i < shown.length; i++) {
          const [kind, cnt] = shown[i];
          const ry = eListY + i * (rH + rGap);
          const ratio = clamp(cnt / topMax, 0.08, 1);

          roundRectPath(ctx, enemyBoxX + pad, ry, eListW, rH, 6);
          ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
          ctx.fill();
          roundRectPath(ctx, enemyBoxX + pad, ry, Math.max(12, Math.floor(eListW * ratio)), rH, 6);
          ctx.fillStyle = i < 3 ? 'rgba(255, 107, 129, 0.24)' : 'rgba(92, 242, 255, 0.14)';
          ctx.fill();

          ctx.font = `800 ${compactSec ? (tiny ? 9.5 : 10.5) : 12.5}px ${FONT_SANS}`;
          ctx.fillStyle = '#ffffff';
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          ctx.fillText(`${i + 1}. ${getEnemyKindLabel(kind)}`, enemyBoxX + pad + 8, ry + rH / 2 + 0.5, eListW - 56);

          ctx.font = `900 ${compactSec ? (tiny ? 9.5 : 10.5) : 12.5}px ${FONT_DISPLAY}`;
          ctx.fillStyle = '#ffeaa7';
          ctx.textAlign = 'right';
          ctx.fillText(`${cnt}`, enemyBoxX + pad + eListW - 8, ry + rH / 2 + 0.5);
        }
      }
    };

    if (!mobile) {
      const heroSecH = Math.min(164, Math.floor(gridH * 0.34));
      const secGap = 12;
      drawHeroMedalsSection(contentX, gridTop, contentW, heroSecH, false);
      drawBossAndEnemiesSection(contentX, gridTop + heroSecH + secGap, contentW, gridH - heroSecH - secGap, false);
    } else if (page === 0) {
      drawHeroMedalsSection(contentX, gridTop, contentW, gridH, true);
    } else {
      drawBossAndEnemiesSection(contentX, gridTop, contentW, gridH, true);
    }
  }

  // =========================================================================
  // TAB 4: ACHIEVEMENTS (6 cards with golden unlocked glow / locked state)
  // =========================================================================
  else {
    const aCols = portrait ? 2 : 3;
    const aRows = portrait ? 3 : 2;
    const gapX = mobile ? (tiny ? 6 : 8) : 16;
    const gapY = mobile ? (tiny ? 6 : 8) : 16;
    const cellW = Math.floor((contentW - gapX * (aCols - 1)) / aCols);
    const cellH = Math.floor((gridH - gapY * (aRows - 1)) / aRows);

    for (let i = 0; i < ACHIEVEMENTS.length; i++) {
      const ach = ACHIEVEMENTS[i];
      const unlocked = unlockedAchSet.has(ach.id);
      const col = i % aCols;
      const row = Math.floor(i / aCols);
      const ax = contentX + col * (cellW + gapX);
      const ay = gridTop + row * (cellH + gapY);

      ctx.save();
      if (unlocked) {
        ctx.shadowColor = `${ach.color}55`;
        ctx.shadowBlur = mobile ? 10 : 16;
      }
      drawPanel(
        ctx,
        ax,
        ay,
        cellW,
        cellH,
        mobile ? 11 : 16,
        unlocked ? 'rgba(34, 22, 46, 0.96)' : 'rgba(15, 10, 28, 0.78)',
        unlocked ? '#ffd166' : 'rgba(255, 255, 255, 0.16)',
        unlocked ? 2.2 : 1.2,
        unlocked
      );
      ctx.restore();

      ctx.save();
      roundRectPath(ctx, ax + 1, ay + 1, cellW - 2, cellH - 2, mobile ? 10 : 15);
      ctx.clip();

      const pad = mobile ? (tiny ? 7 : 9) : 16;
      const badgeR = mobile ? (tiny ? 13 : 16) : 24;
      const badgeCx = ax + pad + badgeR;
      const badgeCy = ay + pad + badgeR;

      ctx.beginPath();
      ctx.arc(badgeCx, badgeCy, badgeR, 0, Math.PI * 2);
      ctx.fillStyle = unlocked ? `${ach.color}30` : 'rgba(255, 255, 255, 0.05)';
      ctx.fill();
      ctx.strokeStyle = unlocked ? '#ffd166' : 'rgba(255, 255, 255, 0.2)';
      ctx.lineWidth = unlocked ? 2 : 1.3;
      ctx.stroke();

      if (unlocked) {
        drawStarIcon(ctx, badgeCx, badgeCy, badgeR * 0.56, badgeR * 0.26, 5, '#ffd166');
      } else {
        ctx.font = `900 ${Math.round(badgeR * 0.9)}px ${FONT_SANS}`;
        ctx.fillStyle = 'rgba(200, 204, 230, 0.4)';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('🔒', badgeCx, badgeCy + 1);
      }

      // Status pill top-right
      const stW = mobile ? 48 : 64;
      const stH = mobile ? 16 : 20;
      const stX = ax + cellW - pad - stW;
      const stY = ay + pad;
      drawPill(
        ctx,
        stX,
        stY,
        stW,
        stH,
        unlocked ? 'rgba(255, 209, 102, 0.28)' : 'rgba(255, 255, 255, 0.06)',
        unlocked ? '#ffd166' : 'rgba(255, 255, 255, 0.2)',
        1.1
      );
      ctx.font = `800 ${mobile ? 8.5 : 10.5}px ${FONT_SANS}`;
      ctx.fillStyle = unlocked ? '#ffeaa7' : 'rgba(200, 204, 230, 0.45)';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(unlocked ? '✓ 已达成' : '未达成', stX + stW / 2, stY + stH / 2 + 0.5, stW - 4);

      const titleX = badgeCx + badgeR + (mobile ? 7 : 12);
      const titleMaxW = Math.max(40, stX - titleX - 5);
      ctx.font = `900 ${mobile ? (tiny ? 11.5 : 13) : 17}px ${FONT_SANS}`;
      ctx.fillStyle = unlocked ? '#ffffff' : 'rgba(220, 224, 244, 0.62)';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(ach.name, titleX, badgeCy + 0.5, titleMaxW);

      // Reward strip at bottom of card
      const rewH = mobile ? (tiny ? 20 : 24) : 30;
      const rewY = ay + cellH - pad - rewH;
      drawPill(
        ctx,
        ax + pad,
        rewY,
        cellW - pad * 2,
        rewH,
        unlocked ? `${ach.color}26` : 'rgba(255, 255, 255, 0.04)',
        unlocked ? ach.color : 'rgba(255, 255, 255, 0.14)',
        1.1
      );
      ctx.font = `800 ${mobile ? (tiny ? 9 : 10) : 12}px ${FONT_SANS}`;
      ctx.fillStyle = unlocked ? '#ffeaa7' : 'rgba(200, 204, 230, 0.48)';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`奖励：${ach.rewardText}`, ax + cellW / 2, rewY + rewH / 2 + 0.5, cellW - pad * 2 - 10);

      // Description between badge and reward strip
      const descY = badgeCy + badgeR + (mobile ? 6 : 12);
      const descAvailH = rewY - descY - (mobile ? 4 : 8);
      if (descAvailH >= 12) {
        const lh = mobile ? 13 : 19;
        const maxL = Math.max(1, Math.min(3, Math.floor(descAvailH / lh)));
        ctx.font = `700 ${mobile ? (tiny ? 9.5 : 10.5) : 13}px ${FONT_SANS}`;
        ctx.fillStyle = unlocked ? '#f2ecff' : 'rgba(200, 204, 230, 0.56)';
        drawWrappedText(ctx, ach.desc, ax + pad, descY, cellW - pad * 2, lh, 'left', maxL);
      }
      ctx.restore();
    }
  }

  // Bottom Pagination Controls (`codex:prev`, `codex:next`)
  if (totalPages > 1) {
    const navW = mobile ? 78 : 112;
    const indW = mobile ? 86 : 116;
    const gap = mobile ? 8 : 14;
    const totalBarW = navW * 2 + indW + gap * 2;
    let bx = Math.floor(cx - totalBarW / 2);

    const hasPrev = page > 0;
    const hasNext = page < totalPages - 1;

    if (hasPrev) {
      pushRect(ui, { id: 'codex:prev', x: bx, y: pagY, w: navW, h: pagH });
    }
    const prevHov = hasPrev && ui.hoveredId === 'codex:prev';
    drawPanel(
      ctx,
      bx,
      pagY,
      navW,
      pagH,
      pagH / 2,
      prevHov ? '#5cf2ff' : hasPrev ? 'rgba(20, 12, 36, 0.88)' : 'rgba(20, 12, 36, 0.45)',
      prevHov ? '#ffffff' : hasPrev ? '#5cf2ff' : 'rgba(255, 255, 255, 0.14)',
      prevHov ? 2.2 : 1.4,
      false
    );
    ctx.font = `800 ${mobile ? 11 : 13.5}px ${FONT_SANS}`;
    ctx.fillStyle = prevHov ? '#140c24' : hasPrev ? '#ffffff' : 'rgba(255, 255, 255, 0.34)';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('上一页', bx + navW / 2, pagY + pagH / 2 + 0.5);
    bx += navW + gap;

    drawPill(ctx, bx, pagY + 2, indW, pagH - 4, 'rgba(20, 12, 36, 0.82)', 'rgba(255, 255, 255, 0.2)', 1.2);
    ctx.font = `800 ${mobile ? 10.5 : 13}px ${FONT_SANS}`;
    ctx.fillStyle = '#ffeaa7';
    ctx.fillText(`第 ${page + 1} / ${totalPages} 页`, bx + indW / 2, pagY + pagH / 2 + 0.5);
    bx += indW + gap;

    if (hasNext) {
      pushRect(ui, { id: 'codex:next', x: bx, y: pagY, w: navW, h: pagH });
    }
    const nextHov = hasNext && ui.hoveredId === 'codex:next';
    drawPanel(
      ctx,
      bx,
      pagY,
      navW,
      pagH,
      pagH / 2,
      nextHov ? '#5cf2ff' : hasNext ? 'rgba(20, 12, 36, 0.88)' : 'rgba(20, 12, 36, 0.45)',
      nextHov ? '#ffffff' : hasNext ? '#5cf2ff' : 'rgba(255, 255, 255, 0.14)',
      nextHov ? 2.2 : 1.4,
      false
    );
    ctx.font = `800 ${mobile ? 11 : 13.5}px ${FONT_SANS}`;
    ctx.fillStyle = nextHov ? '#140c24' : hasNext ? '#ffffff' : 'rgba(255, 255, 255, 0.34)';
    ctx.fillText('下一页', bx + navW / 2, pagY + pagH / 2 + 0.5);
  }

  if (showKeyHints) {
    drawFooterHint(
      ctx,
      width,
      height,
      totalPages > 1 ? '点击标签切换分类 · ← / → 翻页 · Esc 返回' : '点击标签切换分类 · Esc 返回'
    );
  }
}

// ============================================================================
// Screen: LAN_LOBBY (2P Android APK Direct-LAN Co-op Lobby)
// ============================================================================

function renderLanLobbyScreen(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  ui: UiState,
  time: number
): void {
  const palette = getBiomePalette(1);
  const { portrait, mobile, tiny } = getViewportMode(width, height, ui);
  const compact = mobile;
  const compactLandscape = mobile && !portrait;
  const pulse = 0.5 + 0.5 * Math.sin(time * 4.2);

  drawMenuBackdrop(ctx, width, height, palette, time, 'normal');

  const cx = width / 2;
  const isConnected = ui.lanStatus === 'connected' || Boolean(ui.lanGuestConnected);
  const isJoinTab = ui.lanTab === 'join';

  // =========================================================================
  // 1. Header Row: Back (left) | Title + Status Pill (center) | Ping + Disconnect (right)
  // =========================================================================
  const marginX = compact ? 10 : 18;
  const topY = compact ? 8 : 14;
  const headerBtnH = compact ? 28 : 32;

  // Left: 返回 (`lan:back`)
  const backW = compact ? 64 : 80;
  const backHov = ui.hoveredId === 'lan:back';
  pushRect(ui, { id: 'lan:back', x: marginX, y: topY, w: backW, h: headerBtnH });
  drawPill(
    ctx,
    marginX,
    topY,
    backW,
    headerBtnH,
    backHov ? 'rgba(255, 255, 255, 0.22)' : 'rgba(16, 10, 30, 0.86)',
    backHov ? '#ffffff' : 'rgba(255, 255, 255, 0.34)',
    1.5
  );
  ctx.font = `800 ${compact ? 11.5 : 12.5}px ${FONT_SANS}`;
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('← 返回', marginX + backW / 2, topY + headerBtnH / 2 + 0.5, backW - 10);

  // Right: When connected -> ping badge + `lan:disconnect`; otherwise -> mute pill
  let safeRightX = width - marginX;
  if (isConnected) {
    const discW = compact ? 52 : 68;
    const discX = width - marginX - discW;
    const discHov = ui.hoveredId === 'lan:disconnect';
    pushRect(ui, { id: 'lan:disconnect', x: discX, y: topY, w: discW, h: headerBtnH });
    drawPill(
      ctx,
      discX,
      topY,
      discW,
      headerBtnH,
      discHov ? '#ff4757' : 'rgba(255, 71, 87, 0.24)',
      discHov ? '#ffffff' : '#ff6b81',
      discHov ? 2 : 1.5
    );
    ctx.font = `800 ${compact ? 11 : 12.5}px ${FONT_SANS}`;
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('断开', discX + discW / 2, topY + headerBtnH / 2 + 0.5, discW - 8);

    const pingMs = Math.max(0, Math.round(ui.lanPingMs ?? 0));
    const pingText = `${pingMs}ms`;
    const pingColor = pingMs <= 60 ? '#38ef7d' : pingMs <= 140 ? '#ffd166' : '#ff6b81';
    const pingW = compact ? 46 : 58;
    const pingH = headerBtnH - 4;
    const pingX = discX - (compact ? 6 : 8) - pingW;
    const pingY = topY + 2;
    drawPill(ctx, pingX, pingY, pingW, pingH, 'rgba(14, 10, 28, 0.86)', pingColor, 1.3);
    ctx.font = `900 ${compact ? 10 : 11.5}px ${FONT_DISPLAY}`;
    ctx.fillStyle = pingColor;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(pingText, pingX + pingW / 2, pingY + pingH / 2 + 0.5, pingW - 6);

    safeRightX = pingX - 8;
  } else {
    const muteRect = drawGlobalMutePill(ctx, width, ui, compact);
    safeRightX = muteRect.x - 8;
  }

  // Center Title
  const safeLeftX = marginX + backW + 8;
  const titleMidX = portrait ? (safeLeftX + safeRightX) / 2 : cx;
  const titleMaxW = portrait
    ? Math.max(100, safeRightX - safeLeftX)
    : Math.max(160, Math.min(cx - safeLeftX, safeRightX - cx) * 2);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `900 ${portrait ? 13.5 : compactLandscape ? 16 : 22}px ${FONT_SANS}`;
  ctx.fillStyle = 'rgba(14, 8, 28, 0.72)';
  ctx.fillText('双人合作 · APK 局域网直连', titleMidX + 1.5, topY + headerBtnH / 2 + 2, titleMaxW);
  ctx.fillStyle = '#ffffff';
  ctx.fillText('双人合作 · APK 局域网直连', titleMidX, topY + headerBtnH / 2 + 0.5, titleMaxW);
  ctx.restore();

  // Subtitle Status Pill
  const subY = topY + headerBtnH + (compactLandscape ? 4 : 6);
  const subH = compactLandscape ? 20 : 24;
  const subText = ui.lanIsApk
    ? `📡 本机IP: ${ui.lanLocalIp || '获取中...'}`
    : '🌐 浏览器预览模式（正式直连请用手机 APK，同浏览器双开可测试）';
  ctx.font = `800 ${compact ? (portrait ? 10 : 10.5) : 12}px ${FONT_SANS}`;
  const subW = Math.min(width - marginX * 2, Math.max(196, ctx.measureText(subText).width + 26));
  drawPill(
    ctx,
    cx - subW / 2,
    subY,
    subW,
    subH,
    ui.lanIsApk ? 'rgba(72, 245, 255, 0.16)' : 'rgba(255, 209, 102, 0.16)',
    ui.lanIsApk ? '#48f5ff' : '#ffd166',
    1.3
  );
  ctx.fillStyle = ui.lanIsApk ? '#b8fbff' : '#ffeaa7';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(subText, cx, subY + subH / 2 + 0.5, subW - 14);

  // =========================================================================
  // 2. Mode Switcher Tabs (Host P1 / Guest P2) — locked while connected
  // =========================================================================
  const tabY = subY + subH + (compactLandscape ? 6 : 10);
  const tabH = compactLandscape ? 30 : portrait ? 34 : 40;
  const tabsW = portrait ? width - marginX * 2 : Math.min(width - 40, compactLandscape ? 460 : 560);
  const tabsX = Math.floor(cx - tabsW / 2);

  if (!isConnected) {
    const tabGap = compact ? 8 : 12;
    const eachW = Math.floor((tabsW - tabGap) / 2);
    const tabs: Array<{ id: string; label: string; active: boolean; accent: string }> = [
      { id: 'lan:tab:host', label: '创建房间（房主 P1）', active: !isJoinTab, accent: '#ffd166' },
      { id: 'lan:tab:join', label: '加入房间（客机 P2）', active: isJoinTab, accent: '#48f5ff' },
    ];
    for (let i = 0; i < tabs.length; i++) {
      const t = tabs[i];
      const tx = tabsX + i * (eachW + tabGap);
      const tw = i === 1 ? tabsX + tabsW - tx : eachW;
      const hov = ui.hoveredId === t.id;
      pushRect(ui, { id: t.id, x: tx, y: tabY, w: tw, h: tabH });
      drawPanel(
        ctx,
        tx,
        tabY,
        tw,
        tabH,
        tabH / 2,
        t.active ? t.accent : hov ? `${t.accent}33` : 'rgba(18, 12, 36, 0.86)',
        t.active ? '#ffffff' : hov ? t.accent : 'rgba(255, 255, 255, 0.24)',
        t.active ? 2.2 : 1.4,
        false
      );
      ctx.font = `900 ${compact ? 11.5 : 14}px ${FONT_SANS}`;
      ctx.fillStyle = t.active ? '#140c24' : hov ? '#ffffff' : '#dbe8ff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(t.label, tx + tw / 2, tabY + tabH / 2 + 0.5, tw - 14);
    }
  } else {
    drawPanel(
      ctx,
      tabsX,
      tabY,
      tabsW,
      tabH,
      tabH / 2,
      'rgba(14, 38, 42, 0.88)',
      '#38ef7d',
      1.6,
      false
    );
    ctx.font = `900 ${compact ? 11.5 : 13.5}px ${FONT_SANS}`;
    ctx.fillStyle = '#c8ffe0';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const lockText = isJoinTab
      ? '✦ 已联机 · 客机 P2（角色已同步，等待房主开局）'
      : '✦ 已联机 · 房主 P1（队友已入队，可随时开始冒险）';
    ctx.fillText(lockText, tabsX + tabsW / 2, tabY + tabH / 2 + 0.5, tabsW - 20);
  }

  // =========================================================================
  // 3. Bottom Co-op Rules Strip
  // =========================================================================
  const rulesH = compactLandscape ? 22 : portrait ? 28 : 30;
  const botMargin = compactLandscape ? 6 : 12;
  const rulesY = height - botMargin - rulesH;
  const rulesText = '自由分兵探星团 · 倒地靠近2秒拉起救援 · 金币全队共享 · 天赋/商店由房主决策';
  const rulesW = Math.min(width - marginX * 2, compact ? width - marginX * 2 : 880);
  drawPill(
    ctx,
    cx - rulesW / 2,
    rulesY,
    rulesW,
    rulesH,
    'rgba(14, 8, 28, 0.84)',
    'rgba(72, 245, 255, 0.3)',
    1.2
  );
  ctx.font = `700 ${portrait ? 9.5 : compactLandscape ? 10.5 : 12}px ${FONT_SANS}`;
  ctx.fillStyle = '#d6f5ff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(rulesText, cx, rulesY + rulesH / 2 + 0.5, rulesW - 16);

  // =========================================================================
  // 4. Body Geometry (2-column on landscape/desktop, compact stacked on portrait)
  // =========================================================================
  const bodyTop = tabY + tabH + (compactLandscape ? 8 : 14);
  const bodyBot = rulesY - (compactLandscape ? 8 : 14);
  const bodyAvailH = Math.max(200, bodyBot - bodyTop);

  let leftRect: { x: number; y: number; w: number; h: number };
  let rightRect: { x: number; y: number; w: number; h: number };

  if (portrait) {
    const stackGap = 10;
    const totalW = width - marginX * 2;
    const maxTotalH = Math.min(bodyAvailH, 580);
    const startY = bodyTop + Math.floor((bodyAvailH - maxTotalH) * 0.5);
    const topH = Math.floor((maxTotalH - stackGap) * 0.49);
    const botH = maxTotalH - stackGap - topH;
    leftRect = { x: marginX, y: startY, w: totalW, h: topH };
    rightRect = { x: marginX, y: startY + topH + stackGap, w: totalW, h: botH };
  } else {
    const bodyPadX = compactLandscape ? 12 : 28;
    const colGap = compactLandscape ? 12 : 22;
    const totalW = Math.min(width - bodyPadX * 2, 1000);
    const panelH = compactLandscape ? bodyAvailH : Math.min(bodyAvailH, 456);
    const startX = Math.floor(cx - totalW / 2);
    const startY = bodyTop + Math.floor((bodyAvailH - panelH) * 0.5);
    const leftW = Math.floor((totalW - colGap) * 0.52);
    const rightW = totalW - colGap - leftW;
    leftRect = { x: startX, y: startY, w: leftW, h: panelH };
    rightRect = { x: startX + leftW + colGap, y: startY, w: rightW, h: panelH };
  }

  // Shared helper: Hero Picker Showcase inside Right Panel
  const drawHeroPickerShowcase = (
    sx: number,
    sy: number,
    sw: number,
    sh: number,
    heroId: CharacterDef['id'],
    prevId: string,
    nextId: string
  ) => {
    const charDef = getCharacter(heroId);
    const stats = getEffectiveCharacterStats(charDef, ui.selectedDifficulty);
    const tight = sh < 152;
    const arrowW = compact ? 36 : 46;
    const arrowH = tight ? 42 : compact ? 48 : 58;
    const arrowY = sy + Math.floor((sh - arrowH) * 0.44);

    // Left Arrow (`prevId`)
    const prevX = sx;
    const prevHov = ui.hoveredId === prevId;
    pushRect(ui, { id: prevId, x: prevX, y: arrowY, w: arrowW, h: arrowH });
    drawPanel(
      ctx,
      prevX,
      arrowY,
      arrowW,
      arrowH,
      12,
      prevHov ? charDef.accentColor : 'rgba(255, 255, 255, 0.08)',
      prevHov ? '#ffffff' : 'rgba(255, 255, 255, 0.28)',
      prevHov ? 2 : 1.3,
      false
    );
    ctx.font = `900 ${compact ? 15 : 19}px ${FONT_SANS}`;
    ctx.fillStyle = prevHov ? '#140c24' : '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('◀', prevX + arrowW / 2, arrowY + arrowH / 2 + 0.5);

    // Right Arrow (`nextId`)
    const nextX = sx + sw - arrowW;
    const nextHov = ui.hoveredId === nextId;
    pushRect(ui, { id: nextId, x: nextX, y: arrowY, w: arrowW, h: arrowH });
    drawPanel(
      ctx,
      nextX,
      arrowY,
      arrowW,
      arrowH,
      12,
      nextHov ? charDef.accentColor : 'rgba(255, 255, 255, 0.08)',
      nextHov ? '#ffffff' : 'rgba(255, 255, 255, 0.28)',
      nextHov ? 2 : 1.3,
      false
    );
    ctx.font = `900 ${compact ? 15 : 19}px ${FONT_SANS}`;
    ctx.fillStyle = nextHov ? '#140c24' : '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('▶', nextX + arrowW / 2, arrowY + arrowH / 2 + 0.5);

    // Center Portrait + Name + Stats
    const midX = sx + arrowW + 6;
    const midW = Math.max(100, sw - arrowW * 2 - 12);
    const midCx = midX + midW / 2;

    const portraitScale = tight ? clamp(sh / 185, 0.56, 0.76) : clamp(sh / 215, 0.82, 1.2);
    const portraitY = sy + Math.round(sh * (tight ? 0.31 : 0.28));
    drawCharacterPortrait(ctx, charDef, midCx, portraitY, portraitScale, time, true);

    const nameY = sy + Math.round(sh * (tight ? 0.65 : 0.59));
    ctx.font = `900 ${tight ? 13 : compact ? 14.5 : 17.5}px ${FONT_SANS}`;
    ctx.fillStyle = charDef.accentColor;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${charDef.name} · ${charDef.title}`, midCx, nameY, midW - 4);

    // Stat Badges Row: HP / Shield / MP
    const statsY = sy + Math.round(sh * (tight ? 0.85 : 0.74));
    const pillH = tight ? 19 : 23;
    const pillGap = tight ? 5 : 8;
    const pillW = Math.min(tight ? 62 : 76, Math.floor((midW - pillGap * 2) / 3));
    const rowW = pillW * 3 + pillGap * 2;
    const rowX = Math.floor(midCx - rowW / 2);

    // HP pill
    drawPill(ctx, rowX, statsY - pillH / 2, pillW, pillH, 'rgba(255, 71, 87, 0.16)', '#ff6b81', 1.1);
    drawHeart(ctx, rowX + 12, statsY, tight ? 4.4 : 5.2, '#ff6b81', true);
    ctx.font = `900 ${tight ? 10 : 11.5}px ${FONT_DISPLAY}`;
    ctx.fillStyle = '#ffe5e9';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${stats.maxHp}`, rowX + 21, statsY + 0.5, pillW - 24);

    // Shield pill
    const shX = rowX + pillW + pillGap;
    drawPill(ctx, shX, statsY - pillH / 2, pillW, pillH, 'rgba(72, 245, 255, 0.14)', '#5cf2ff', 1.1);
    drawShieldIcon(ctx, shX + 12, statsY, tight ? 5 : 5.8, '#5cf2ff');
    ctx.fillStyle = '#d4fbff';
    ctx.fillText(`${stats.maxShield}`, shX + 21, statsY + 0.5, pillW - 24);

    // MP pill
    const mpX = shX + pillW + pillGap;
    drawPill(ctx, mpX, statsY - pillH / 2, pillW, pillH, 'rgba(84, 160, 255, 0.16)', '#70a1ff', 1.1);
    ctx.fillStyle = '#70a1ff';
    ctx.beginPath();
    ctx.arc(mpX + 12, statsY, tight ? 4 : 4.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#dceaff';
    ctx.fillText(`${stats.maxMp}`, mpX + 20, statsY + 0.5, pillW - 23);

    // Extra weapon + tactical skill line on taller panels
    if (!tight && sh >= 164) {
      const weapDef = getWeaponDef(charDef.weaponId);
      const skillY = sy + Math.round(sh * 0.9);
      ctx.font = `700 ${compact ? 10.5 : 12}px ${FONT_SANS}`;
      ctx.fillStyle = 'rgba(220, 232, 255, 0.8)';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`武器: ${weapDef.name}  ·  技能: ${charDef.tacticalSkillName}`, midCx, skillY, midW);
    }
  };

  // =========================================================================
  // 5A. HOST P1 VIEW (`ui.lanTab !== 'join'`)
  // =========================================================================
  if (!isJoinTab) {
    // --- Left Panel: 房间状态 & 连接信息 ---
    {
      const { x, y, w, h } = leftRect;
      const pad = compact ? 10 : 18;
      const innerW = w - pad * 2;
      drawPanel(
        ctx,
        x,
        y,
        w,
        h,
        compact ? 14 : 18,
        'rgba(16, 10, 34, 0.88)',
        ui.lanGuestConnected ? 'rgba(56, 239, 125, 0.65)' : 'rgba(255, 209, 102, 0.46)',
        1.7,
        true
      );

      // Header row inside left panel
      const headH = compact ? 18 : 24;
      const headY = y + pad;
      ctx.font = `900 ${compact ? 12.5 : 16}px ${FONT_SANS}`;
      ctx.fillStyle = '#ffd166';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText('房间状态 & 连接信息', x + pad, headY + headH / 2, innerW - 76);

      const badgeText = ui.lanGuestConnected ? '已连接' : '广播中';
      const badgeColor = ui.lanGuestConnected ? '#38ef7d' : '#48f5ff';
      const badgeW = compact ? 54 : 66;
      drawPill(ctx, x + w - pad - badgeW, headY, badgeW, headH, `${badgeColor}22`, badgeColor, 1.2);
      ctx.font = `800 ${compact ? 10 : 11.5}px ${FONT_SANS}`;
      ctx.fillStyle = badgeColor;
      ctx.textAlign = 'center';
      ctx.fillText(badgeText, x + w - pad - badgeW / 2, headY + headH / 2 + 0.5);

      // Big IP + Room Code Boxes
      const infoY = headY + headH + (compact ? 7 : 12);
      const infoH = compact ? 54 : 84;
      const subGap = compact ? 8 : 12;
      const ipW = Math.floor((innerW - subGap) * 0.62);
      const codeW = innerW - subGap - ipW;

      // IP Box
      drawPanel(ctx, x + pad, infoY, ipW, infoH, 11, 'rgba(72, 245, 255, 0.1)', 'rgba(72, 245, 255, 0.45)', 1.3, false);
      ctx.font = `700 ${compact ? 9.5 : 11.5}px ${FONT_SANS}`;
      ctx.fillStyle = 'rgba(184, 244, 255, 0.8)';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('本机局域网 IP', x + pad + ipW / 2, infoY + infoH * 0.28, ipW - 10);
      ctx.font = `900 ${compact ? 14 : 21}px ${FONT_DISPLAY}`;
      ctx.fillStyle = '#48f5ff';
      ctx.fillText(ui.lanLocalIp || '未获取到Wi-Fi IP', x + pad + ipW / 2, infoY + infoH * 0.68, ipW - 12);

      // Room Code Box
      const codeX = x + pad + ipW + subGap;
      drawPanel(ctx, codeX, infoY, codeW, infoH, 11, 'rgba(255, 209, 102, 0.1)', 'rgba(255, 209, 102, 0.5)', 1.3, false);
      ctx.font = `700 ${compact ? 9.5 : 11.5}px ${FONT_SANS}`;
      ctx.fillStyle = 'rgba(255, 234, 167, 0.84)';
      ctx.fillText('房间号', codeX + codeW / 2, infoY + infoH * 0.28, codeW - 10);
      ctx.font = `900 ${compact ? 15 : 23}px ${FONT_DISPLAY}`;
      ctx.fillStyle = '#ffd166';
      ctx.fillText(ui.lanRoomCode || '----', codeX + codeW / 2, infoY + infoH * 0.68, codeW - 10);

      // Bottom Fixed: Run Settings Summary
      const setH = compact ? 22 : 28;
      const setY = y + h - pad - setH;
      drawPill(ctx, x + pad, setY, innerW, setH, 'rgba(255, 255, 255, 0.06)', 'rgba(255, 255, 255, 0.18)', 1.1);
      ctx.font = `800 ${compact ? 10 : 12}px ${FONT_SANS}`;
      ctx.fillStyle = '#e5eaff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const settingsText = `难度: ${DIFFICULTY_LABEL[ui.selectedDifficulty]}  ·  地图: ${MAP_COMPLEXITY_LABEL[ui.selectedMapComplexity]}`;
      ctx.fillText(settingsText, x + w / 2, setY + setH / 2 + 0.5, innerW - 14);

      // Optional Error Line
      const errH = ui.lanErrorText ? (compact ? 16 : 20) : 0;
      const errY = setY - (errH > 0 ? errH + 4 : 0);
      if (ui.lanErrorText) {
        ctx.font = `800 ${compact ? 10 : 12}px ${FONT_SANS}`;
        ctx.fillStyle = '#ff7675';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(ui.lanErrorText, x + w / 2, errY + errH / 2, innerW - 8);
      }

      // Middle Live Status Area
      const midTop = infoY + infoH + (compact ? 7 : 12);
      const midBot = (errH > 0 ? errY : setY) - (compact ? 6 : 10);
      const midH = Math.max(54, midBot - midTop);

      if (ui.lanGuestConnected) {
        drawPanel(ctx, x + pad, midTop, innerW, midH, 12, 'rgba(20, 62, 48, 0.52)', '#38ef7d', 1.5, false);
        const p2Char = getCharacter(ui.lanGuestHero ?? 'zephyr');
        ctx.font = `900 ${compact ? 12.5 : 16}px ${FONT_SANS}`;
        ctx.fillStyle = '#38ef7d';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('✦ P2 队友已连接！', x + w / 2, midTop + midH * 0.32, innerW - 16);

        const rowY = midTop + midH * 0.7;
        const readyLabel = ui.lanGuestReady ? '✓ 已准备' : '选人中';
        const readyColor = ui.lanGuestReady ? '#38ef7d' : '#ffd166';
        const rPillW = compact ? 62 : 76;
        const rPillH = compact ? 20 : 24;
        const heroLabel = `P2 角色: ${p2Char.name}`;
        ctx.font = `800 ${compact ? 11.5 : 14}px ${FONT_SANS}`;
        const heroLabelW = Math.min(innerW - rPillW - 22, ctx.measureText(heroLabel).width);
        const grpW = heroLabelW + 8 + rPillW;
        const grpX = x + (w - grpW) / 2;
        ctx.fillStyle = '#ffffff';
        ctx.textAlign = 'left';
        ctx.fillText(heroLabel, grpX, rowY, heroLabelW);

        drawPill(ctx, grpX + heroLabelW + 8, rowY - rPillH / 2, rPillW, rPillH, `${readyColor}24`, readyColor, 1.2);
        ctx.font = `900 ${compact ? 10 : 12}px ${FONT_SANS}`;
        ctx.fillStyle = readyColor;
        ctx.textAlign = 'center';
        ctx.fillText(readyLabel, grpX + heroLabelW + 8 + rPillW / 2, rowY + 0.5, rPillW - 6);
      } else {
        const btnH = compact ? 28 : 38;
        const btnW = Math.min(innerW - 16, compact ? 138 : 186);
        const btnX = Math.floor(x + (w - btnW) / 2);
        const btnY = midBot - btnH;
        const msgH = Math.max(22, btnY - midTop - (compact ? 4 : 8));

        drawPanel(ctx, x + pad, midTop, innerW, msgH, 10, 'rgba(255, 255, 255, 0.04)', 'rgba(72, 245, 255, 0.24)', 1.1, false);
        ctx.font = `700 ${compact ? 10.5 : 13}px ${FONT_SANS}`;
        ctx.fillStyle = '#c8ecff';
        const msgLines = msgH >= 36 ? 2 : 1;
        const lh = compact ? 14 : 19;
        const textY = midTop + Math.max(lh * 0.65, (msgH - lh * (msgLines === 2 ? 1.1 : 0)) / 2);
        drawWrappedText(
          ctx,
          '📡 正在同 Wi-Fi / 热点广播房间，等待 P2 手机加入...',
          x + w / 2,
          textY,
          innerW - 18,
          lh,
          'center',
          msgLines
        );

        const refHov = ui.hoveredId === 'lan:host:start_room';
        pushRect(ui, { id: 'lan:host:start_room', x: btnX, y: btnY, w: btnW, h: btnH });
        drawPanel(
          ctx,
          btnX,
          btnY,
          btnW,
          btnH,
          btnH / 2,
          refHov ? '#48f5ff' : 'rgba(72, 245, 255, 0.16)',
          refHov ? '#ffffff' : '#48f5ff',
          refHov ? 2 : 1.4,
          false
        );
        ctx.font = `900 ${compact ? 11 : 13}px ${FONT_SANS}`;
        ctx.fillStyle = refHov ? '#140c24' : '#d8fcff';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('↻ 刷新广播', btnX + btnW / 2, btnY + btnH / 2 + 0.5, btnW - 12);
      }
    }

    // --- Right Panel: 房主角色选择 & 开局 ---
    {
      const { x, y, w, h } = rightRect;
      const pad = compact ? 10 : 18;
      const innerW = w - pad * 2;
      const hostHeroId = ui.lanHostHero ?? 'flare';
      const hostIdx = Math.max(0, CHARACTERS.findIndex((c) => c.id === hostHeroId));

      drawPanel(
        ctx,
        x,
        y,
        w,
        h,
        compact ? 14 : 18,
        'rgba(16, 10, 34, 0.88)',
        'rgba(72, 245, 255, 0.42)',
        1.7,
        true
      );

      const headH = compact ? 18 : 24;
      const headY = y + pad;
      ctx.font = `900 ${compact ? 12.5 : 16}px ${FONT_SANS}`;
      ctx.fillStyle = '#48f5ff';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText('房主 P1 · 角色选择', x + pad, headY + headH / 2, innerW - 56);

      ctx.font = `800 ${compact ? 10.5 : 12.5}px ${FONT_DISPLAY}`;
      ctx.fillStyle = 'rgba(215, 224, 255, 0.72)';
      ctx.textAlign = 'right';
      ctx.fillText(`${hostIdx + 1}/${CHARACTERS.length}`, x + w - pad, headY + headH / 2);

      // Big CTA Button (`lan:host:launch`)
      const ctaH = compact ? 36 : 48;
      const ctaY = y + h - pad - ctaH;
      const canLaunch = Boolean(ui.lanGuestConnected);
      const launchHov = ui.hoveredId === 'lan:host:launch';
      pushRect(ui, { id: 'lan:host:launch', x: x + pad, y: ctaY, w: innerW, h: ctaH });

      ctx.save();
      if (canLaunch && !launchHov) {
        ctx.shadowColor = `rgba(72, 245, 255, ${0.32 + pulse * 0.28})`;
        ctx.shadowBlur = 16;
      }
      drawPanel(
        ctx,
        x + pad,
        ctaY,
        innerW,
        ctaH,
        ctaH / 2,
        canLaunch
          ? launchHov
            ? '#ffd166'
            : '#48f5ff'
          : 'rgba(255, 255, 255, 0.07)',
        canLaunch
          ? '#ffffff'
          : 'rgba(255, 255, 255, 0.18)',
        canLaunch ? (launchHov ? 2.8 : 2 + pulse * 0.5) : 1.2,
        canLaunch
      );
      ctx.restore();

      ctx.font = `900 ${compact ? 13.5 : 17}px ${FONT_SANS}`;
      ctx.fillStyle = canLaunch ? '#140c24' : 'rgba(210, 216, 240, 0.45)';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(
        canLaunch ? '✦ 开始双人冒险' : '等待队友加入...',
        x + w / 2,
        ctaY + ctaH / 2 + 0.5,
        innerW - 18
      );

      // Hero Picker Showcase
      const heroTop = headY + headH + (compact ? 4 : 8);
      const heroBot = ctaY - (compact ? 6 : 10);
      drawHeroPickerShowcase(
        x + pad,
        heroTop,
        innerW,
        Math.max(100, heroBot - heroTop),
        hostHeroId,
        'lan:host:hero_prev',
        'lan:host:hero_next'
      );
    }
  } else {
    // =========================================================================
    // 5B. GUEST P2 VIEW (`ui.lanTab === 'join'`)
    // =========================================================================

    // --- Left Panel: 局域网房间列表 & 手动 IP ---
    {
      const { x, y, w, h } = leftRect;
      const pad = compact ? 10 : 18;
      const innerW = w - pad * 2;
      drawPanel(
        ctx,
        x,
        y,
        w,
        h,
        compact ? 14 : 18,
        'rgba(16, 10, 34, 0.88)',
        'rgba(72, 245, 255, 0.48)',
        1.7,
        true
      );

      // Header Row: Title + 刷新扫描 + 手动输入 IP
      const headH = compact ? 28 : 34;
      const headY = y + pad;
      const btnGap = compact ? 5 : 8;
      const manualW = compact ? (tiny ? 80 : 86) : 108;
      const scanW = compact ? (tiny ? 64 : 70) : 88;
      const manualX = x + w - pad - manualW;
      const scanX = manualX - btnGap - scanW;

      const titleMaxW = Math.max(60, scanX - (x + pad) - 6);
      ctx.font = `900 ${compact ? 12 : 15.5}px ${FONT_SANS}`;
      ctx.fillStyle = '#48f5ff';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText('局域网房间', x + pad, headY + headH / 2 + 0.5, titleMaxW);

      // Button: 刷新扫描 (`lan:join:scan`)
      const scanHov = ui.hoveredId === 'lan:join:scan';
      pushRect(ui, { id: 'lan:join:scan', x: scanX, y: headY, w: scanW, h: headH });
      drawPill(
        ctx,
        scanX,
        headY,
        scanW,
        headH,
        scanHov ? '#48f5ff' : 'rgba(72, 245, 255, 0.16)',
        scanHov ? '#ffffff' : '#48f5ff',
        scanHov ? 1.8 : 1.3
      );
      ctx.font = `800 ${compact ? 10 : 12}px ${FONT_SANS}`;
      ctx.fillStyle = scanHov ? '#140c24' : '#d8fcff';
      ctx.textAlign = 'center';
      ctx.fillText('刷新扫描', scanX + scanW / 2, headY + headH / 2 + 0.5, scanW - 8);

      // Button: 手动输入 IP (`lan:join:manual_ip`)
      const manHov = ui.hoveredId === 'lan:join:manual_ip';
      pushRect(ui, { id: 'lan:join:manual_ip', x: manualX, y: headY, w: manualW, h: headH });
      drawPill(
        ctx,
        manualX,
        headY,
        manualW,
        headH,
        manHov ? '#ffd166' : 'rgba(255, 209, 102, 0.16)',
        manHov ? '#ffffff' : '#ffd166',
        manHov ? 1.8 : 1.3
      );
      ctx.font = `800 ${compact ? 10 : 12}px ${FONT_SANS}`;
      ctx.fillStyle = manHov ? '#140c24' : '#ffeaa7';
      ctx.textAlign = 'center';
      ctx.fillText('手动输入 IP', manualX + manualW / 2, headY + headH / 2 + 0.5, manualW - 8);

      // Optional Error Line at Bottom
      const errH = ui.lanErrorText ? (compact ? 18 : 22) : 0;
      const errY = y + h - pad - errH;
      if (ui.lanErrorText) {
        ctx.font = `800 ${compact ? 10 : 12}px ${FONT_SANS}`;
        ctx.fillStyle = '#ff7675';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(ui.lanErrorText, x + w / 2, errY + errH / 2, innerW - 8);
      }

      // Room List Area (up to 3 clickable room cards)
      const listTop = headY + headH + (compact ? 7 : 12);
      const listBot = (errH > 0 ? errY - 4 : y + h - pad);
      const listH = Math.max(80, listBot - listTop);
      const rooms: LanRoomInfo[] = (ui.lanDiscoveredRooms ?? []).slice(0, 3);

      if (rooms.length > 0) {
        const cardGap = compact ? 6 : 10;
        const cardH = Math.min(compact ? 50 : 76, Math.floor((listH - cardGap * 2) / 3));
        for (let i = 0; i < rooms.length; i++) {
          const room = rooms[i];
          const cy = listTop + i * (cardH + cardGap);
          const rid = `lan:join:room:${i}`;
          const rHov = ui.hoveredId === rid;
          pushRect(ui, { id: rid, x: x + pad, y: cy, w: innerW, h: cardH });

          drawPanel(
            ctx,
            x + pad,
            cy,
            innerW,
            cardH,
            11,
            rHov ? 'rgba(72, 245, 255, 0.22)' : 'rgba(255, 255, 255, 0.06)',
            rHov ? '#48f5ff' : 'rgba(255, 255, 255, 0.2)',
            rHov ? 2 : 1.2,
            false
          );

          const joinW = compact ? 48 : 64;
          const joinH = Math.min(cardH - 12, compact ? 26 : 32);
          const joinX = x + w - pad - 8 - joinW;
          const joinY = cy + Math.floor((cardH - joinH) / 2);
          drawPill(
            ctx,
            joinX,
            joinY,
            joinW,
            joinH,
            rHov ? '#38ef7d' : 'rgba(72, 245, 255, 0.22)',
            rHov ? '#ffffff' : '#48f5ff',
            1.3
          );
          ctx.font = `900 ${compact ? 11 : 13}px ${FONT_SANS}`;
          ctx.fillStyle = rHov ? '#140c24' : '#ffffff';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('加入', joinX + joinW / 2, joinY + joinH / 2 + 0.5);

          const infoMaxW = Math.max(80, joinX - (x + pad + 10) - 8);
          const diffLabel = DIFFICULTY_LABEL[room.difficulty] ?? '普通';
          const diffColor = DIFFICULTY_COLOR[room.difficulty] ?? '#5cf2ff';
          const diffPillW = compact ? 38 : 46;
          const diffPillH = compact ? 16 : 20;
          const line1Y = cy + cardH * 0.34;
          const line2Y = cy + cardH * 0.72;

          ctx.font = `900 ${compact ? 11.5 : 14}px ${FONT_SANS}`;
          ctx.fillStyle = '#ffffff';
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          const roomName = room.roomName || `${getCharacter(room.hostHero).name}的房间`;
          const nameW = Math.min(infoMaxW - diffPillW - 6, ctx.measureText(roomName).width);
          ctx.fillText(roomName, x + pad + 10, line1Y, infoMaxW - diffPillW - 6);

          const dpX = x + pad + 10 + nameW + 6;
          drawPill(ctx, dpX, line1Y - diffPillH / 2, diffPillW, diffPillH, `${diffColor}24`, diffColor, 1);
          ctx.font = `800 ${compact ? 9 : 10.5}px ${FONT_SANS}`;
          ctx.fillStyle = diffColor;
          ctx.textAlign = 'center';
          ctx.fillText(diffLabel, dpX + diffPillW / 2, line1Y + 0.5, diffPillW - 4);

          ctx.font = `700 ${compact ? 10 : 12}px ${FONT_DISPLAY}`;
          ctx.fillStyle = '#a8d8ff';
          ctx.textAlign = 'left';
          ctx.fillText(
            `IP: ${room.hostIp}  ·  房号 ${room.roomCode}`,
            x + pad + 10,
            line2Y,
            infoMaxW
          );
        }
      } else {
        // Empty Room List Friendly Tip Card
        drawPanel(
          ctx,
          x + pad,
          listTop,
          innerW,
          listH,
          12,
          'rgba(255, 255, 255, 0.04)',
          'rgba(72, 245, 255, 0.22)',
          1.2,
          false
        );
        const radarCx = x + w / 2;
        const radarCy = listTop + listH * (compact ? 0.3 : 0.34);
        const rBase = compact ? 12 : 18;
        ctx.save();
        ctx.strokeStyle = `rgba(72, 245, 255, ${0.35 + pulse * 0.45})`;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(radarCx, radarCy, rBase + pulse * (compact ? 6 : 10), 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#48f5ff';
        ctx.beginPath();
        ctx.arc(radarCx, radarCy, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        ctx.font = `800 ${compact ? 11 : 13.5}px ${FONT_SANS}`;
        ctx.fillStyle = '#d8f4ff';
        drawWrappedText(
          ctx,
          ui.lanStatus === 'connecting'
            ? `正在连接房主 ${ui.lanManualIp || ''}...`
            : '正在搜索同 Wi-Fi / 热点房主... 如未搜到可点「手动输入 IP」直连',
          radarCx,
          listTop + listH * (compact ? 0.62 : 0.63),
          innerW - 22,
          compact ? 16 : 21,
          'center',
          3
        );
      }
    }

    // --- Right Panel: 客机角色选择 & 准备 ---
    {
      const { x, y, w, h } = rightRect;
      const pad = compact ? 10 : 18;
      const innerW = w - pad * 2;
      const guestHeroId = ui.lanGuestHero ?? 'zephyr';
      const guestIdx = Math.max(0, CHARACTERS.findIndex((c) => c.id === guestHeroId));

      drawPanel(
        ctx,
        x,
        y,
        w,
        h,
        compact ? 14 : 18,
        'rgba(16, 10, 34, 0.88)',
        ui.lanStatus === 'connected' ? 'rgba(56, 239, 125, 0.56)' : 'rgba(162, 110, 255, 0.45)',
        1.7,
        true
      );

      const headH = compact ? 18 : 24;
      const headY = y + pad;
      ctx.font = `900 ${compact ? 12.5 : 16}px ${FONT_SANS}`;
      ctx.fillStyle = '#a29bfe';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText('客机 P2 · 角色选择', x + pad, headY + headH / 2, innerW - 56);

      ctx.font = `800 ${compact ? 10.5 : 12.5}px ${FONT_DISPLAY}`;
      ctx.fillStyle = 'rgba(215, 224, 255, 0.72)';
      ctx.textAlign = 'right';
      ctx.fillText(`${guestIdx + 1}/${CHARACTERS.length}`, x + w - pad, headY + headH / 2);

      // Bottom Ready CTA (connected) OR Subtle Info Card (not connected)
      let bottomTopY: number;
      if (ui.lanStatus === 'connected') {
        const noteH = compact ? 15 : 18;
        const noteY = y + h - pad - noteH;
        const readyH = compact ? 34 : 44;
        const readyY = noteY - 4 - readyH;
        bottomTopY = readyY;

        const isReady = Boolean(ui.lanGuestReady);
        const readyHov = ui.hoveredId === 'lan:join:ready';
        pushRect(ui, { id: 'lan:join:ready', x: x + pad, y: readyY, w: innerW, h: readyH });

        ctx.save();
        if (!readyHov) {
          ctx.shadowColor = isReady
            ? `rgba(56, 239, 125, ${0.32 + pulse * 0.25})`
            : `rgba(72, 245, 255, ${0.28 + pulse * 0.25})`;
          ctx.shadowBlur = 14;
        }
        drawPanel(
          ctx,
          x + pad,
          readyY,
          innerW,
          readyH,
          readyH / 2,
          isReady
            ? readyHov
              ? '#55f59c'
              : '#2ed573'
            : readyHov
              ? '#ffd166'
              : '#48f5ff',
          '#ffffff',
          readyHov ? 2.6 : 2,
          true
        );
        ctx.restore();

        ctx.font = `900 ${compact ? 13 : 16}px ${FONT_SANS}`;
        ctx.fillStyle = '#140c24';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(
          isReady ? '✓ 已准备（点击取消）' : '点击准备',
          x + w / 2,
          readyY + readyH / 2 + 0.5,
          innerW - 16
        );

        ctx.font = `700 ${compact ? 10 : 12}px ${FONT_SANS}`;
        ctx.fillStyle = '#b8ffdb';
        ctx.fillText(
          ui.lanWaitingHostText || '连接成功，由房主点击开始冒险',
          x + w / 2,
          noteY + noteH / 2,
          innerW - 8
        );
      } else {
        const infoH = compact ? 36 : 46;
        const infoY = y + h - pad - infoH;
        bottomTopY = infoY;
        drawPanel(
          ctx,
          x + pad,
          infoY,
          innerW,
          infoH,
          12,
          'rgba(255, 255, 255, 0.05)',
          'rgba(255, 255, 255, 0.16)',
          1.2,
          false
        );
        ctx.font = `800 ${compact ? 11 : 13}px ${FONT_SANS}`;
        ctx.fillStyle = 'rgba(220, 226, 250, 0.78)';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(
          ui.lanStatus === 'connecting' ? '正在连接房主，请稍候...' : '加入房主后即可选择角色并准备',
          x + w / 2,
          infoY + infoH / 2 + 0.5,
          innerW - 14
        );
      }

      // Hero Picker Showcase
      const heroTop = headY + headH + (compact ? 4 : 8);
      const heroBot = bottomTopY - (compact ? 6 : 10);
      drawHeroPickerShowcase(
        x + pad,
        heroTop,
        innerW,
        Math.max(100, heroBot - heroTop),
        guestHeroId,
        'lan:join:hero_prev',
        'lan:join:hero_next'
      );
    }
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
    case 'LAN_LOBBY':
      renderLanLobbyScreen(ctx, width, height, ui, time);
      break;
    case 'SAVES':
      renderSavesScreen(ctx, width, height, ui, time);
      break;
    case 'HISTORY':
      renderHistoryScreen(ctx, width, height, ui, time);
      break;
    case 'CODEX':
      renderCodexScreen(ctx, width, height, ui, time);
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
    case 'FORGE':
      if (run) renderForgeScreen(ctx, width, height, run, ui, time);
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
