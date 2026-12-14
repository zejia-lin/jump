import type {
  BindingLocation,
  KeyBindingsConfig,
  PlayerAction,
  PlayerId,
} from '../input/KeyBindings.ts';
import {
  ACTION_LABELS,
  KeyBindingsManager,
  PLAYER_ACTIONS,
  formatKeyCode,
  formatPlayerActionLocation,
} from '../input/KeyBindings.ts';

export interface KeyBindingsModalOptions {
  onOpenChange?: (isOpen: boolean) => void;
  onClose?: () => void;
}

interface PendingConflict {
  target: BindingLocation;
  code: string;
  conflictWith: BindingLocation;
}

type FeedbackTone = 'info' | 'success' | 'warning' | 'error';

export class KeyBindingsModal {
  private readonly container: HTMLElement;
  private readonly keyBindings: KeyBindingsManager;
  private readonly options: KeyBindingsModalOptions;

  private readonly backdrop: HTMLDivElement;
  private readonly dialog: HTMLDivElement;
  private readonly statusBanner: HTMLDivElement;
  private readonly conflictBox: HTMLDivElement;
  private readonly tablesHost: HTMLDivElement;
  private readonly closeBtn: HTMLButtonElement;

  private openState = false;
  private capturing: BindingLocation | null = null;
  private pendingConflict: PendingConflict | null = null;
  private feedbackText = 'Click any key slot to rebind. Uses physical KeyboardEvent.code (IME-safe).';
  private feedbackTone: FeedbackTone = 'info';
  private readonly unsubscribeBindings: () => void;

  private readonly handleCaptureKeyDown = (event: KeyboardEvent): void => {
    if (!this.openState) {
      return;
    }

    if (this.capturing) {
      event.preventDefault();
      event.stopPropagation();

      if (event.repeat) {
        return;
      }

      const code = event.code;
      if (!code) {
        return;
      }

      if (code === 'Escape') {
        const prev = this.capturing;
        this.capturing = null;
        this.pendingConflict = null;
        this.setFeedback(
          `Cancelled rebinding for ${formatPlayerActionLocation(prev)}.`,
          'info',
        );
        this.render();
        return;
      }

      const target = this.capturing;
      const check = this.keyBindings.checkConflict(target.player, target.action, code);

      if (check.status === 'reserved') {
        this.pendingConflict = null;
        this.setFeedback(
          `[${formatKeyCode(code)}] cannot be bound: ${check.reason}. Press another key or Esc to cancel.`,
          'error',
        );
        this.render();
        return;
      }

      if (check.status === 'same') {
        this.capturing = null;
        this.pendingConflict = null;
        this.setFeedback(
          `${formatPlayerActionLocation(target)} is already bound to [${formatKeyCode(code)}].`,
          'info',
        );
        this.render();
        return;
      }

      if (check.status === 'conflict') {
        this.capturing = null;
        this.pendingConflict = {
          target,
          code,
          conflictWith: check.conflictWith,
        };
        this.setFeedback(
          `Conflict: [${formatKeyCode(code)}] is currently assigned to ${formatPlayerActionLocation(check.conflictWith)}.`,
          'warning',
        );
        this.render();
        return;
      }

      const result = this.keyBindings.setKey(target.player, target.action, code, 'reject');
      this.capturing = null;
      this.pendingConflict = null;
      if (result.applied) {
        this.setFeedback(
          `Bound ${formatPlayerActionLocation(target)} to [${formatKeyCode(code)}]. Saved automatically.`,
          'success',
        );
      }
      this.render();
      return;
    }

    if (event.code === 'Escape' && !event.repeat) {
      event.preventDefault();
      event.stopPropagation();
      this.close();
    }
  };

