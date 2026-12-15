import { LEVELS, type LevelDefinition } from '../core/config/levels.ts';
import type { GameMode, LevelSummary } from '../core/types.ts';
import type { KeyBindingsConfig } from '../input/KeyBindings.ts';
import { KeyBindingsManager, formatKeyCode } from '../input/KeyBindings.ts';
import { getStageGroundColor } from '../render2d/GroundThemes.ts';

export interface TitleOverlayOptions {
  levels: readonly LevelSummary[];
  keyBindings: KeyBindingsManager;
  initialLevelIndex?: number;
  onStartGame: (mode: GameMode, levelIndex: number) => void;
  onOpenKeySettings: () => void;
}

interface ChapterTabSpec {
  chapter: number;
  label: string;
  range: string;
}

const CHAPTER_TABS: readonly ChapterTabSpec[] = [
  { chapter: 1, label: '第1章', range: '01-10' },
  { chapter: 2, label: '第2章', range: '11-20' },
  { chapter: 3, label: '第3章', range: '21-30' },
  { chapter: 4, label: '第4章', range: '31-40' },
  { chapter: 5, label: '第5章', range: '41-50' },
];

const MINIMAP_TILE_COLORS: Readonly<Record<string, string>> = {
  B: '#c2410c', // terracotta brick
  R: '#94a3b8', // grey reinforced
  S: '#e2e8f0', // bright steel
  E: '#2563eb', // electric blue energy wall
  F: '#15803d', // forest green
  C: '#57534e', // scorched forest
  W: '#0284c7', // river cyan
  I: '#f8fafc', // snow
  Q: '#eab308', // gold eagle HQ
};

function findLevelDefinition(level: LevelSummary): LevelDefinition | undefined {
  return LEVELS.find((entry) => entry.id === level.id) ?? LEVELS[level.index];
}

function getStageNumber(level: LevelSummary): string {
  const match = /^stage-(\d+)$/i.exec(level.id);
  if (match) {
    return match[1].padStart(2, '0');
  }
  return String(level.index + 1).padStart(2, '0');
}

function getShortStageName(level: LevelSummary): string {
  const stripped = level.name.replace(/^\d+\s+/, '').trim();
  return stripped.length > 0 ? stripped : level.name;
}

function renderStageMinimapCanvas(
  def: LevelDefinition | undefined,
  levelId: string,
  width = 128,
  height = 84,
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return canvas;
  }

  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = getStageGroundColor(levelId);
  ctx.fillRect(0, 0, width, height);

  if (!def || def.grid.length === 0) {
    return canvas;
  }

  const rows = def.rows || def.grid.length;
  const cols = def.cols || (def.grid[0]?.length ?? 64);
  const cellW = width / cols;
  const cellH = height / rows;

  for (let r = 0; r < rows; r += 1) {
    const line = def.grid[r];
    if (!line) continue;
    const py = Math.floor(r * cellH);
    const ph = Math.max(1, Math.ceil((r + 1) * cellH) - py);
    for (let c = 0; c < cols; c += 1) {
      const ch = line[c];
      if (!ch || ch === '.') continue;
      const color = MINIMAP_TILE_COLORS[ch];
      if (!color) continue;
      const px = Math.floor(c * cellW);
      const pw = Math.max(1, Math.ceil((c + 1) * cellW) - px);
      ctx.fillStyle = color;
      ctx.fillRect(px, py, pw, ph);
    }
  }

  // Highlight the 2x2 Golden Eagle HQ so it reads clearly on every thumbnail
  if (def.baseGrid) {
    const bx = Math.floor(def.baseGrid.col * cellW);
    const by = Math.floor(def.baseGrid.row * cellH);
    const bw = Math.max(2, Math.ceil((def.baseGrid.col + 2) * cellW) - bx);
    const bh = Math.max(2, Math.ceil((def.baseGrid.row + 2) * cellH) - by);
    ctx.fillStyle = '#eab308';
    ctx.fillRect(bx, by, bw, bh);
    if (bw >= 4 && bh >= 4) {
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(bx + 1, by + 1, bw - 2, bh - 2);
    }
  }

  return canvas;
}

