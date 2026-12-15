import './styles.css';
import { Sound3D } from './audio/Sound3D.ts';
import { CrosshairView } from './hud/CrosshairView.ts';
import { RadarMinimap } from './hud/RadarMinimap.ts';
import { StatusOverlay } from './hud/StatusOverlay.ts';
import { ThreatIndicator } from './hud/ThreatIndicator.ts';
import { Input3D } from './input/Input3D.ts';
import type { CameraControlState } from './render/CameraRig.ts';
import { Renderer3D } from './render/Renderer3D.ts';
import { FIXED_DT } from './sim/constants.ts';
import { GameSim3D } from './sim/GameSim3D.ts';
import { LEVELS_3D } from './sim/levels.ts';
import type { Event3D, GameStatus3D } from './sim/types.ts';

const PROGRESS_STORAGE_KEY = 'tank3d_progress_v1';

interface ProgressState3D {
  clearedLevelIds: Set<string>;
  bestScore: number;
}

function loadProgress(): ProgressState3D {
  const defaults: ProgressState3D = {
    clearedLevelIds: new Set<string>(),
    bestScore: 0,
  };
  try {
    const raw = localStorage.getItem(PROGRESS_STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as {
      clearedLevelIds?: unknown;
      bestScore?: unknown;
    };
    const cleared = new Set<string>();
    if (Array.isArray(parsed.clearedLevelIds)) {
      for (const item of parsed.clearedLevelIds) {
        if (typeof item === 'string' && item.length > 0) {
          cleared.add(item);
        }
      }
    }
    const bestScore =
      typeof parsed.bestScore === 'number' &&
      Number.isFinite(parsed.bestScore) &&
      parsed.bestScore > 0
        ? Math.floor(parsed.bestScore)
        : 0;
    return { clearedLevelIds: cleared, bestScore };
  } catch {
    return defaults;
  }
}

function saveProgress(progress: ProgressState3D): void {
  try {
    localStorage.setItem(
      PROGRESS_STORAGE_KEY,
      JSON.stringify({
        clearedLevelIds: [...progress.clearedLevelIds],
        bestScore: progress.bestScore,
      }),
    );
  } catch {
    // Ignore storage quota / private mode failures
  }
}

function bootstrap(): void {
  const viewportEl = document.getElementById('viewport-3d');
  const hudRootEl = document.getElementById('hud-root');
  if (!viewportEl || !hudRootEl) {
    throw new Error('Missing #viewport-3d or #hud-root container in index.html');
  }

  const sim = new GameSim3D(LEVELS_3D);
  const levels = sim.getLevels();
  const renderer = new Renderer3D(viewportEl);
  const sound = new Sound3D();

  const crosshair = new CrosshairView(hudRootEl);
  const threat = new ThreatIndicator(hudRootEl);
  const radar = new RadarMinimap(hudRootEl);

  const progress = loadProgress();
  let progressRevision = 1;

  let selectedMenuStageIndex = 0;
  let currentLevelId = levels[0]?.id ?? 'stage-00';
  let lastStatus: GameStatus3D = sim.getStatus();
  let menuOrbitClock = 0;
  let accumulator = 0;
  let lastFrameMs = performance.now();

  const input = new Input3D(viewportEl, {
    getStatus: () => sim.getStatus(),
    getLevelId: () => currentLevelId,
    onPauseToggle: () => {
      const status = sim.getStatus();
      if (status === 'PLAYING') {
        sim.togglePause();
        input.releasePointerLock();
      } else if (status === 'PAUSED') {
        sim.togglePause();
        input.requestPointerLock();
      }
    },
    onPauseRequested: () => {
      if (sim.getStatus() === 'PLAYING') {
        sim.togglePause();
      }
    },
    onTestSecondaryWeapon: (kind) => {
      sim.setTestSecondaryWeapon(kind);
      sound.playUiClick();
    },
    onTestEquipment: (eq) => {
      sim.setTestEquipment(eq);
      sound.playUiClick();
    },
    onMuteToggle: () => {
      sound.toggleMute();
    },
  });

  const startStage = (levelIndex: number): void => {
    selectedMenuStageIndex = levelIndex;
    currentLevelId = levels[levelIndex]?.id ?? currentLevelId;
    sim.startLevel(levelIndex);
    accumulator = 0;
    threat.reset();
    input.resetAim(0, 0.03);
    input.setTargetZoom(0);
    sound.unlock();
    input.requestPointerLock();
  };

  const previewStageInMenu = (levelIndex: number): void => {
    selectedMenuStageIndex = levelIndex;
    currentLevelId = levels[levelIndex]?.id ?? currentLevelId;
    sim.startLevel(levelIndex);
    sim.consumeEvents();
    sim.returnToMenu();
    accumulator = 0;
  };

  const overlay = new StatusOverlay(hudRootEl, levels, {
    onSelectPreviewStage: (idx) => {
      previewStageInMenu(idx);
    },
    onStartStage: (idx) => {
      overlay.resetTransientUi();
      startStage(idx);
    },
    onResume: () => {
      if (sim.getStatus() === 'PAUSED') {
        sim.togglePause();
        input.requestPointerLock();
      }
    },
    onRestart: () => {
      overlay.resetTransientUi();
      sim.restartLevel();
      accumulator = 0;
      threat.reset();
      input.resetAim(0, 0.03);
      input.setTargetZoom(0);
      sound.unlock();
      input.requestPointerLock();
    },
    onNextStage: () => {
      overlay.resetTransientUi();
      if (sim.nextLevel()) {
        selectedMenuStageIndex = Math.min(
          levels.length - 1,
          selectedMenuStageIndex + 1,
        );
        currentLevelId = levels[selectedMenuStageIndex]?.id ?? currentLevelId;
        accumulator = 0;
        threat.reset();
        input.resetAim(0, 0.03);
        input.setTargetZoom(0);
        sound.unlock();
        input.requestPointerLock();
      } else {
        sim.returnToMenu();
        input.releasePointerLock();
      }
    },
    onReturnToMenu: () => {
      overlay.resetTransientUi();
      input.releasePointerLock();
      threat.reset();
      previewStageInMenu(selectedMenuStageIndex);
    },
    onSensitivityChange: (mult) => {
      input.setSensitivityMultiplier(mult);
    },
    onDrivingModeChange: (mode) => {
      input.setDrivingMode(mode);
    },
    onToggleMute: () => {
      sound.toggleMute();
    },
    onUiClick: () => {
      sound.playUiClick();
    },
  });

  const handleResize = (): void => {
    renderer.resize();
  };
  window.addEventListener('resize', handleResize);

  const boundRaycastCamera: CameraControlState['raycastCamera'] = (
    ox,
    oy,
    oz,
    dx,
    dy,
    dz,
    maxDist,
  ) => sim.raycastCamera(ox, oy, oz, dx, dy, dz, maxDist);

  let rafId = 0;

  const frame = (nowMs: number): void => {
    rafId = requestAnimationFrame(frame);

    const rawDt = (nowMs - lastFrameMs) / 1000;
    lastFrameMs = nowMs;
    const dt = Math.min(Math.max(rawDt, 0.0005), 0.05);

    // 1. Fixed-timestep simulation update when PLAYING
    const frameEvents: Event3D[] = [];
    if (sim.getStatus() === 'PLAYING') {
      accumulator = Math.min(accumulator + dt, FIXED_DT * 4);
      const intent = input.getPlayerIntent();
      while (accumulator >= FIXED_DT) {
        sim.stepFixed(intent);
        const stepEvents = sim.consumeEvents();
        for (let i = 0; i < stepEvents.length; i++) {
          frameEvents.push(stepEvents[i]);
        }
        accumulator -= FIXED_DT;
        if (sim.getStatus() !== 'PLAYING') {
          accumulator = 0;
          break;
        }
      }
    } else {
      accumulator = 0;
      const strayEvents = sim.consumeEvents();
      for (let i = 0; i < strayEvents.length; i++) {
        frameEvents.push(strayEvents[i]);
      }
    }

    const snapshot = sim.getSnapshot();
    currentLevelId = snapshot.levelId;

    // Persist cleared stages & bestScore in localStorage
    let progressChanged = false;
    if (snapshot.score > progress.bestScore) {
      progress.bestScore = snapshot.score;
      progressChanged = true;
    }
    for (let i = 0; i < frameEvents.length; i++) {
      const ev = frameEvents[i];
      if (ev.type === 'STAGE_CLEAR' && !progress.clearedLevelIds.has(ev.levelId)) {
        progress.clearedLevelIds.add(ev.levelId);
        progressChanged = true;
      }
    }
    if (
      snapshot.status === 'STAGE_CLEAR' &&
      !progress.clearedLevelIds.has(snapshot.levelId)
    ) {
      progress.clearedLevelIds.add(snapshot.levelId);
      progressChanged = true;
    }
    if (progressChanged) {
      progressRevision++;
      saveProgress(progress);
    }

    // Release pointer lock cleanly whenever leaving PLAYING (e.g. STAGE_CLEAR / GAME_OVER)
    if (snapshot.status !== lastStatus) {
      if (lastStatus === 'PLAYING' && snapshot.status !== 'PLAYING') {
        input.releasePointerLock();
      }
      lastStatus = snapshot.status;
    }

    // 2. Build CameraControlState (scenic live sweep over 3D battlefield while on MENU)
    const inputCam = input.getCameraState();
    let activeCamYaw = inputCam.yaw;
    let activeCamPitch = inputCam.pitch;
    let activeTargetZoom = inputCam.targetZoom;
    let activeSniperZoom = inputCam.sniperZoom;

    if (snapshot.status === 'MENU') {
      menuOrbitClock += dt;
      activeCamYaw = Math.sin(menuOrbitClock * 0.24) * 0.72;
      activeCamPitch = -0.14 + Math.sin(menuOrbitClock * 0.17) * 0.03;
      activeTargetZoom = 0;
      activeSniperZoom = false;
    }

    const camState: CameraControlState = {
      cameraYaw: activeCamYaw,
      cameraPitch: activeCamPitch,
      targetZoom: activeTargetZoom,
      sniperZoom: activeSniperZoom,
      raycastCamera: boundRaycastCamera,
      actualBarrelAimPoint: sim.computeActualBarrelAimPoint(120),
    };

    // 3. Render 3D scene & obtain projected barrel aim info
    const renderInfo = renderer.sync(snapshot, frameEvents, dt, camState);

    // 4. Spatial 3D audio + fire ambiance
    sound.playEvents(frameEvents, snapshot, activeCamYaw);
    sound.updateAmbient(snapshot, activeCamYaw, dt);

    // 5. Update 3D HUD overlays
    crosshair.updateFromSnapshot(
      snapshot,
      renderInfo.aimScreenX,
      renderInfo.aimScreenY,
      renderInfo.aimVisible,
      renderInfo.currentZoom,
      activeSniperZoom,
      dt,
    );

    const radarFovRad = activeSniperZoom ? 0.62 : 1.08;
    radar.update(snapshot, activeCamYaw, radarFovRad);
    threat.update(snapshot, frameEvents, activeCamYaw, dt);

    const settings = input.getSettings();
    overlay.update({
      snapshot,
      events: frameEvents,
      dt,
      pointerLocked: inputCam.pointerLocked,
      currentZoom: renderInfo.currentZoom,
      sniperZoom: activeSniperZoom,
      drivingMode: settings.drivingMode,
      sensitivityMultiplier: input.getSensitivityMultiplier(),
      muted: sound.isMuted(),
      selectedMenuStageIndex,
      hasNextLevel: snapshot.levelIndex + 1 < levels.length,
      clearedLevelIds: progress.clearedLevelIds,
      bestScore: progress.bestScore,
      progressRevision,
    });
  };

  rafId = requestAnimationFrame(frame);

  window.addEventListener('beforeunload', () => {
    cancelAnimationFrame(rafId);
    window.removeEventListener('resize', handleResize);
    input.dispose();
    overlay.dispose();
    radar.dispose();
    threat.dispose();
    crosshair.dispose();
    sound.dispose();
    renderer.dispose();
  });
}

bootstrap();