  constructor(
    container: HTMLElement,
    keyBindings: KeyBindingsManager,
    options: KeyBindingsModalOptions = {},
  ) {
    this.container = container;
    this.keyBindings = keyBindings;
    this.options = options;

    this.backdrop = document.createElement('div');
    this.backdrop.className = 't2004-modal-backdrop t2004-hidden';
    this.backdrop.setAttribute('role', 'dialog');
    this.backdrop.setAttribute('aria-modal', 'true');
    this.backdrop.setAttribute('aria-label', 'Key Settings');

    this.dialog = document.createElement('div');
    this.dialog.className = 't2004-modal';

    const header = document.createElement('div');
    header.className = 't2004-modal-header';

    const titleGroup = document.createElement('div');
    const title = document.createElement('h2');
    title.className = 't2004-modal-title';
    title.textContent = 'KEY SETTINGS';
    const subtitle = document.createElement('p');
    subtitle.className = 't2004-modal-subtitle';
    subtitle.textContent = '1P / 2P Controls • Global Pause: Esc or P • Saved to browser';
    titleGroup.append(title, subtitle);

    this.closeBtn = document.createElement('button');
    this.closeBtn.type = 'button';
    this.closeBtn.className = 't2004-icon-btn';
    this.closeBtn.textContent = '✕';
    this.closeBtn.title = 'Close (Esc)';
    this.closeBtn.addEventListener('click', () => this.close());

    header.append(titleGroup, this.closeBtn);

    this.statusBanner = document.createElement('div');
    this.statusBanner.className = 't2004-kb-banner';

    this.conflictBox = document.createElement('div');
    this.conflictBox.className = 't2004-kb-conflict t2004-hidden';

    this.tablesHost = document.createElement('div');
    this.tablesHost.className = 't2004-kb-grid';

    const footer = document.createElement('div');
    footer.className = 't2004-modal-footer';

    const presetGroup = document.createElement('div');
    presetGroup.className = 't2004-btn-group';

    const laptopBtn = document.createElement('button');
    laptopBtn.type = 'button';
    laptopBtn.className = 't2004-btn t2004-btn-secondary';
    laptopBtn.textContent = 'Laptop Preset (2P: , / .)';
    laptopBtn.addEventListener('click', () => {
      this.capturing = null;
      this.pendingConflict = null;
      this.keyBindings.applyPreset('laptop');
      this.setFeedback('Applied Laptop preset (2P Fire: , and .).', 'success');
      this.render();
    });

    const resetBtn = document.createElement('button');
    resetBtn.type = 'button';
    resetBtn.className = 't2004-btn t2004-btn-danger';
    resetBtn.textContent = 'Reset Defaults';
    resetBtn.addEventListener('click', () => {
      this.capturing = null;
      this.pendingConflict = null;
      this.keyBindings.resetToDefaults();
      this.setFeedback('Restored default keybindings (1P WASD+J/K, 2P Arrows+Num1/Num2).', 'success');
      this.render();
    });

    presetGroup.append(laptopBtn, resetBtn);

    const saveCloseBtn = document.createElement('button');
    saveCloseBtn.type = 'button';
    saveCloseBtn.className = 't2004-btn t2004-btn-primary';
    saveCloseBtn.textContent = 'Save & Close';
    saveCloseBtn.addEventListener('click', () => this.close());

    footer.append(presetGroup, saveCloseBtn);

    this.dialog.append(header, this.statusBanner, this.conflictBox, this.tablesHost, footer);
    this.backdrop.append(this.dialog);

    this.backdrop.addEventListener('click', (event) => {
      if (event.target === this.backdrop && !this.capturing) {
        this.close();
      }
    });

    this.container.append(this.backdrop);

    this.unsubscribeBindings = this.keyBindings.subscribe(() => {
      if (this.openState) {
        this.render();
      }
    });

    this.render();
  }

  open(): void {
    if (this.openState) {
      return;
    }
    this.openState = true;
    this.capturing = null;
    this.pendingConflict = null;
    this.setFeedback(
      'Click any key slot to rebind. Press Esc while listening to cancel.',
      'info',
    );
    this.backdrop.classList.remove('t2004-hidden');
    window.addEventListener('keydown', this.handleCaptureKeyDown, true);
    this.render();
    this.options.onOpenChange?.(true);
  }

  close(): void {
    if (!this.openState) {
      return;
    }
    this.openState = false;
    this.capturing = null;
    this.pendingConflict = null;
    this.backdrop.classList.add('t2004-hidden');
    window.removeEventListener('keydown', this.handleCaptureKeyDown, true);
    this.options.onOpenChange?.(false);
    this.options.onClose?.();
  }

  isOpen(): boolean {
    return this.openState;
  }

  destroy(): void {
    window.removeEventListener('keydown', this.handleCaptureKeyDown, true);
    this.unsubscribeBindings();
    this.backdrop.remove();
  }

  private beginCapture(player: PlayerId, action: PlayerAction): void {
    this.capturing = { player, action };
    this.pendingConflict = null;
    this.setFeedback(
      `Listening for ${formatPlayerActionLocation({ player, action })} — press any key (Esc to cancel)...`,
      'info',
    );
    this.render();
  }

  private resolveConflictSwap(): void {
    if (!this.pendingConflict) {
      return;
    }
    const { target, code, conflictWith } = this.pendingConflict;
    const result = this.keyBindings.setKey(target.player, target.action, code, 'swap');
    this.pendingConflict = null;
    if (result.applied) {
      this.setFeedback(
        `Swapped ${formatPlayerActionLocation(target)} with ${formatPlayerActionLocation(conflictWith)}.`,
        'success',
      );
    }
    this.render();
  }

  private resolveConflictReject(): void {
    if (!this.pendingConflict) {
      return;
    }
    const { code } = this.pendingConflict;
    this.pendingConflict = null;
    this.setFeedback(
      `Kept existing binding for [${formatKeyCode(code)}].`,
      'info',
    );
    this.render();
  }

  private setFeedback(message: string, tone: FeedbackTone): void {
    this.feedbackText = message;
    this.feedbackTone = tone;
  }