export class TitleOverlay {
  private readonly container: HTMLElement;
  private readonly options: TitleOverlayOptions;
  private readonly keyBindings: KeyBindingsManager;

  private readonly root: HTMLDivElement;
  private readonly selectedSummary: HTMLDivElement;
  private readonly chapterTabs: HTMLDivElement;
  private readonly stageGrid: HTMLDivElement;
  private readonly keySummary: HTMLDivElement;

  private levels: readonly LevelSummary[];
  private selectedLevelIndex: number;
  private activeChapter: number;
  private visible = true;
  private readonly unsubscribeBindings: () => void;

  constructor(container: HTMLElement, options: TitleOverlayOptions) {
    this.container = container;
    this.options = options;
    this.keyBindings = options.keyBindings;
    this.levels = options.levels;
    this.selectedLevelIndex = Math.max(
      0,
      Math.min(options.initialLevelIndex ?? 0, Math.max(0, options.levels.length - 1)),
    );
    this.activeChapter = this.computeInitialChapter(this.selectedLevelIndex);

    this.root = document.createElement('div');
    this.root.className = 't2004-overlay t2004-title-overlay';

    const card = document.createElement('div');
    card.className = 't2004-title-card';

    const hero = document.createElement('header');
    hero.className = 't2004-title-hero';

    const kicker = document.createElement('div');
    kicker.className = 't2004-title-kicker';
    kicker.textContent = 'ARMORED COMMAND • 50+1 CAMPAIGN ENGINE';

    const heading = document.createElement('h1');
    heading.className = 't2004-title-logo';
    heading.innerHTML = 'TANK <span>2004</span>';

    const tagline = document.createElement('p');
    tagline.className = 't2004-title-tagline';
    tagline.textContent =
      'Defend the Eagle HQ • 50+1 Unique Battlegrounds • Dual-Player Same-Screen Co-op';

    hero.append(kicker, heading, tagline);

    const modeSection = document.createElement('div');
    modeSection.className = 't2004-title-actions';

    const btn1P = document.createElement('button');
    btn1P.type = 'button';
    btn1P.className = 't2004-btn t2004-btn-1p t2004-btn-lg';
    btn1P.innerHTML =
      '<span class="t2004-btn-title">1 PLAYER</span><span class="t2004-btn-sub">Solo Campaign</span>';
    btn1P.addEventListener('click', () => {
      this.options.onStartGame('1P', this.selectedLevelIndex);
    });

    const btn2P = document.createElement('button');
    btn2P.type = 'button';
    btn2P.className = 't2004-btn t2004-btn-2p t2004-btn-lg';
    btn2P.innerHTML =
      '<span class="t2004-btn-title">2 PLAYERS</span><span class="t2004-btn-sub">Same-Screen Co-op</span>';
    btn2P.addEventListener('click', () => {
      this.options.onStartGame('2P', this.selectedLevelIndex);
    });

    const btnKeys = document.createElement('button');
    btnKeys.type = 'button';
    btnKeys.className = 't2004-btn t2004-btn-secondary t2004-btn-lg';
    btnKeys.innerHTML =
      '<span class="t2004-btn-title">KEY SETTINGS</span><span class="t2004-btn-sub">Rebind 1P / 2P</span>';
    btnKeys.addEventListener('click', () => {
      this.options.onOpenKeySettings();
    });

    modeSection.append(btn1P, btn2P, btnKeys);

    const stageSection = document.createElement('section');
    stageSection.className = 't2004-stage-section';

    const stageHeader = document.createElement('div');
    stageHeader.className = 't2004-stage-header';

    const stageHeading = document.createElement('div');
    stageHeading.className = 't2004-section-label';
    stageHeading.textContent = 'SELECT OPERATION STAGE';

    this.selectedSummary = document.createElement('div');
    this.selectedSummary.className = 't2004-selected-summary';

    stageHeader.append(stageHeading, this.selectedSummary);

    this.chapterTabs = document.createElement('div');
    this.chapterTabs.className = 't2004-chapter-tabs';

    this.stageGrid = document.createElement('div');
    this.stageGrid.className = 't2004-stage-grid';

    stageSection.append(stageHeader, this.chapterTabs, this.stageGrid);

    this.keySummary = document.createElement('div');
    this.keySummary.className = 't2004-title-keybar';

    card.append(hero, modeSection, stageSection, this.keySummary);
    this.root.append(card);
    this.container.append(this.root);

    this.unsubscribeBindings = this.keyBindings.subscribe((bindings) => {
      this.renderKeySummary(bindings);
    });

    this.renderStages();
    this.renderKeySummary(this.keyBindings.getBindings());
  }

