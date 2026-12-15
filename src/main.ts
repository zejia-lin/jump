import './styles.css';
import { SoundEngine } from './audio/SoundEngine.ts';
import {
  FIXED_DT,
  GameEngine,
  MAX_FRAME_DT,
  type GameMode,
  type IRenderer,
} from './core/index.ts';
import { InputManager } from './input/InputManager.ts';
import { KeyBindingsManager } from './input/KeyBindings.ts';
import { CanvasRenderer } from './render2d/CanvasRenderer.ts';
import { HudView } from './ui/HudView.ts';
import { KeyBindingsModal } from './ui/KeyBindingsModal.ts';
import { PauseAndResultOverlay } from './ui/PauseAndResultOverlay.ts';
import { TitleOverlay } from './ui/TitleOverlay.ts';

function bootstrap(): void {
  const appRoot = document.getElementById('app');
  if (!appRoot) {
    throw new Error('Root mount element #app not found');
  }

  // 1. Core pure-logic simulation engine (starts in MENU state)
  const engine = new GameEngine({ autoStart: false });
  const levels = engine.getLevels();

  // 2. Keybindings persistence + IME-safe InputManager + Web Audio SoundEngine
  const keyBindings = new KeyBindingsManager();
  const inputManager = new InputManager(keyBindings);
  const soundEngine = new SoundEngine();

  // 3. UI Shell, HUD, and Overlays
  let keyBindingsModal: KeyBindingsModal;

  const openKeySettings = (): void => {
    if (engine.getStatus() === 'PLAYING') {
      engine.pause();
      inputManager.clearState();
    }
    keyBindingsModal.open();
  };

  const togglePause = (): void => {
    if (keyBindingsModal.isOpen()) {
      return;
    }
    const status = engine.getStatus();
    if (status === 'PLAYING' || status === 'PAUSED') {
      engine.togglePause();
      inputManager.clearState();
    }
  };

  const hudView = new HudView(appRoot, keyBindings, {
    onPauseClick: togglePause,
    onKeySettingsClick: openKeySettings,
    onToggleMuteClick: () => soundEngine.toggleMute(),
    initialMuted: soundEngine.isMuted(),
  });

  // 4. 2D Procedural Canvas Renderer mounted inside HUD center stage
  const canvasHost = hudView.getCanvasHost();
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-label', 'Tank 2004 Battlefield');
  canvasHost.append(canvas);

  const canvasRenderer = new CanvasRenderer(canvas);
  const renderer: IRenderer = canvasRenderer;

  const syncCanvasSize = (): void => {
    const width = canvasHost.clientWidth || Math.floor(canvasHost.getBoundingClientRect().width);
    const height = canvasHost.clientHeight || Math.floor(canvasHost.getBoundingClientRect().height);
    if (width > 0 && height > 0) {
      renderer.resize?.(width, height);
    }
  };

  syncCanvasSize();
  const resizeObserver =
    typeof ResizeObserver !== 'undefined'
      ? new ResizeObserver(() => syncCanvasSize())
      : null;
  resizeObserver?.observe(canvasHost);
  window.addEventListener('resize', syncCanvasSize);

  // 5. Overlays mounted into HudView overlay layer (KeyBindingsModal last so it stays on top)
  const overlayHost = hudView.getOverlayHost();

  const blurActiveButton = (): void => {
    const active = document.activeElement;
    if (active instanceof HTMLElement) {
      active.blur();
    }
  };

  const startStage = (mode: GameMode, levelIndex: number): void => {
    blurActiveButton();
    canvasRenderer.resetEffects();
    inputManager.clearState();
    engine.startGame(mode, levelIndex);
  };

  const titleOverlay = new TitleOverlay(overlayHost, {
    levels,
    keyBindings,
    initialLevelIndex: 0,
    onStartGame: startStage,
    onOpenKeySettings: openKeySettings,
  });

  const pauseAndResultOverlay = new PauseAndResultOverlay(overlayHost, {
    onResume: () => {
      blurActiveButton();
      engine.resume();
      inputManager.clearState();
    },
    onOpenKeySettings: openKeySettings,
    onRestart: () => {
      blurActiveButton();
      canvasRenderer.resetEffects();
      inputManager.clearState();
      engine.restartLevel();
    },
    onNextStage: () => {
      blurActiveButton();
      canvasRenderer.resetEffects();
      inputManager.clearState();
      if (!engine.nextLevel()) {
        engine.returnToMenu();
      }
    },
    onMainMenu: () => {
      canvasRenderer.resetEffects();
      inputManager.clearState();
      engine.returnToMenu();
    },
  });

  keyBindingsModal = new KeyBindingsModal(overlayHost, keyBindings, {
    onOpenChange: (isOpen) => {
      inputManager.setSuspended(isOpen);
    },
  });

  // Pause key (Esc / P) listener
  const unsubscribePause = inputManager.onPause(togglePause);

  // 6. Fixed-timestep accumulator requestAnimationFrame loop (60Hz simulation)
  let accumulator = 0;
  let lastFrameTime = performance.now();
  let rafId = 0;

  const frame = (now: number): void => {
    const frameDt = Math.min(MAX_FRAME_DT, Math.max(0, (now - lastFrameTime) / 1000));
    lastFrameTime = now;

    if (engine.getStatus() === 'PLAYING' && !keyBindingsModal.isOpen()) {
      accumulator += frameDt;
      const inputs = inputManager.getInputs();

      while (accumulator >= FIXED_DT && engine.getStatus() === 'PLAYING') {
        engine.stepFixed(inputs);
        accumulator -= FIXED_DT;
      }

      if (engine.getStatus() !== 'PLAYING') {
        accumulator = 0;
      }
    } else {
      accumulator = 0;
    }

    const events = engine.consumeEvents();
    const snapshot = engine.getSnapshot();

    soundEngine.playEvents(events, snapshot);
    soundEngine.updateAmbient(snapshot, frameDt);
    renderer.render(snapshot, events, frameDt);
    hudView.update(snapshot, events);

    if (snapshot.status === 'MENU') {
      titleOverlay.show();
      pauseAndResultOverlay.hide();
    } else {
      titleOverlay.hide();
      const hasNextLevel = snapshot.levelIndex + 1 < levels.length;
      pauseAndResultOverlay.sync(snapshot, hasNextLevel);
    }

    rafId = window.requestAnimationFrame(frame);
  };

  rafId = window.requestAnimationFrame(frame);

  // Clean teardown on Vite HMR dispose if active during development
  const hot = (import.meta as ImportMeta & { hot?: { dispose(cb: () => void): void } }).hot;
  hot?.dispose(() => {
    window.cancelAnimationFrame(rafId);
    unsubscribePause();
    resizeObserver?.disconnect();
    window.removeEventListener('resize', syncCanvasSize);
    renderer.dispose?.();
    soundEngine.dispose();
    inputManager.destroy();
    keyBindingsModal.destroy();
    pauseAndResultOverlay.destroy();
    titleOverlay.destroy();
    hudView.destroy();
  });
}

bootstrap();
