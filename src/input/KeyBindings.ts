import type { PlayerAction, PlayerId } from '../core/types.ts';

export type { PlayerAction, PlayerId };

export type PlayerKeyMap = Record<PlayerAction, string>;
export type KeyBindingsConfig = Record<PlayerId, PlayerKeyMap>;

export interface BindingLocation {
  player: PlayerId;
  action: PlayerAction;
}

export type ConflictCheckResult =
  | { status: 'ok' }
  | { status: 'same' }
  | { status: 'reserved'; code: string; reason: string }
  | { status: 'conflict'; code: string; conflictWith: BindingLocation };

export interface BindResult {
  applied: boolean;
  swappedWith?: BindingLocation;
  conflict?: ConflictCheckResult;
}

export type KeyBindingsPreset = 'default' | 'laptop';

export const STORAGE_KEY = 'tank2004_keybindings_v1';

export const PAUSE_KEYS = ['Escape', 'KeyP'] as const;

export const PLAYER_ACTIONS: readonly PlayerAction[] = [
  'UP',
  'DOWN',
  'LEFT',
  'RIGHT',
  'FIRE_PRIMARY',
  'FIRE_SECONDARY',
] as const;

export const ACTION_LABELS: Record<PlayerAction, string> = {
  UP: 'Move Up',
  DOWN: 'Move Down',
  LEFT: 'Move Left',
  RIGHT: 'Move Right',
  FIRE_PRIMARY: 'Primary Cannon',
  FIRE_SECONDARY: 'Secondary Weapon',
};

export const RESERVED_KEY_REASONS: Record<string, string> = {
  Escape: 'Reserved for Pause / Cancel',
  KeyP: 'Reserved for Pause',
  Tab: 'Reserved for UI Focus Navigation',
  MetaLeft: 'System Meta key cannot be bound',
  MetaRight: 'System Meta key cannot be bound',
  ContextMenu: 'System Menu key cannot be bound',
  CapsLock: 'CapsLock cannot be bound',
  PrintScreen: 'System key cannot be bound',
  ScrollLock: 'System key cannot be bound',
  Pause: 'System key cannot be bound',
};

/**
 * Default bindings per GDD section 4.3.
 * Note: InputManager also supports Comma / Period as unbound fallbacks when
 * 2P FIRE_PRIMARY / FIRE_SECONDARY remain on Numpad1 / Numpad2, and users on
 * laptops can switch to the Laptop preset with one click.
 */
export const DEFAULT_KEY_BINDINGS: KeyBindingsConfig = {
  1: {
    UP: 'KeyW',
    DOWN: 'KeyS',
    LEFT: 'KeyA',
    RIGHT: 'KeyD',
    FIRE_PRIMARY: 'KeyJ',
    FIRE_SECONDARY: 'KeyK',
  },
  2: {
    UP: 'ArrowUp',
    DOWN: 'ArrowDown',
    LEFT: 'ArrowLeft',
    RIGHT: 'ArrowRight',
    FIRE_PRIMARY: 'Numpad1',
    FIRE_SECONDARY: 'Numpad2',
  },
};

export const LAPTOP_KEY_BINDINGS: KeyBindingsConfig = {
  1: {
    UP: 'KeyW',
    DOWN: 'KeyS',
    LEFT: 'KeyA',
    RIGHT: 'KeyD',
    FIRE_PRIMARY: 'KeyJ',
    FIRE_SECONDARY: 'KeyK',
  },
  2: {
    UP: 'ArrowUp',
    DOWN: 'ArrowDown',
    LEFT: 'ArrowLeft',
    RIGHT: 'ArrowRight',
    FIRE_PRIMARY: 'Comma',
    FIRE_SECONDARY: 'Period',
  },
};

export function cloneKeyBindings(config: KeyBindingsConfig): KeyBindingsConfig {
  return {
    1: { ...config[1] },
    2: { ...config[2] },
  };
}

export function isValidKeyCode(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0 && value.length <= 32;
}

export function isReservedKey(code: string): boolean {
  return Object.prototype.hasOwnProperty.call(RESERVED_KEY_REASONS, code);
}

export function isPauseKey(code: string): boolean {
  return code === 'Escape' || code === 'KeyP';
}

export function validateKeyBindings(raw: unknown): KeyBindingsConfig | null {
  if (!raw || typeof raw !== 'object') {
    return null;
  }

  const record = raw as Record<string, unknown>;
  const p1Raw = record['1'];
  const p2Raw = record['2'];

  if (!p1Raw || typeof p1Raw !== 'object' || !p2Raw || typeof p2Raw !== 'object') {
    return null;
  }

  const seen = new Set<string>();
  const result: KeyBindingsConfig = {
    1: { ...DEFAULT_KEY_BINDINGS[1] },
    2: { ...DEFAULT_KEY_BINDINGS[2] },
  };

  for (const player of [1, 2] as const) {
    const source = (player === 1 ? p1Raw : p2Raw) as Record<string, unknown>;
    for (const action of PLAYER_ACTIONS) {
      const code = source[action];
      if (!isValidKeyCode(code) || isReservedKey(code) || seen.has(code)) {
        return null;
      }
      seen.add(code);
      result[player][action] = code;
    }
  }

  return result;
}