  show(): void {
    this.visible = true;
    this.root.classList.remove('t2004-hidden');
  }

  hide(): void {
    this.visible = false;
    this.root.classList.add('t2004-hidden');
  }

  isVisible(): boolean {
    return this.visible;
  }

  setLevels(levels: readonly LevelSummary[]): void {
    this.levels = levels;
    if (this.selectedLevelIndex >= levels.length) {
      this.selectedLevelIndex = Math.max(0, levels.length - 1);
    }
    this.activeChapter = this.computeInitialChapter(this.selectedLevelIndex);
    this.renderStages();
  }

  getSelectedLevelIndex(): number {
    return this.selectedLevelIndex;
  }

  setSelectedLevelIndex(index: number): void {
    if (index < 0 || index >= this.levels.length) {
      return;
    }
    this.selectedLevelIndex = index;
    this.activeChapter = this.getChapterForIndex(index);
    this.renderStages();
  }

  destroy(): void {
    this.unsubscribeBindings();
    this.root.remove();
  }

  private hasTrainingStage(): boolean {
    return this.levels.length > 0 && this.levels[0].id === 'stage-00';
  }

  private getChapterForIndex(index: number): number {
    if (this.hasTrainingStage()) {
      if (index === 0) return 0;
      return Math.floor((index - 1) / 10) + 1;
    }
    return Math.floor(index / 10) + 1;
  }

  private computeInitialChapter(selectedIndex: number): number {
    if (this.hasTrainingStage()) {
      // Show Chapter 1's 5x2 minimap grid immediately on initial load when Stage 00 is selected,
      // while keeping the Stage 00 pill highlighted so players see both right away.
      if (selectedIndex === 0 && this.levels.length > 1) {
        return 1;
      }
      return this.getChapterForIndex(selectedIndex);
    }
    return 1;
  }

  private getChapterIndices(chapter: number): number[] {
    const hasTraining = this.hasTrainingStage();
    if (hasTraining && chapter === 0) {
      return this.levels.length > 0 ? [0] : [];
    }
    const offset = hasTraining ? 1 : 0;
    const start = offset + (chapter - 1) * 10;
    const end = Math.min(this.levels.length, start + 10);
    const result: number[] = [];
    for (let i = start; i < end; i += 1) {
      result.push(i);
    }
    return result;
  }

  private renderSelectedSummary(): void {
    const selected = this.levels[this.selectedLevelIndex];
    if (!selected) {
      this.selectedSummary.textContent = '';
      this.selectedSummary.style.display = 'none';
      return;
    }
    this.selectedSummary.style.display = 'inline-flex';
    const num = getStageNumber(selected);
    const shortName = getShortStageName(selected);
    this.selectedSummary.textContent = `当前关卡: ${num} ${shortName} · ${selected.totalEnemies} 敌`;
  }

