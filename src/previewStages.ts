import { LEVELS, type LevelDefinition } from './core/config/levels.ts';
import { getPickupCategory } from './core/entities/Pickup.ts';
import type { PickupState } from './core/types.ts';
import {
  getStageGroundColor,
  getStageGroundTheme,
  getStageGroundTile,
} from './render2d/GroundThemes.ts';
import { drawPickupCrateHD } from './render2d/TileSprites.ts';

type PreviewAssetKey =
  | 'brick'
  | 'reinforced_3'
  | 'steel'
  | 'energy'
  | 'forest'
  | 'river'
  | 'snow'
  | 'scorched'
  | 'eagle_alive';

interface LoadedPreviewAssets {
  images: Partial<Record<PreviewAssetKey, HTMLImageElement>>;
  rotated: Partial<Record<'forest' | 'snow', HTMLCanvasElement[]>>;
}

interface StageStats {
  enemyCount: number;
  terrainPct: number;
  wallPct: number;
  groundColor: string;
  groundLabel: string;
}

interface ChapterInfo {
  chapter: number;
  title: string;
  range: string;
  subtitle: string;
}

const CHAPTER_INFOS: readonly ChapterInfo[] = [
  { chapter: 1, title: '第 1 章 · 铁壁防线', range: '01-10', subtitle: '经典铁壁、威尼斯水迷宫、大漠装甲会战、巨型红星与双塔钢铁城' },
  { chapter: 2, title: '第 2 章 · 奇观水火', range: '11-20', subtitle: '太极阴阳、国际象棋、极速冰湖漂移、红心要塞与烈焰骷髅堡' },
  { chapter: 3, title: '第 3 章 · 极地航母', range: '21-30', subtitle: '长城烽火台、风车阵、跨海群岛炮战、十字城堡与怒海航母' },
  { chapter: 4, title: '第 4 章 · 矩阵奇迹', range: '31-40', subtitle: '罗马斗兽场、金字塔阶梯、中国结、狙击长廊与量子矩阵' },
  { chapter: 5, title: '第 5 章 · 终极情怀', range: '41-50', subtitle: '2004 纪念阵、巨型战车、展翅金鹰、太空战舰与终极 2004 皇冠' },
];

