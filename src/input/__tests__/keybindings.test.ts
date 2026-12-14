import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_KEY_BINDINGS,
  KeyBindingsManager,
  LAPTOP_KEY_BINDINGS,
  STORAGE_KEY,
  formatKeyCode,
} from '../KeyBindings.ts';
import { InputManager } from '../InputManager.ts';

class MockStorage implements Storage {
  private readonly store = new Map<string, string>();

  get length(): number {
    return this.store.size;
  }

  clear(): void {
    this.store.clear();
  }

  getItem(key: string): string | null {
    return this.store.has(key) ? (this.store.get(key) ?? null) : null;
  }

  key(index: number): string | null {
    const keys = Array.from(this.store.keys());
    return keys[index] ?? null;
  }

  removeItem(key: string): void {
    this.store.delete(key);
  }

  setItem(key: string, value: string): void {
    this.store.set(key, String(value));
  }
}

test('KeyBindingsManager initializes with GDD 4.3 defaults and formats key codes', () => {
  const storage = new MockStorage();
  const manager = new KeyBindingsManager(storage);

  assert.deepEqual(manager.getBindings(), DEFAULT_KEY_BINDINGS);
  assert.equal(manager.getKey(1, 'UP'), 'KeyW');
  assert.equal(manager.getKey(1, 'DOWN'), 'KeyS');
  assert.equal(manager.getKey(1, 'LEFT'), 'KeyA');
  assert.equal(manager.getKey(1, 'RIGHT'), 'KeyD');
  assert.equal(manager.getKey(1, 'FIRE_PRIMARY'), 'KeyJ');
  assert.equal(manager.getKey(1, 'FIRE_SECONDARY'), 'KeyK');

  assert.equal(manager.getKey(2, 'UP'), 'ArrowUp');
  assert.equal(manager.getKey(2, 'DOWN'), 'ArrowDown');
  assert.equal(manager.getKey(2, 'LEFT'), 'ArrowLeft');
  assert.equal(manager.getKey(2, 'RIGHT'), 'ArrowRight');
  assert.equal(manager.getKey(2, 'FIRE_PRIMARY'), 'Numpad1');
  assert.equal(manager.getKey(2, 'FIRE_SECONDARY'), 'Numpad2');

  assert.equal(formatKeyCode('KeyW'), 'W');
  assert.equal(formatKeyCode('ArrowUp'), '↑');
  assert.equal(formatKeyCode('Comma'), ',');
  assert.equal(formatKeyCode('Period'), '.');
  assert.equal(formatKeyCode('Numpad1'), 'Num1');
});

test('KeyBindingsManager rejects reserved pause/system keys', () => {
  const storage = new MockStorage();
  const manager = new KeyBindingsManager(storage);

  const escResult = manager.setKey(1, 'UP', 'Escape', 'swap');
  assert.equal(escResult.applied, false);
  assert.equal(escResult.conflict?.status, 'reserved');

  const pauseResult = manager.setKey(2, 'FIRE_PRIMARY', 'KeyP', 'swap');
  assert.equal(pauseResult.applied, false);
  assert.equal(pauseResult.conflict?.status, 'reserved');

  assert.equal(manager.getKey(1, 'UP'), 'KeyW');
  assert.equal(manager.getKey(2, 'FIRE_PRIMARY'), 'Numpad1');
});

test('KeyBindingsManager detects cross-player and same-player conflicts in reject and swap modes', () => {
  const storage = new MockStorage();
  const manager = new KeyBindingsManager(storage);

  // Reject mode leaves existing bindings untouched
  const rejected = manager.setKey(2, 'UP', 'KeyW', 'reject');
  assert.equal(rejected.applied, false);
  assert.equal(rejected.conflict?.status, 'conflict');
  if (rejected.conflict?.status === 'conflict') {
    assert.deepEqual(rejected.conflict.conflictWith, { player: 1, action: 'UP' });
  }
  assert.equal(manager.getKey(1, 'UP'), 'KeyW');
  assert.equal(manager.getKey(2, 'UP'), 'ArrowUp');

  // Swap mode exchanges keys across players
  const swapped = manager.setKey(2, 'UP', 'KeyW', 'swap');
  assert.equal(swapped.applied, true);
  assert.deepEqual(swapped.swappedWith, { player: 1, action: 'UP' });
  assert.equal(manager.getKey(2, 'UP'), 'KeyW');
  assert.equal(manager.getKey(1, 'UP'), 'ArrowUp');

  // Same-player swap
  const selfSwap = manager.setKey(1, 'FIRE_PRIMARY', 'KeyK', 'swap');
  assert.equal(selfSwap.applied, true);
  assert.deepEqual(selfSwap.swappedWith, { player: 1, action: 'FIRE_SECONDARY' });
  assert.equal(manager.getKey(1, 'FIRE_PRIMARY'), 'KeyK');
  assert.equal(manager.getKey(1, 'FIRE_SECONDARY'), 'KeyJ');
});