  private renderChapterTabs(): void {
    this.chapterTabs.innerHTML = '';
    if (this.levels.length === 0) {
      return;
    }

    const hasTraining = this.hasTrainingStage();
    const selectedChapter = this.getChapterForIndex(this.selectedLevelIndex);

    if (hasTraining) {
      const stage0 = this.levels[0];
      const trainBtn = document.createElement('button');
      trainBtn.type = 'button';
      trainBtn.className = 't2004-chapter-tab is-training';
      if (this.selectedLevelIndex === 0) {
        trainBtn.classList.add('is-selected');
      }
      if (this.activeChapter === 0) {
        trainBtn.classList.add('is-active');
      }
      trainBtn.title = `${stage0.name} — ${stage0.description}`;

      const miniCanvas = renderStageMinimapCanvas(
        findLevelDefinition(stage0),
        stage0.id,
        64,
        42,
      );
      miniCanvas.className = 't2004-chapter-tab-mini';

      const textSpan = document.createElement('span');
      textSpan.textContent = '00 装备靶场';

      trainBtn.append(miniCanvas, textSpan);
      trainBtn.addEventListener('click', () => {
        this.selectedLevelIndex = 0;
        this.activeChapter = 0;
        this.renderStages();
      });
      this.chapterTabs.append(trainBtn);
    }

    const offset = hasTraining ? 1 : 0;
    const totalCampaign = Math.max(0, this.levels.length - offset);
    const availableChapters = Math.max(1, Math.ceil(totalCampaign / 10));

    for (const tab of CHAPTER_TABS) {
      if (tab.chapter > availableChapters) continue;
      const indices = this.getChapterIndices(tab.chapter);
      if (indices.length === 0) continue;

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 't2004-chapter-tab';
      if (this.activeChapter === tab.chapter) {
        btn.classList.add('is-active');
      }

      const label = document.createElement('span');
      label.textContent = `${tab.label} ${tab.range}`;
      btn.append(label);

      if (selectedChapter === tab.chapter) {
        const dot = document.createElement('span');
        dot.className = 't2004-chapter-tab-dot';
        dot.title = '当前所选关卡在此章节';
        btn.append(dot);
      }

      btn.addEventListener('click', () => {
        this.activeChapter = tab.chapter;
        this.renderStages();
      });
      this.chapterTabs.append(btn);
    }
  }

  private renderStages(): void {
    this.renderSelectedSummary();
    this.renderChapterTabs();
    this.stageGrid.innerHTML = '';
    this.stageGrid.classList.remove('is-single');

    if (this.levels.length === 0) {
      const empty = document.createElement('div');
      empty.className = 't2004-stage-empty';
      empty.textContent = 'No stages loaded.';
      this.stageGrid.append(empty);
      return;
    }

    const indices = this.getChapterIndices(this.activeChapter);
    if (indices.length === 0) {
      this.activeChapter = this.hasTrainingStage() ? 0 : 1;
      return;
    }

    // Featured wide card for Stage 00 (00 装备靶场)
    if (this.hasTrainingStage() && this.activeChapter === 0) {
      this.stageGrid.classList.add('is-single');
      const idx = 0;
      const level = this.levels[idx];
      const def = findLevelDefinition(level);

      const card = document.createElement('button');
      card.type = 'button';
      card.className = 't2004-stage-card t2004-stage-card-featured';
      if (this.selectedLevelIndex === idx) {
        card.classList.add('is-selected');
      }

      const mapWrap = document.createElement('div');
      mapWrap.className = 't2004-stage-minimap-wrap';
      const canvas = renderStageMinimapCanvas(def, level.id, 256, 168);
      canvas.className = 't2004-stage-minimap';
      mapWrap.append(canvas);

      const body = document.createElement('div');
      body.className = 't2004-stage-featured-body';

      const top = document.createElement('div');
      top.className = 't2004-stage-card-top';
      const badge = document.createElement('span');
      badge.className = 't2004-stage-num';
      badge.textContent = 'STAGE 00 · TRAINING GROUND';
      const meta = document.createElement('span');
      meta.className = 't2004-stage-meta';
      meta.textContent = `${level.totalEnemies} ENEMIES • ${Math.floor(level.cols / 2)}×${Math.floor(level.rows / 2)}`;
      top.append(badge, meta);

      const title = document.createElement('div');
      title.className = 't2004-stage-featured-title';
      title.textContent = level.name;

      const desc = document.createElement('div');
      desc.className = 't2004-stage-desc';
      desc.textContent = level.description;

      const tags = document.createElement('div');
      tags.className = 't2004-stage-featured-tags';
      for (const t of ['4 种特殊副武器', '5 种通用装备', '17 种经典宝物', '全 7 种战术地形']) {
        const pill = document.createElement('span');
        pill.className = 't2004-stage-featured-tag';
        pill.textContent = t;
        tags.append(pill);
      }

      body.append(top, title, desc, tags);
      card.append(mapWrap, body);
      card.addEventListener('click', () => {
        this.selectedLevelIndex = idx;
        this.renderStages();
      });

      this.stageGrid.append(card);
      return;
    }

    // Crisp 5x2 grid for Chapter 1..5 (10 stages per chapter)
    for (const idx of indices) {
      const level = this.levels[idx];
      const def = findLevelDefinition(level);

      const item = document.createElement('button');
      item.type = 'button';
      item.className = 't2004-stage-card';
      item.title = `${level.name} (${level.totalEnemies} 敌)\n${level.description}`;
      if (idx === this.selectedLevelIndex) {
        item.classList.add('is-selected');
      }

      const top = document.createElement('div');
      top.className = 't2004-stage-card-top';

      const badge = document.createElement('span');
      badge.className = 't2004-stage-num';
      badge.textContent = `STAGE ${getStageNumber(level)}`;

      const meta = document.createElement('span');
      meta.className = 't2004-stage-meta';
      meta.textContent = `${level.totalEnemies} 敌`;

      top.append(badge, meta);

      const mapWrap = document.createElement('div');
      mapWrap.className = 't2004-stage-minimap-wrap';
      const canvas = renderStageMinimapCanvas(def, level.id, 128, 84);
      canvas.className = 't2004-stage-minimap';
      mapWrap.append(canvas);

      const name = document.createElement('div');
      name.className = 't2004-stage-name';
      name.textContent = getShortStageName(level);

      item.append(top, mapWrap, name);
      item.addEventListener('click', () => {
        this.selectedLevelIndex = idx;
        this.renderStages();
      });

      this.stageGrid.append(item);
    }
  }