const KEY_CODE_LABELS: Record<string, string> = {
  ArrowUp: '↑',
  ArrowDown: '↓',
  ArrowLeft: '←',
  ArrowRight: '→',
  Space: 'Space',
  Enter: 'Enter',
  NumpadEnter: 'NumEnter',
  Backspace: 'Backspace',
  ShiftLeft: 'L-Shift',
  ShiftRight: 'R-Shift',
  ControlLeft: 'L-Ctrl',
  ControlRight: 'R-Ctrl',
  AltLeft: 'L-Alt',
  AltRight: 'R-Alt',
  Comma: ',',
  Period: '.',
  Slash: '/',
  Semicolon: ';',
  Quote: "'",
  BracketLeft: '[',
  BracketRight: ']',
  Backslash: '\\',
  Minus: '-',
  Equal: '=',
  Backquote: '`',
  NumpadAdd: 'Num+',
  NumpadSubtract: 'Num-',
  NumpadMultiply: 'Num*',
  NumpadDivide: 'Num/',
  NumpadDecimal: 'Num.',
  Insert: 'Ins',
  Delete: 'Del',
  Home: 'Home',
  End: 'End',
  PageUp: 'PgUp',
  PageDown: 'PgDn',
  Escape: 'Esc',
};

export function formatKeyCode(code: string): string {
  if (Object.prototype.hasOwnProperty.call(KEY_CODE_LABELS, code)) {
    return KEY_CODE_LABELS[code];
  }
  if (/^Key[A-Z]$/.test(code)) {
    return code.slice(3);
  }
  if (/^Digit[0-9]$/.test(code)) {
    return code.slice(5);
  }
  if (/^Numpad[0-9]$/.test(code)) {
    return `Num${code.slice(6)}`;
  }
  if (/^F([1-9]|1[0-2])$/.test(code)) {
    return code;
  }
  return code;
}

export function formatPlayerActionLocation(loc: BindingLocation): string {
  return `${loc.player}P ${ACTION_LABELS[loc.action]}`;
}

type BindingsListener = (bindings: KeyBindingsConfig) => void;

export class KeyBindingsManager {
  private bindings: KeyBindingsConfig;
  private readonly storage: Storage | null;
  private readonly listeners = new Set<BindingsListener>();

  constructor(storage?: Storage | null) {
    if (storage !== undefined) {
      this.storage = storage;
    } else {
      this.storage = KeyBindingsManager.getDefaultStorage();
    }
    this.bindings = this.load();
  }

  private static getDefaultStorage(): Storage | null {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        return window.localStorage;
      }
    } catch {
      // Storage access blocked (e.g., private browsing or restricted iframe)
    }
    return null;
  }

  getBindings(): KeyBindingsConfig {
    return cloneKeyBindings(this.bindings);
  }

  getKey(player: PlayerId, action: PlayerAction): string {
    return this.bindings[player][action];
  }

  findActionByCode(code: string): BindingLocation | null {
    for (const player of [1, 2] as const) {
      for (const action of PLAYER_ACTIONS) {
        if (this.bindings[player][action] === code) {
          return { player, action };
        }
      }
    }
    return null;
  }

  isCodeBound(code: string): boolean {
    return this.findActionByCode(code) !== null;
  }

  checkConflict(
    player: PlayerId,
    action: PlayerAction,
    code: string,
  ): ConflictCheckResult {
    if (!isValidKeyCode(code)) {
      return {
        status: 'reserved',
        code,
        reason: 'Unsupported key code',
      };
    }

    if (isReservedKey(code)) {
      return {
        status: 'reserved',
        code,
        reason: RESERVED_KEY_REASONS[code] ?? 'Reserved key',
      };
    }

    if (this.bindings[player][action] === code) {
      return { status: 'same' };
    }

    const existing = this.findActionByCode(code);
    if (existing) {
      return {
        status: 'conflict',
        code,
        conflictWith: existing,
      };
    }

    return { status: 'ok' };
  }

  setKey(
    player: PlayerId,
    action: PlayerAction,
    code: string,
    mode: 'reject' | 'swap' = 'reject',
  ): BindResult {
    const check = this.checkConflict(player, action, code);

    if (check.status === 'reserved') {
      return { applied: false, conflict: check };
    }

    if (check.status === 'same') {
      return { applied: true };
    }

    if (check.status === 'conflict') {
      if (mode === 'reject') {
        return { applied: false, conflict: check };
      }

      const previousCode = this.bindings[player][action];
      const other = check.conflictWith;
      this.bindings[other.player][other.action] = previousCode;
      this.bindings[player][action] = code;
      this.save();
      this.notify();
      return { applied: true, swappedWith: other };
    }

    this.bindings[player][action] = code;
    this.save();
    this.notify();
    return { applied: true };
  }

  applyPreset(preset: KeyBindingsPreset): void {
    this.bindings = cloneKeyBindings(
      preset === 'laptop' ? LAPTOP_KEY_BINDINGS : DEFAULT_KEY_BINDINGS,
    );
    this.save();
    this.notify();
  }

  resetToDefaults(): void {
    this.applyPreset('default');
  }

  subscribe(listener: BindingsListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  load(): KeyBindingsConfig {
    if (!this.storage) {
      return cloneKeyBindings(DEFAULT_KEY_BINDINGS);
    }

    try {
      const raw = this.storage.getItem(STORAGE_KEY);
      if (!raw) {
        return cloneKeyBindings(DEFAULT_KEY_BINDINGS);
      }
      const parsed: unknown = JSON.parse(raw);
      const validated = validateKeyBindings(parsed);
      if (validated) {
        return validated;
      }
    } catch {
      // Ignore malformed storage data and fall back to defaults
    }

    return cloneKeyBindings(DEFAULT_KEY_BINDINGS);
  }

  save(): void {
    if (!this.storage) {
      return;
    }

    try {
      this.storage.setItem(STORAGE_KEY, JSON.stringify(this.bindings));
    } catch {
      // Ignore storage quota / privacy errors
    }
  }

  private notify(): void {
    const snapshot = this.getBindings();
    for (const listener of this.listeners) {
      listener(snapshot);
    }
  }
}