  private render(): void {
    const bindings = this.keyBindings.getBindings();

    this.statusBanner.textContent = this.feedbackText;
    this.statusBanner.dataset.tone = this.feedbackTone;

    this.renderConflictBox();
    this.renderTables(bindings);
  }

  private renderConflictBox(): void {
    if (!this.pendingConflict) {
      this.conflictBox.classList.add('t2004-hidden');
      this.conflictBox.innerHTML = '';
      return;
    }

    const { target, code, conflictWith } = this.pendingConflict;
    this.conflictBox.classList.remove('t2004-hidden');
    this.conflictBox.innerHTML = '';

    const msg = document.createElement('div');
    msg.className = 't2004-kb-conflict-text';
    msg.textContent = `Key [${formatKeyCode(code)}] is already bound to ${formatPlayerActionLocation(conflictWith)}. Swap it with ${formatPlayerActionLocation(target)}?`;

    const actions = document.createElement('div');
    actions.className = 't2004-btn-group';

    const swapBtn = document.createElement('button');
    swapBtn.type = 'button';
    swapBtn.className = 't2004-btn t2004-btn-warning';
    swapBtn.textContent = 'Swap Keys';
    swapBtn.addEventListener('click', () => this.resolveConflictSwap());

    const keepBtn = document.createElement('button');
    keepBtn.type = 'button';
    keepBtn.className = 't2004-btn t2004-btn-secondary';
    keepBtn.textContent = 'Keep Current';
    keepBtn.addEventListener('click', () => this.resolveConflictReject());

    actions.append(swapBtn, keepBtn);
    this.conflictBox.append(msg, actions);
  }

  private renderTables(bindings: KeyBindingsConfig): void {
    this.tablesHost.innerHTML = '';
    for (const player of [1, 2] as const) {
      this.tablesHost.append(this.buildPlayerColumn(player, bindings));
    }
  }

  private buildPlayerColumn(
    player: PlayerId,
    bindings: KeyBindingsConfig,
  ): HTMLElement {
    const section = document.createElement('section');
    section.className = `t2004-kb-col t2004-kb-p${player}`;

    const header = document.createElement('div');
    header.className = 't2004-kb-col-header';
    const badge = document.createElement('span');
    badge.className = `t2004-player-tag t2004-tag-p${player}`;
    badge.textContent = player === 1 ? '1P AMBER' : '2P EMERALD';
    const hint = document.createElement('span');
    hint.className = 't2004-kb-col-hint';
    hint.textContent =
      player === 2 &&
      bindings[2].FIRE_PRIMARY === 'Numpad1' &&
      !this.keyBindings.isCodeBound('Comma')
        ? 'Laptop fallback: , / .'
        : 'Click key to bind';
    header.append(badge, hint);

    const list = document.createElement('div');
    list.className = 't2004-kb-list';

    for (const action of PLAYER_ACTIONS) {
      const row = document.createElement('div');
      row.className = 't2004-kb-row';

      const label = document.createElement('span');
      label.className = 't2004-kb-action';
      label.textContent = ACTION_LABELS[action];

      const isListening =
        this.capturing !== null &&
        this.capturing.player === player &&
        this.capturing.action === action;

      const isConflicted =
        this.pendingConflict !== null &&
        ((this.pendingConflict.target.player === player &&
          this.pendingConflict.target.action === action) ||
          (this.pendingConflict.conflictWith.player === player &&
            this.pendingConflict.conflictWith.action === action));

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 't2004-keycap-btn';
      if (isListening) {
        btn.classList.add('is-listening');
        btn.textContent = 'PRESS KEY...';
      } else {
        const code = bindings[player][action];
        const labelText = formatKeyCode(code);
        const fallbackHint = this.getFallbackSuffix(player, action, code);
        btn.textContent = fallbackHint ? `${labelText} (${fallbackHint})` : labelText;
        btn.title = `Code: ${code}`;
      }
      if (isConflicted) {
        btn.classList.add('is-conflict');
      }

      btn.addEventListener('click', () => {
        if (isListening) {
          this.capturing = null;
          this.setFeedback('Cancelled key capture.', 'info');
          this.render();
        } else {
          this.beginCapture(player, action);
        }
      });

      row.append(label, btn);
      list.append(row);
    }

    section.append(header, list);
    return section;
  }

  private getFallbackSuffix(
    player: PlayerId,
    action: PlayerAction,
    code: string,
  ): string | null {
    if (
      player === 2 &&
      action === 'FIRE_PRIMARY' &&
      code === 'Numpad1' &&
      !this.keyBindings.isCodeBound('Comma')
    ) {
      return ',';
    }
    if (
      player === 2 &&
      action === 'FIRE_SECONDARY' &&
      code === 'Numpad2' &&
      !this.keyBindings.isCodeBound('Period')
    ) {
      return '.';
    }
    return null;
  }
}