  private renderKeySummary(bindings: KeyBindingsConfig): void {
    this.keySummary.innerHTML = '';

    const p1 = bindings[1];
    const p2 = bindings[2];

    const p2Fire1 =
      p2.FIRE_PRIMARY === 'Numpad1' && !this.keyBindings.isCodeBound('Comma')
        ? `${formatKeyCode(p2.FIRE_PRIMARY)} / ,`
        : formatKeyCode(p2.FIRE_PRIMARY);
    const p2Fire2 =
      p2.FIRE_SECONDARY === 'Numpad2' && !this.keyBindings.isCodeBound('Period')
        ? `${formatKeyCode(p2.FIRE_SECONDARY)} / .`
        : formatKeyCode(p2.FIRE_SECONDARY);

    const p1Pill = document.createElement('div');
    p1Pill.className = 't2004-keybar-item';
    p1Pill.innerHTML = `<span class="t2004-player-tag t2004-tag-p1">1P</span>
      <span>Move <b>${formatKeyCode(p1.UP)}${formatKeyCode(p1.LEFT)}${formatKeyCode(p1.DOWN)}${formatKeyCode(p1.RIGHT)}</b></span>
      <span>Fire <b>${formatKeyCode(p1.FIRE_PRIMARY)}</b></span>
      <span>Sec <b>${formatKeyCode(p1.FIRE_SECONDARY)}</b></span>`;

    const p2Pill = document.createElement('div');
    p2Pill.className = 't2004-keybar-item';
    p2Pill.innerHTML = `<span class="t2004-player-tag t2004-tag-p2">2P</span>
      <span>Move <b>${formatKeyCode(p2.UP)}${formatKeyCode(p2.LEFT)}${formatKeyCode(p2.DOWN)}${formatKeyCode(p2.RIGHT)}</b></span>
      <span>Fire <b>${p2Fire1}</b></span>
      <span>Sec <b>${p2Fire2}</b></span>`;

    const pausePill = document.createElement('div');
    pausePill.className = 't2004-keybar-item';
    pausePill.innerHTML = `<span>Pause <b>Esc / P</b></span>`;

    this.keySummary.append(p1Pill, p2Pill, pausePill);
  }
}