const ASSET_URLS: Record<PreviewAssetKey, string> = {
  brick: '/assets/brick.png',
  reinforced_3: '/assets/reinforced_3.png',
  steel: '/assets/steel.png',
  energy: '/assets/energy.png',
  forest: '/assets/forest.png',
  river: '/assets/river.png',
  snow: '/assets/snow.png',
  scorched: '/assets/scorched.png',
  eagle_alive: '/assets/eagle_alive.png',
};

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      if (img.naturalWidth > 0 && img.naturalHeight > 0) {
        resolve(img);
      } else {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function makeRotatedVariants(img: HTMLImageElement): HTMLCanvasElement[] {
  const size = Math.max(img.naturalWidth, img.naturalHeight);
  const configs: ReadonlyArray<[number, boolean]> = [
    [0, false],
    [1, false],
    [2, false],
    [3, false],
    [0, true],
    [1, true],
  ];
  return configs.map(([turns, flipX]) => {
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d');
    if (!ctx) return c;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.translate(size * 0.5, size * 0.5);
    ctx.rotate((turns * Math.PI) / 2);
    if (flipX) ctx.scale(-1, 1);
    ctx.drawImage(img, -size * 0.5, -size * 0.5, size, size);
    return c;
  });
}

async function loadAllPreviewAssets(): Promise<LoadedPreviewAssets> {
  const keys = Object.keys(ASSET_URLS) as PreviewAssetKey[];
  const entries = await Promise.all(
    keys.map(async (key) => [key, await loadImage(ASSET_URLS[key])] as const),
  );
  const images: Partial<Record<PreviewAssetKey, HTMLImageElement>> = {};
  for (const [key, img] of entries) {
    if (img) images[key] = img;
  }
  const rotated: Partial<Record<'forest' | 'snow', HTMLCanvasElement[]>> = {};
  if (images.forest) rotated.forest = makeRotatedVariants(images.forest);
  if (images.snow) rotated.snow = makeRotatedVariants(images.snow);
  return { images, rotated };
}

function computeStageStats(level: LevelDefinition): StageStats {
  const cols = level.cols;
  const rows = level.rows;
  const total = Math.max(1, cols * rows);
  let terrain = 0;
  let walls = 0;
  for (let r = 0; r < rows; r += 1) {
    const line = level.grid[r] ?? '';
    for (let c = 0; c < cols; c += 1) {
      const ch = line[c];
      if (!ch || ch === '.') continue;
      terrain += 1;
      if (ch === 'B' || ch === 'R' || ch === 'S' || ch === 'E') {
        walls += 1;
      }
    }
  }
  const theme = getStageGroundTheme(level.id);
  return {
    enemyCount: level.enemyWave.length,
    terrainPct: Math.round((terrain / total) * 100),
    wallPct: Math.round((walls / total) * 100),
    groundColor: theme.baseColor,
    groundLabel: theme.label,
  };
}

function getStageNumber(level: LevelDefinition, fallbackIndex: number): string {
  const match = /^stage-(\d+)$/i.exec(level.id);
  if (match) return match[1].padStart(2, '0');
  return String(fallbackIndex + 1).padStart(2, '0');
}

function getShortTitle(name: string): string {
  const stripped = name.replace(/^\d+\s+/, '').trim();
  return stripped.length > 0 ? stripped : name;
}

function hasTrainingStage(): boolean {
  return LEVELS.length > 0 && LEVELS[0].id === 'stage-00';
}

function getStagesForChapter(chapter: number): LevelDefinition[] {
  const hasTraining = hasTrainingStage();
  if (chapter === 0) {
    return hasTraining ? [LEVELS[0]] : LEVELS.slice(0, 1);
  }
  const offset = hasTraining ? 1 : 0;
  const start = offset + (chapter - 1) * 10;
  return LEVELS.slice(start, start + 10);
}

function drawSpawnMarker(
  ctx: CanvasRenderingContext2D,
  col: number,
  row: number,
  cellSize: number,
  strokeColor: string,
  fillColor: string,
  label: string,
): void {
  const x = col * cellSize;
  const y = row * cellSize;
  const size = cellSize * 2;
  const corner = Math.max(4, cellSize * 0.42);

  ctx.save();
  ctx.fillStyle = fillColor;
  ctx.fillRect(x + 1, y + 1, size - 2, size - 2);

  ctx.strokeStyle = strokeColor;
  ctx.lineWidth = Math.max(1.5, cellSize * 0.14);
  ctx.beginPath();
  // Top-left
  ctx.moveTo(x + 1.5, y + corner);
  ctx.lineTo(x + 1.5, y + 1.5);
  ctx.lineTo(x + corner, y + 1.5);
  // Top-right
  ctx.moveTo(x + size - corner, y + 1.5);
  ctx.lineTo(x + size - 1.5, y + 1.5);
  ctx.lineTo(x + size - 1.5, y + corner);
  // Bottom-left
  ctx.moveTo(x + 1.5, y + size - corner);
  ctx.lineTo(x + 1.5, y + size - 1.5);
  ctx.lineTo(x + corner, y + size - 1.5);
  // Bottom-right
  ctx.moveTo(x + size - corner, y + size - 1.5);
  ctx.lineTo(x + size - 1.5, y + size - 1.5);
  ctx.lineTo(x + size - 1.5, y + size - corner);
  ctx.stroke();

  ctx.font = `900 ${Math.max(8, Math.round(cellSize * 0.68))}px "JetBrains Mono", monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.82)';
  ctx.strokeText(label, x + size * 0.5, y + size * 0.52);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(label, x + size * 0.5, y + size * 0.52);
  ctx.restore();
}

function renderStageBattlefieldCanvas(
  level: LevelDefinition,
  assets: LoadedPreviewAssets,
  cellSize = 16,
): HTMLCanvasElement {
  const cols = level.cols;
  const rows = level.rows;
  const width = cols * cellSize;
  const height = rows * cellSize;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) return canvas;

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  const groundColor = getStageGroundColor(level.id);
  ctx.fillStyle = groundColor;
  ctx.fillRect(0, 0, width, height);

  // PASS 1: Real 256x256 seamless GroundThemes texture
  const groundTile = getStageGroundTile(level.id);
  const pattern = ctx.createPattern(groundTile, 'repeat');
  if (pattern) {
    ctx.fillStyle = pattern;
    ctx.fillRect(0, 0, width, height);
  } else {
    for (let y = 0; y < height; y += groundTile.height) {
      for (let x = 0; x < width; x += groundTile.width) {
        ctx.drawImage(groundTile, x, y);
      }
    }
  }

  const grid = level.grid;
  const tileAt = (r: number, c: number): string => {
    if (r < 0 || r >= rows || c < 0 || c >= cols) return '.';
    return grid[r]?.[c] ?? '.';
  };

  // PASS 1B: Ground-level biomes (RIVER, SNOW, SCORCHED_FOREST)
  const bleed = 0.35;
  for (let r = 0; r < rows; r += 1) {
    const y = r * cellSize;
    for (let c = 0; c < cols; c += 1) {
      const ch = tileAt(r, c);
      const x = c * cellSize;
      if (ch === 'W') {
        if (assets.images.river) {
          ctx.drawImage(assets.images.river, x, y, cellSize + bleed, cellSize + bleed);
        } else {
          ctx.fillStyle = '#0284c7';
          ctx.fillRect(x, y, cellSize, cellSize);
        }
        // Subtle shoreline trim where river meets dry ground
        ctx.fillStyle = 'rgba(12, 74, 110, 0.48)';
        const bank = Math.max(1.5, cellSize * 0.12);
        if (tileAt(r - 1, c) !== 'W') ctx.fillRect(x, y, cellSize, bank);
        if (tileAt(r + 1, c) !== 'W') ctx.fillRect(x, y + cellSize - bank, cellSize, bank);
        if (tileAt(r, c - 1) !== 'W') ctx.fillRect(x, y, bank, cellSize);
        if (tileAt(r, c + 1) !== 'W') ctx.fillRect(x + cellSize - bank, y, bank, cellSize);
      } else if (ch === 'I') {
        const snowList = assets.rotated.snow;
        const snowImg = snowList
          ? snowList[(c * 7 + r * 13) % snowList.length]
          : assets.images.snow;
        if (snowImg) {
          ctx.drawImage(snowImg, x, y, cellSize + bleed, cellSize + bleed);
        } else {
          ctx.fillStyle = '#f8fafc';
          ctx.fillRect(x, y, cellSize, cellSize);
        }
      } else if (ch === 'C') {
        if (assets.images.scorched) {
          ctx.drawImage(assets.images.scorched, x, y, cellSize, cellSize);
        } else {
          ctx.fillStyle = '#57534e';
          ctx.fillRect(x, y, cellSize, cellSize);
        }
      }
    }
  }

  // Soft forest undergrowth shadow
  ctx.fillStyle = 'rgba(20, 48, 26, 0.14)';
  for (let r = 0; r < rows; r += 1) {
    const y = r * cellSize;
    for (let c = 0; c < cols; c += 1) {
      if (tileAt(r, c) === 'F') {
        ctx.fillRect(c * cellSize + 1.5, y + 2, cellSize, cellSize);
      }
    }
  }

  // PASS 2: Subtle 2.5D SE drop shadows for elevated walls & Base HQ
  const shadowDx = cellSize * 0.18;
  const shadowDy = cellSize * 0.22;
  ctx.fillStyle = 'rgba(30, 44, 38, 0.22)';
  for (let r = 0; r < rows; r += 1) {
    const y = r * cellSize;
    for (let c = 0; c < cols; c += 1) {
      const ch = tileAt(r, c);
      if (ch === 'B' || ch === 'R' || ch === 'S' || ch === 'E') {
        ctx.fillRect(c * cellSize + shadowDx, y + shadowDy, cellSize, cellSize);
      }
    }
  }
  ctx.fillRect(
    level.baseGrid.col * cellSize + shadowDx,
    level.baseGrid.row * cellSize + shadowDy,
    cellSize * 2,
    cellSize * 2,
  );

  // PASS 3: Solid Walls (HD PNGs) & Golden Eagle HQ
  for (let r = 0; r < rows; r += 1) {
    const y = r * cellSize;
    for (let c = 0; c < cols; c += 1) {
      const ch = tileAt(r, c);
      const x = c * cellSize;
      if (ch === 'B') {
        if (assets.images.brick) {
          ctx.drawImage(assets.images.brick, x, y, cellSize, cellSize);
        } else {
          ctx.fillStyle = '#c2410c';
          ctx.fillRect(x, y, cellSize, cellSize);
        }
      } else if (ch === 'R') {
        if (assets.images.reinforced_3) {
          ctx.drawImage(assets.images.reinforced_3, x, y, cellSize, cellSize);
        } else {
          ctx.fillStyle = '#94a3b8';
          ctx.fillRect(x, y, cellSize, cellSize);
        }
      } else if (ch === 'S') {
        if (assets.images.steel) {
          ctx.drawImage(assets.images.steel, x, y, cellSize, cellSize);
        } else {
          ctx.fillStyle = '#e2e8f0';
          ctx.fillRect(x, y, cellSize, cellSize);
        }
      } else if (ch === 'E') {
        if (assets.images.energy) {
          ctx.drawImage(assets.images.energy, x, y, cellSize, cellSize);
        } else {
          ctx.fillStyle = '#2563eb';
          ctx.fillRect(x, y, cellSize, cellSize);
        }
      }
    }
  }

  // Eagle HQ 2x2
  const bx = level.baseGrid.col * cellSize;
  const by = level.baseGrid.row * cellSize;
  if (assets.images.eagle_alive) {
    ctx.drawImage(assets.images.eagle_alive, bx, by, cellSize * 2, cellSize * 2);
  } else {
    ctx.fillStyle = '#eab308';
    ctx.fillRect(bx, by, cellSize * 2, cellSize * 2);
  }

  // PASS 4: Initial Pickups (Stage 00 showcase & amphibious crates on water stages)
  if (level.initialPickups && level.initialPickups.length > 0) {
    for (let i = 0; i < level.initialPickups.length; i += 1) {
      const spec = level.initialPickups[i];
      const pickup: PickupState = {
        id: `preview_pickup_${i}`,
        kind: spec.kind,
        category: getPickupCategory(spec.kind),
        col: spec.col,
        row: spec.row,
        x: spec.col * cellSize,
        y: spec.row * cellSize,
        width: cellSize * 2,
        height: cellSize * 2,
        ttl: spec.ttl ?? null,
      };
      drawPickupCrateHD(ctx, pickup, 0.45);
    }
  }

  // PASS 5: Forest canopy (HD PNG with natural overhang)
  const forestOverhang = cellSize * 0.14;
  for (let r = 0; r < rows; r += 1) {
    const y = r * cellSize;
    for (let c = 0; c < cols; c += 1) {
      if (tileAt(r, c) !== 'F') continue;
      const x = c * cellSize;
      const forestList = assets.rotated.forest;
      const forestImg = forestList
        ? forestList[(c * 5 + r * 11) % forestList.length]
        : assets.images.forest;
      if (forestImg) {
        ctx.save();
        ctx.globalAlpha = 0.9;
        ctx.drawImage(
          forestImg,
          x - forestOverhang,
          y - forestOverhang,
          cellSize + forestOverhang * 2,
          cellSize + forestOverhang * 2,
        );
        ctx.restore();
      } else {
        ctx.fillStyle = 'rgba(21, 128, 61, 0.85)';
        ctx.fillRect(x, y, cellSize, cellSize);
      }
    }
  }

  // PASS 6: Subtle tactical spawn indicators (1P, 2P, Enemy spawns)
  drawSpawnMarker(
    ctx,
    level.playerSpawns[1].col,
    level.playerSpawns[1].row,
    cellSize,
    'rgba(245, 158, 11, 0.95)',
    'rgba(254, 243, 199, 0.34)',
    '1P',
  );
  drawSpawnMarker(
    ctx,
    level.playerSpawns[2].col,
    level.playerSpawns[2].row,
    cellSize,
    'rgba(16, 185, 129, 0.95)',
    'rgba(209, 250, 229, 0.34)',
    '2P',
  );
  for (const sp of level.enemySpawns) {
    drawSpawnMarker(
      ctx,
      sp.col,
      sp.row,
      cellSize,
      'rgba(220, 38, 38, 0.9)',
      'rgba(254, 202, 202, 0.28)',
      'E',
    );
  }

  return canvas;
}

function buildStatPills(stats: StageStats, compact = false): HTMLDivElement {
  const wrap = el('div', 'stat-pills');

  const enemyPill = el('span', 'stat-pill is-enemy', `${stats.enemyCount} 敌`);
  const covPill = el(
    'span',
    'stat-pill is-cov',
    compact ? `覆盖 ${stats.terrainPct}%` : `地形 ${stats.terrainPct}% · 掩体 ${stats.wallPct}%`,
  );

  const groundPill = el('span', 'stat-pill');
  const swatch = el('span', 'ground-swatch');
  swatch.style.background = stats.groundColor;
  groundPill.append(swatch, document.createTextNode(stats.groundLabel));

  wrap.append(enemyPill, covPill, groundPill);
  return wrap;
}

function buildLegendStrip(): HTMLDivElement {
  const strip = el('div', 'legend-strip');
  const items: ReadonlyArray<[string, string]> = [
    ['#c2410c', '砖墙'],
    ['#94a3b8', '加固砖'],
    ['#e2e8f0', '钢板'],
    ['#2563eb', '能量墙'],
    ['#15803d', '树林'],
    ['#0284c7', '河流'],
    ['#f8fafc', '雪地'],
    ['#eab308', '基地'],
  ];
  for (const [color, label] of items) {
    const chip = el('span', 'legend-chip');
    const dot = el('span', 'legend-dot');
    dot.style.background = color;
    chip.append(dot, document.createTextNode(label));
    strip.append(chip);
  }
  return strip;
}

function resolveStageParam(param: string): { level: LevelDefinition; index: number } | null {
  const normalized = param.trim().toLowerCase();
  let idx = LEVELS.findIndex((l) => l.id.toLowerCase() === normalized);
  if (idx >= 0) return { level: LEVELS[idx], index: idx };

  const num = Number.parseInt(normalized.replace(/^stage-/, ''), 10);
  if (Number.isFinite(num)) {
    const byId = `stage-${String(num).padStart(2, '0')}`;
    idx = LEVELS.findIndex((l) => l.id.toLowerCase() === byId);
    if (idx >= 0) return { level: LEVELS[idx], index: idx };
    if (num >= 0 && num < LEVELS.length) {
      return { level: LEVELS[num], index: num };
    }
  }
  return null;
}

function renderSingleStageMode(
  root: HTMLElement,
  stageParam: string,
  assets: LoadedPreviewAssets,
): void {
  document.body.className = 'mode-single';
  const resolved = resolveStageParam(stageParam) ?? (LEVELS[0] ? { level: LEVELS[0], index: 0 } : null);
  if (!resolved) {
    root.textContent = `Stage "${stageParam}" not found.`;
    return;
  }

  const { level, index } = resolved;
  const stats = computeStageStats(level);
  const stageNum = getStageNumber(level, index);

  document.title = `坦克大战 2004 — ${level.name}`;

  const header = el('div', 'single-header');
  const titleGroup = el('div', 'single-title-group');

  const badge = el(
    'span',
    level.id === 'stage-00' ? 'stage-badge is-training' : 'stage-badge',
    `STAGE ${stageNum}`,
  );
  const nameWrap = el('div', 'single-name-wrap');
  nameWrap.append(
    el('div', 'single-name', getShortTitle(level.name)),
    el('div', 'single-desc', level.description),
  );
  titleGroup.append(badge, nameWrap);

  header.append(titleGroup, buildStatPills(stats, false));

  const frame = el('div', 'single-frame');
  const canvas = renderStageBattlefieldCanvas(level, assets, 16);
  frame.append(canvas);

  root.append(header, frame);
}

function renderChapterZeroMode(
  root: HTMLElement,
  assets: LoadedPreviewAssets,
): void {
  document.body.className = 'mode-chapter-zero';
  document.title = '坦克大战 2004 — 00 装备靶场 & 全战役总览';

  const stage0 = LEVELS[0];
  const header = el('div', 'poster-header');
  const left = el('div');
  left.append(
    el('h1', '', '坦克大战 2004 — 00 装备靶场 & 50+1 战役总览'),
    el('div', 'poster-sub', `共 ${LEVELS.length} 关 · 每关独立定制地面贴图 · 全 7 种地形 · 强化灰砖+钢板顶盖老鹰基地`),
  );
  header.append(left, buildLegendStrip());
  root.append(header);

  if (stage0) {
    const stats = computeStageStats(stage0);
    const heroCard = el('div', 'ch0-hero-card');
    const head = el('div', 'stage-card-head');
    const title = el('div', 'stage-card-title');
    title.append(
      el('span', 'stage-badge is-training', 'STAGE 00'),
      document.createTextNode(`${stage0.name} — ${stage0.description}`),
    );
    head.append(title, buildStatPills(stats, false));
    const canvas = renderStageBattlefieldCanvas(stage0, assets, 16);
    heroCard.append(head, canvas);
    root.append(heroCard);
  }

  // 5-Chapter Index Table
  const summaryGrid = el('div', 'ch0-summary-grid');
  for (const ch of CHAPTER_INFOS) {
    const box = el('div', 'ch0-chapter-box');
    box.append(el('div', 'ch0-chapter-title', `${ch.title} (${ch.range})`));
    const stages = getStagesForChapter(ch.chapter);
    for (const st of stages) {
      const stStats = computeStageStats(st);
      const row = el('div', 'ch0-stage-row');
      const rLeft = el('div', 'ch0-stage-row-left');
      const sw = el('span', 'ground-swatch');
      sw.style.background = stStats.groundColor;
      rLeft.append(sw, document.createTextNode(st.name));
      row.append(
        rLeft,
        el('span', 'ch0-stage-row-meta', `${stStats.enemyCount}敌·${stStats.terrainPct}%`),
      );
      box.append(row);
    }
    summaryGrid.append(box);
  }
  root.append(summaryGrid);

  // All 51 Unique Ground Theme Swatch Grid
  const palettePanel = el('div', 'ch0-palette-panel');
  palettePanel.append(
    el('div', 'ch0-palette-title', `全 ${LEVELS.length} 关独立地面配色与底图索引（零重复）`),
  );
  const palGrid = el('div', 'ch0-palette-grid');
  for (let i = 0; i < LEVELS.length; i += 1) {
    const lvl = LEVELS[i];
    const theme = getStageGroundTheme(lvl.id);
    const cell = el('div', 'ch0-swatch-cell');
    const swBox = el('div', 'ch0-swatch-box');
    swBox.style.background = theme.baseColor;
    cell.append(
      swBox,
      el('div', '', getStageNumber(lvl, i)),
      el('div', '', theme.label),
    );
    palGrid.append(cell);
  }
  palettePanel.append(palGrid);
  root.append(palettePanel);
}

function renderChapterMode(
  root: HTMLElement,
  chapterNum: number,
  assets: LoadedPreviewAssets,
): void {
  if (chapterNum === 0) {
    renderChapterZeroMode(root, assets);
    return;
  }

  document.body.className = 'mode-chapter';
  const info = CHAPTER_INFOS.find((c) => c.chapter === chapterNum) ?? CHAPTER_INFOS[0];
  document.title = `坦克大战 2004 — ${info.title} (${info.range})`;

  const header = el('div', 'poster-header');
  const left = el('div');
  left.append(
    el('h1', '', `坦克大战 2004 — ${info.title} (${info.range})`),
    el('div', 'poster-sub', info.subtitle),
  );
  header.append(left, buildLegendStrip());
  root.append(header);

  const grid = el('div', 'chapter-grid');
  const stages = getStagesForChapter(chapterNum);

  for (let i = 0; i < stages.length; i += 1) {
    const level = stages[i];
    const stats = computeStageStats(level);
    const globalIdx = LEVELS.indexOf(level);
    const stageNum = getStageNumber(level, globalIdx >= 0 ? globalIdx : i);

    const card = el('div', 'stage-card');
    const head = el('div', 'stage-card-head');

    const title = el('div', 'stage-card-title');
    title.append(
      el('span', 'stage-badge', stageNum),
      document.createTextNode(getShortTitle(level.name)),
    );
    head.append(title, buildStatPills(stats, true));

    const canvasWrap = el('div', 'stage-card-canvas-wrap');
    const canvas = renderStageBattlefieldCanvas(level, assets, 16);
    canvasWrap.append(canvas);

    card.append(head, canvasWrap);
    grid.append(card);
  }

  root.append(grid);
}

function renderInteractiveGalleryMode(
  root: HTMLElement,
  assets: LoadedPreviewAssets,
): void {
  document.body.className = 'mode-gallery';
  document.title = `坦克大战 2004 — 全部 ${LEVELS.length} 关实机预览画廊`;

  const shell = el('div', 'gallery-shell');
  const toolbar = el('div', 'gallery-toolbar');
  toolbar.append(el('h1', '', `坦克大战 2004 · 全部 ${LEVELS.length} 关可视化 Review 画廊`));

  const filterBar = el('div', 'filter-bar');
  const grid = el('div', 'gallery-grid');

  let activeFilter: 'all' | number = 'all';

  const filters: ReadonlyArray<{ key: 'all' | number; label: string }> = [
    { key: 'all', label: `全部 (${LEVELS.length})` },
    ...(hasTrainingStage() ? [{ key: 0 as const, label: '00 装备靶场' }] : []),
    ...CHAPTER_INFOS.map((c) => ({ key: c.chapter, label: `第${c.chapter}章 ${c.range}` })),
  ];

  const renderGrid = (): void => {
    filterBar.innerHTML = '';
    for (const f of filters) {
      const btn = el(
        'button',
        f.key === activeFilter ? 'filter-btn is-active' : 'filter-btn',
        f.label,
      );
      btn.type = 'button';
      btn.addEventListener('click', () => {
        activeFilter = f.key;
        renderGrid();
      });
      filterBar.append(btn);
    }

    // Quick poster links for chapter review
    const posterLink = el(
      'a',
      'filter-btn',
      activeFilter === 'all' ? '📄 00总览海报' : `📄 本章海报`,
    );
    posterLink.href = `?chapter=${activeFilter === 'all' ? 0 : activeFilter}`;
    filterBar.append(posterLink);

    grid.innerHTML = '';
    const list =
      activeFilter === 'all'
        ? LEVELS
        : getStagesForChapter(activeFilter);

    for (let i = 0; i < list.length; i += 1) {
      const level = list[i];
      const stats = computeStageStats(level);
      const globalIdx = LEVELS.indexOf(level);
      const stageNum = getStageNumber(level, globalIdx >= 0 ? globalIdx : i);

      const card = el('a', 'gallery-card');
      card.href = `?stage=${encodeURIComponent(level.id)}`;

      const head = el('div', 'stage-card-head');
      const title = el('div', 'stage-card-title');
      title.append(
        el(
          'span',
          level.id === 'stage-00' ? 'stage-badge is-training' : 'stage-badge',
          `STAGE ${stageNum}`,
        ),
        document.createTextNode(getShortTitle(level.name)),
      );
      head.append(title, buildStatPills(stats, false));

      const canvas = renderStageBattlefieldCanvas(level, assets, 12);
      const desc = el('div', 'gallery-card-desc', level.description);

      card.append(head, canvas, desc);
      grid.append(card);
    }
  };

  toolbar.append(filterBar);
  shell.append(toolbar, grid);
  root.append(shell);
  renderGrid();
}

async function main(): Promise<void> {
  const root = document.getElementById('root');
  if (!root) return;

  const assets = await loadAllPreviewAssets();
  const params = new URLSearchParams(window.location.search);
  const stageParam = params.get('stage');
  const chapterParam = params.get('chapter');

  if (stageParam !== null && stageParam.trim().length > 0) {
    renderSingleStageMode(root, stageParam, assets);
  } else if (chapterParam !== null && chapterParam.trim().length > 0) {
    const chNum = Number.parseInt(chapterParam, 10);
    renderChapterMode(root, Number.isFinite(chNum) ? Math.max(0, Math.min(5, chNum)) : 1, assets);
  } else {
    renderInteractiveGalleryMode(root, assets);
  }

  // Wait 2 animation frames so Chromium flushes all canvas draws before headless screenshot capture
  await new Promise<void>((resolve) => {
    requestAnimationFrame(() => {
      requestAnimationFrame(() => resolve());
    });
  });
  document.body.dataset.ready = '1';
}

void main();
