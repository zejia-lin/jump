import type { GameMode, LevelSummary } from '../core/types.ts';
import type { KeyBindingsConfig } from '../input/KeyBindings.ts';
import { KeyBindingsManager, formatKeyCode } from '../input/KeyBindings.ts';

export interface TitleOverlayOptions {
  levels: readonly LevelSummary[];
  keyBindings: KeyBindingsManager;
  initialLevelIndex?: number;
  onStartGame: (mode: GameMode, levelIndex: number) => void;
  onOpenKeySettings: () => void;
}

export class TitleOverlay {
  private readonly container: HTMLElement;
  private readonly options: TitleOverlayOptions;
  private readonly keyBindings: KeyBindingsManager;

  private readonly root: HTMLDivElement;
  private readonly stageGrid: HTMLDivElement;
  private readonly keySummary: HTMLDivElement;

  private levels: readonly LevelSummary[];
  private selectedLevelIndex: number;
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

    this.root = document.createElement('div');
    this.root.className = 't2004-overlay t2004-title-overlay';

    const card = document.createElement('div');
    card.className = 't2004-title-card';

    const hero = document.createElement('header');
    hero.className = 't2004-title-hero';

    const kicker = document.createElement('div');
    kicker.className = 't2004-title-kicker';
    kicker.textContent = 'ARMORED COMMAND • 2D TACTICAL ENGINE';

    const heading = document.createElement('h1');
    heading.className = 't2004-title-logo';
    heading.innerHTML = 'TANK <span>2004</span>';

    const tagline = document.createElement('p');
    tagline.className = 't2004-title-tagline';
    tagline.textContent =
      'Defend the Eagle HQ • 7 Tactical Terrains • Dual-Player Same-Screen Co-op';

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

    const stageHeading = document.createElement('div');
    stageHeading.className = 't2004-section-label';
    stageHeading.textContent = 'SELECT OPERATION STAGE';

    this.stageGrid = document.createElement('div');
    this.stageGrid.className = 't2004-stage-grid';

    stageSection.append(stageHeading, this.stageGrid);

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
    this.renderStages();
  }

  destroy(): void {
    this.unsubscribeBindings();
    this.root.remove();
  }

  private renderStages(): void {
    this.stageGrid.innerHTML = '';

    if (this.levels.length === 0) {
      const empty = document.createElement('div');
      empty.className = 't2004-stage-empty';
      empty.textContent = 'No stages loaded.';
      this.stageGrid.append(empty);
      return;
    }

    for (let i = 0; i < this.levels.length; i += 1) {
      const level = this.levels[i];
      const item = document.createElement('button');
      item.type = 'button';
      item.className = 't2004-stage-card';
      if (i === this.selectedLevelIndex) {
        item.classList.add('is-selected');
      }

      const top = document.createElement('div');
      top.className = 't2004-stage-card-top';

      const badge = document.createElement('span');
      badge.className = 't2004-stage-num';
      badge.textContent = `STAGE ${String(level.index + 1).padStart(2, '0')}`;

      const meta = document.createElement('span');
      meta.className = 't2004-stage-meta';
      meta.textContent = `${level.totalEnemies} ENEMIES • ${Math.floor(level.cols / 2)}×${Math.floor(level.rows / 2)}`;

      top.append(badge, meta);

      const name = document.createElement('div');
      name.className = 't2004-stage-name';
      name.textContent = level.name;

      const desc = document.createElement('div');
      desc.className = 't2004-stage-desc';
      desc.textContent = level.description;

      item.append(top, name, desc);
      item.addEventListener('click', () => {
        this.selectedLevelIndex = i;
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
