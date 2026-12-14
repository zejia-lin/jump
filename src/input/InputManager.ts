import type {
  Direction,
  GameInputs,
  PlayerAction,
  PlayerId,
  PlayerInput,
} from '../core/types.ts';
import { KeyBindingsManager, isPauseKey } from './KeyBindings.ts';

export type { Direction, GameInputs, PlayerInput };

interface InternalPlayerState {
  directionStack: Direction[];
  firePrimaryCodes: Set<string>;
  fireSecondaryCodes: Set<string>;
}

const DIRECTION_ACTIONS: ReadonlySet<PlayerAction> = new Set<PlayerAction>([
  'UP',
  'DOWN',
  'LEFT',
  'RIGHT',
]);

function isDirectionAction(action: PlayerAction): action is Direction {
  return DIRECTION_ACTIONS.has(action);
}

function isEditableTarget(target: EventTarget | null): boolean {
  if (!target || !(target instanceof HTMLElement)) {
    return false;
  }
  const tag = target.tagName;
  return (
    tag === 'INPUT' ||
    tag === 'TEXTAREA' ||
    tag === 'SELECT' ||
    target.isContentEditable
  );
}

export class InputManager {
  private readonly keyBindings: KeyBindingsManager;
  private readonly target: Window;
  private readonly state: Record<PlayerId, InternalPlayerState> = {
    1: {
      directionStack: [],
      firePrimaryCodes: new Set<string>(),
      fireSecondaryCodes: new Set<string>(),
    },
    2: {
      directionStack: [],
      firePrimaryCodes: new Set<string>(),
      fireSecondaryCodes: new Set<string>(),
    },
  };
  private readonly pauseListeners = new Set<() => void>();
  private readonly unsubscribeBindings: () => void;
  private suspended = false;
  private attached = false;

  private readonly handleKeyDown = (event: KeyboardEvent): void => {
    if (this.suspended) {
      return;
    }
    if (isEditableTarget(event.target)) {
      return;
    }

    const code = event.code;
    if (!code) {
      return;
    }

    if (isPauseKey(code)) {
      event.preventDefault();
      if (!event.repeat) {
        this.emitPause();
      }
      return;
    }

    const resolved = this.resolveBinding(code);
    if (!resolved) {
      return;
    }

    event.preventDefault();
    const playerState = this.state[resolved.player];

    if (isDirectionAction(resolved.action)) {
      if (!event.repeat || !playerState.directionStack.includes(resolved.action)) {
        const idx = playerState.directionStack.indexOf(resolved.action);
        if (idx !== -1) {
          playerState.directionStack.splice(idx, 1);
        }
        playerState.directionStack.push(resolved.action);
      }
      return;
    }

    if (resolved.action === 'FIRE_PRIMARY') {
      playerState.firePrimaryCodes.add(code);
    } else if (resolved.action === 'FIRE_SECONDARY') {
      playerState.fireSecondaryCodes.add(code);
    }
  };

  private readonly handleKeyUp = (event: KeyboardEvent): void => {
    const code = event.code;
    if (!code) {
      return;
    }

    const resolved = this.resolveBinding(code);
    if (!resolved) {
      return;
    }

    const playerState = this.state[resolved.player];

    if (isDirectionAction(resolved.action)) {
      const idx = playerState.directionStack.indexOf(resolved.action);
      if (idx !== -1) {
        playerState.directionStack.splice(idx, 1);
      }
      return;
    }

    if (resolved.action === 'FIRE_PRIMARY') {
      playerState.firePrimaryCodes.delete(code);
    } else if (resolved.action === 'FIRE_SECONDARY') {
      playerState.fireSecondaryCodes.delete(code);
    }
  };

  private readonly handleBlur = (): void => {
    this.clearState();
  };

  private readonly handleVisibilityChange = (): void => {
    if (typeof document !== 'undefined' && document.hidden) {
      this.clearState();
    }
  };

  constructor(keyBindings: KeyBindingsManager, target: Window = window) {
    this.keyBindings = keyBindings;
    this.target = target;
    this.unsubscribeBindings = this.keyBindings.subscribe(() => {
      this.clearState();
    });
    this.attach();
  }

  attach(): void {
    if (this.attached) {
      return;
    }
    this.target.addEventListener('keydown', this.handleKeyDown);
    this.target.addEventListener('keyup', this.handleKeyUp);
    this.target.addEventListener('blur', this.handleBlur);
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', this.handleVisibilityChange);
    }
    this.attached = true;
  }

  destroy(): void {
    if (this.attached) {
      this.target.removeEventListener('keydown', this.handleKeyDown);
      this.target.removeEventListener('keyup', this.handleKeyUp);
      this.target.removeEventListener('blur', this.handleBlur);
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', this.handleVisibilityChange);
      }
      this.attached = false;
    }
    this.unsubscribeBindings();
    this.pauseListeners.clear();
    this.clearState();
  }

  setSuspended(suspended: boolean): void {
    if (this.suspended === suspended) {
      return;
    }
    this.suspended = suspended;
    if (suspended) {
      this.clearState();
    }
  }

  isSuspended(): boolean {
    return this.suspended;
  }

  clearState(): void {
    for (const player of [1, 2] as const) {
      this.state[player].directionStack.length = 0;
      this.state[player].firePrimaryCodes.clear();
      this.state[player].fireSecondaryCodes.clear();
    }
  }

  onPause(listener: () => void): () => void {
    this.pauseListeners.add(listener);
    return () => {
      this.pauseListeners.delete(listener);
    };
  }

  getPlayerInput(playerId: PlayerId): PlayerInput {
    if (this.suspended) {
      return {
        direction: null,
        firePrimary: false,
        fireSecondary: false,
      };
    }

    const playerState = this.state[playerId];
    const stack = playerState.directionStack;
    return {
      direction: stack.length > 0 ? stack[stack.length - 1] : null,
      firePrimary: playerState.firePrimaryCodes.size > 0,
      fireSecondary: playerState.fireSecondaryCodes.size > 0,
    };
  }

  getInputs(): GameInputs {
    return {
      1: this.getPlayerInput(1),
      2: this.getPlayerInput(2),
    };
  }

  private resolveBinding(
    code: string,
  ): { player: PlayerId; action: PlayerAction } | null {
    const direct = this.keyBindings.findActionByCode(code);
    if (direct) {
      return direct;
    }

    // Laptop-friendly fallback when 2P remains on default Numpad1/Numpad2
    // and Comma/Period have not been explicitly bound to another action.
    if (
      code === 'Comma' &&
      !this.keyBindings.isCodeBound('Comma') &&
      this.keyBindings.getKey(2, 'FIRE_PRIMARY') === 'Numpad1'
    ) {
      return { player: 2, action: 'FIRE_PRIMARY' };
    }
    if (
      code === 'Period' &&
      !this.keyBindings.isCodeBound('Period') &&
      this.keyBindings.getKey(2, 'FIRE_SECONDARY') === 'Numpad2'
    ) {
      return { player: 2, action: 'FIRE_SECONDARY' };
    }

    return null;
  }

  private emitPause(): void {
    for (const listener of this.pauseListeners) {
      listener();
    }
  }
}
