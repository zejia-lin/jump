import type { GameSnapshot, GameStatus } from '../core/types.ts';

export interface PauseAndResultOverlayOptions {
  onResume: () => void;
  onOpenKeySettings: () => void;
  onRestart: () => void;
  onNextStage: () => void;
  onMainMenu: () => void;
}

export class PauseAndResultOverlay {
  private readonly container: HTMLElement;
  private readonly options: PauseAndResultOverlayOptions;
  private readonly root: HTMLDivElement;
  private readonly card: HTMLDivElement;

  private lastStateKey = '';

  constructor(container: HTMLElement, options: PauseAndResultOverlayOptions) {
    this.container = container;
    this.options = options;

    this.root = document.createElement('div');
    this.root.className = 't2004-overlay t2004-result-overlay t2004-hidden';

    this.card = document.createElement('div');
    this.card.className = 't2004-result-card';

    this.root.append(this.card);
    this.container.append(this.root);
  }

  sync(snapshot: GameSnapshot, hasNextLevel = false): void {
    const status = snapshot.status;
    if (status !== 'PAUSED' && status !== 'STAGE_CLEAR' && status !== 'GAME_OVER') {
      this.hide();
      return;
    }

    const stateKey = [
      status,
      snapshot.mode,
      snapshot.levelIndex,
      snapshot.levelName,
      snapshot.score[1],
      snapshot.score[2],
      snapshot.gameOverReason ?? '',
      hasNextLevel ? 1 : 0,
    ].join('|');

    if (this.lastStateKey === stateKey) {
      return;
    }
    this.lastStateKey = stateKey;

    this.root.classList.remove('t2004-hidden');
    this.card.dataset.status = status;
    this.card.innerHTML = '';

    if (status === 'PAUSED') {
      this.renderPaused(snapshot);
    } else if (status === 'STAGE_CLEAR') {
      this.renderStageClear(snapshot, hasNextLevel);
    } else {
      this.renderGameOver(snapshot);
    }
  }

  hide(): void {
    if (this.lastStateKey === '') {
      return;
    }
    this.lastStateKey = '';
    this.root.classList.add('t2004-hidden');
  }

  destroy(): void {
    this.root.remove();
  }

  private renderPaused(snapshot: GameSnapshot): void {
    const header = this.buildHeader(
      'PAUSED',
      'OPERATION SUSPENDED',
      `STAGE ${String(snapshot.levelIndex + 1).padStart(2, '0')} • ${snapshot.levelName}`,
    );

    const actions = document.createElement('div');
    actions.className = 't2004-menu-stack';

    actions.append(
      this.makeButton('Resume Battle', 't2004-btn-primary', () => this.options.onResume()),
      this.makeButton('Key Settings', 't2004-btn-secondary', () =>
        this.options.onOpenKeySettings(),
      ),
      this.makeButton('Restart Stage', 't2004-btn-warning', () => this.options.onRestart()),
      this.makeButton('Main Menu', 't2004-btn-ghost', () => this.options.onMainMenu()),
    );

    const hint = document.createElement('p');
    hint.className = 't2004-result-hint';
    hint.textContent = 'Press Esc or P to resume immediately.';

    this.card.append(header, actions, hint);
  }

  private renderStageClear(snapshot: GameSnapshot, hasNextLevel: boolean): void {
    const header = this.buildHeader(
      'STAGE_CLEAR',
      'STAGE CLEAR!',
      `${snapshot.levelName} secured — all hostile armor eliminated.`,
    );

    const summary = this.buildScoreSummary(snapshot);

    const actions = document.createElement('div');
    actions.className = 't2004-menu-stack';

    if (hasNextLevel) {
      actions.append(
        this.makeButton('Next Stage →', 't2004-btn-primary', () =>
          this.options.onNextStage(),
        ),
      );
    }
    actions.append(
      this.makeButton('Replay Stage', 't2004-btn-secondary', () => this.options.onRestart()),
      this.makeButton('Main Menu', 't2004-btn-ghost', () => this.options.onMainMenu()),
    );

    this.card.append(header, summary, actions);
  }

  private renderGameOver(snapshot: GameSnapshot): void {
    const reasonText =
      snapshot.gameOverReason === 'BASE_DESTROYED'
        ? 'Eagle HQ was destroyed.'
        : 'All friendly tank units were eliminated.';

    const header = this.buildHeader('GAME_OVER', 'GAME OVER', reasonText);
    const summary = this.buildScoreSummary(snapshot);

    const actions = document.createElement('div');
    actions.className = 't2004-menu-stack';

    actions.append(
      this.makeButton('Retry Stage', 't2004-btn-primary', () => this.options.onRestart()),
      this.makeButton('Key Settings', 't2004-btn-secondary', () =>
        this.options.onOpenKeySettings(),
      ),
      this.makeButton('Main Menu', 't2004-btn-ghost', () => this.options.onMainMenu()),
    );

    this.card.append(header, summary, actions);
  }

  private buildHeader(status: GameStatus, title: string, subtitle: string): HTMLElement {
    const wrap = document.createElement('div');
    wrap.className = 't2004-result-header';

    const kicker = document.createElement('div');
    kicker.className = 't2004-result-kicker';
    kicker.textContent =
      status === 'PAUSED'
        ? 'TACTICAL PAUSE'
        : status === 'STAGE_CLEAR'
          ? 'MISSION ACCOMPLISHED'
          : 'MISSION FAILED';

    const h2 = document.createElement('h2');
    h2.className = 't2004-result-title';
    h2.textContent = title;

    const sub = document.createElement('p');
    sub.className = 't2004-result-sub';
    sub.textContent = subtitle;

    wrap.append(kicker, h2, sub);
    return wrap;
  }

  private buildScoreSummary(snapshot: GameSnapshot): HTMLElement {
    const box = document.createElement('div');
    box.className = 't2004-result-scores';

    const p1 = document.createElement('div');
    p1.className = 't2004-result-score-row';
    p1.innerHTML = `<span class="t2004-player-tag t2004-tag-p1">1P SCORE</span><strong>${snapshot.score[1]}</strong>`;
    box.append(p1);

    if (snapshot.mode === '2P') {
      const p2 = document.createElement('div');
      p2.className = 't2004-result-score-row';
      p2.innerHTML = `<span class="t2004-player-tag t2004-tag-p2">2P SCORE</span><strong>${snapshot.score[2]}</strong>`;
      box.append(p2);

      const total = document.createElement('div');
      total.className = 't2004-result-score-row is-total';
      total.innerHTML = `<span>COMBINED</span><strong>${snapshot.score[1] + snapshot.score[2]}</strong>`;
      box.append(total);
    }

    return box;
  }

  private makeButton(
    label: string,
    variantClass: string,
    onClick: () => void,
  ): HTMLButtonElement {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `t2004-btn ${variantClass}`;
    btn.textContent = label;
    btn.addEventListener('click', onClick);
    return btn;
  }
}