test('KeyBindingsManager persists to tank2004_keybindings_v1, handles malformed storage, and resets to defaults', () => {
  const storage = new MockStorage();
  const manager = new KeyBindingsManager(storage);

  const bound = manager.setKey(1, 'FIRE_PRIMARY', 'Space', 'reject');
  assert.equal(bound.applied, true);

  const raw = storage.getItem(STORAGE_KEY);
  assert.ok(raw !== null);

  // Reloading reads persisted binding
  const reloaded = new KeyBindingsManager(storage);
  assert.equal(reloaded.getKey(1, 'FIRE_PRIMARY'), 'Space');

  // Laptop preset persists properly
  reloaded.applyPreset('laptop');
  assert.deepEqual(reloaded.getBindings(), LAPTOP_KEY_BINDINGS);
  assert.equal(new KeyBindingsManager(storage).getKey(2, 'FIRE_PRIMARY'), 'Comma');

  // Reset restores defaults and persists
  reloaded.resetToDefaults();
  assert.deepEqual(reloaded.getBindings(), DEFAULT_KEY_BINDINGS);
  assert.deepEqual(new KeyBindingsManager(storage).getBindings(), DEFAULT_KEY_BINDINGS);

  // Malformed JSON or duplicate keys fall back safely to defaults
  storage.setItem(STORAGE_KEY, '{not valid json');
  assert.deepEqual(new KeyBindingsManager(storage).getBindings(), DEFAULT_KEY_BINDINGS);

  storage.setItem(
    STORAGE_KEY,
    JSON.stringify({
      1: { ...DEFAULT_KEY_BINDINGS[1] },
      2: { ...DEFAULT_KEY_BINDINGS[2], UP: 'KeyW' }, // duplicate with 1P UP
    }),
  );
  assert.deepEqual(new KeyBindingsManager(storage).getBindings(), DEFAULT_KEY_BINDINGS);
});

test('InputManager tracks directional priority, clears stuck keys on blur, and suspends during modal capture', () => {
  const storage = new MockStorage();
  const kb = new KeyBindingsManager(storage);

  type Listener = (event: unknown) => void;
  const listeners = new Map<string, Set<Listener>>();
  const fakeWindow = {
    addEventListener(type: string, fn: Listener): void {
      let set = listeners.get(type);
      if (!set) {
        set = new Set<Listener>();
        listeners.set(type, set);
      }
      set.add(fn);
    },
    removeEventListener(type: string, fn: Listener): void {
      listeners.get(type)?.delete(fn);
    },
  };

  const dispatch = (type: string, event: unknown): void => {
    for (const fn of listeners.get(type) ?? []) {
      fn(event);
    }
  };

  const keyEvent = (code: string, repeat = false) => ({
    code,
    repeat,
    target: null,
    preventDefault(): void {},
  });

  const input = new InputManager(kb, fakeWindow as unknown as Window);
  let pauseHits = 0;
  input.onPause(() => {
    pauseHits += 1;
  });

  // Most-recently-pressed direction wins, releasing falls back to previous held direction
  dispatch('keydown', keyEvent('KeyW'));
  assert.equal(input.getPlayerInput(1).direction, 'UP');
  dispatch('keydown', keyEvent('KeyD'));
  assert.equal(input.getPlayerInput(1).direction, 'RIGHT');
  dispatch('keyup', keyEvent('KeyD'));
  assert.equal(input.getPlayerInput(1).direction, 'UP');

  // 2P simultaneous control + unbound laptop Comma fallback for Numpad1
  dispatch('keydown', keyEvent('ArrowLeft'));
  dispatch('keydown', keyEvent('Comma'));
  assert.equal(input.getPlayerInput(2).direction, 'LEFT');
  assert.equal(input.getPlayerInput(2).firePrimary, true);
  assert.equal(input.getPlayerInput(1).direction, 'UP');

  // Window blur clears all stuck keys
  dispatch('blur', {});
  assert.equal(input.getPlayerInput(1).direction, null);
  assert.equal(input.getPlayerInput(2).direction, null);
  assert.equal(input.getPlayerInput(2).firePrimary, false);

  // Pause triggers once on non-repeat KeyP
  dispatch('keydown', keyEvent('KeyP', false));
  dispatch('keydown', keyEvent('KeyP', true));
  assert.equal(pauseHits, 1);

  // Suspended mode ignores inputs and pause
  input.setSuspended(true);
  dispatch('keydown', keyEvent('KeyW'));
  dispatch('keydown', keyEvent('KeyP'));
  assert.equal(input.getPlayerInput(1).direction, null);
  assert.equal(pauseHits, 1);

  input.destroy();
});
