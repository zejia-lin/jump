import { sfx } from './audio';
import { ENABLE_LAN_COOP } from './buildFlags';
import {
  confirmFeedMonster,
  findLockTarget,
  fireWeapon,
  handleMeteorSlam,
  handlePlayerJump,
  handlePlayerLandNewPlanet,
  pickupOrSwapDroppedWeapon,
  selectActiveWeapon,
  startBountyTrial,
  swapActiveWeapon,
  triggerAegisEmp,
  triggerChronoFold,
  triggerTacticalSkill,
  updateCombatAndWorld,
} from './combat';
import {
  anchorDownedPlayer,
  buildCoopPartnerView,
  createCoopGuestRun,
  scaleLevelForCoop2P,
  spawnCoopGuestPlayer,
  syncHostEconomyAndTalentsToGuest,
  updateCoopDownedAndRevive,
  updateCoopGuestOnHost,
} from './coopRuntime';
import { CHARACTERS, getCharacter, getEffectiveCharacterStats } from './data/characters';
import { ACHIEVEMENTS, rollRandomMutators } from './data/meta';
import {
  createDefaultModifiers,
  RELICS,
  rollRelicChoices,
} from './data/relics';
import {
  ALL_STAR_CORE_MOD_IDS,
  createWeaponInstance,
  findMatchingFusionRecipe,
  getForgeReforgeCost,
  getWeaponDef,
  RARITY_META,
  rollHighRarityWeaponInstance,
  rollWeaponInstance,
  STAR_CORE_MODS,
} from './data/weapons';
import { generateLevel, generateTutorialLevel } from './levelGen';
import {
  formatStageCode,
  getStageSeed,
  isBossStage,
  isTalentMilestoneStage,
  STAGES_PER_SECTOR,
} from './mapGen';
import { clamp, lerp, pointOnPlanetAtAngle } from './math';
import {
  applyWorldSnapshotToGuest,
  createEmptyGuestInput,
  generateRoomCode,
  LAN_DEFAULT_PORT,
  type LanCoopEvent,
  LanCoopSession,
  type LanHostMeta,
  type LanWireMessage,
  type LanWorldSnapshot,
  serializeWorldSnapshot,
} from './net/lanCoop';
import {
  addFloatingText,
  addScreenShake,
  createInitialPlayer,
  findClearSurfaceAngle,
  findPlanetById,
  type MovementInput,
  type PhysicsHooks,
  selectGravityPlanet,
  spawnParticles,
  updatePlanets,
  updatePlayerPhysics,
  useNearbyPortal,
} from './physics';
import { type CameraState, renderWorld } from './renderer';
import {
  deleteSaveSlot,
  getMostRecentSaveSlot,
  isTutorialCompleted,
  loadAllSaveSlots,
  loadClearHistory,
  loadCodexData,
  loadUserRunPrefs,
  markTutorialCompleted,
  pickDefaultSlotForNewRun,
  recordClearRun,
  recordCodexAchievement,
  recordCodexBossKill,
  recordCodexClear,
  recordCodexEnemyKill,
  recordCodexRelic,
  recordCodexWeapon,
  SAVE_SLOT_COUNT,
  saveRunToSlot,
  saveUserRunPrefs,
} from './saveSystem';
import {
  initPlayerStyleFields,
  STYLE_A_THRESHOLD,
  STYLE_S_THRESHOLD,
} from './styleRank';
import type {
  BossId,
  CharacterId,
  CoopGuestInput,
  CoopPartnerView,
  CoopRole,
  DroppedWeapon,
  Enemy,
  GameDifficulty,
  GameScreen,
  LevelState,
  MapComplexity,
  Monster,
  MutatorId,
  PlayerState,
  RunState,
  SacrificeChoice,
  SacrificeCostKind,
  SacrificeRewardKind,
  ShopItem,
  StagePoi,
  StarCoreModId,
  WeaponId,
  WeaponInstance,
  WeaponRarity,
  WormholePortal,
} from './types';
import {
  type ClickRect,
  getExpandedMinimapMetrics,
  renderHud,
  renderMenuScreen,
  type UiState,
} from './ui';

const STORAGE_KEY_V2 = 'tntbf_rogue_best_v2';
const STORAGE_KEY_V1 = 'tntbf_rogue_best_v1';

const PREVENT_DEFAULT_KEYS = new Set<string>([
  'Space',
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'Tab',
]);

interface BestRecord {
  bestSector: number;
  bestStages: number;
}

export class GameEngine {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;

  private width = 1280;
  private height = 720;
  private dpr = 1;

  private rafId: number | null = null;
  private lastTime = 0;
  private elapsedTime = 0;

  private screen: GameScreen = 'TITLE';
  private run: RunState | null = null;
  private level: LevelState | null = null;
  private player: PlayerState | null = null;
  private activePoi: StagePoi | null = null;
  private pendingAfterReward: 'NEXT_STAGE' | 'RESUME_PLAYING' | 'RETURN_TO_SHOP' = 'NEXT_STAGE';
  private pendingStageCarryStyleEnergy = 0;
  private lastStageAttempt: {
    sectorIndex: number;
    stageIndex: number;
    seed: number;
    entryHp: number;
    entryMp: number;
    entryDiamonds: number;
    forcedBossId?: BossId;
  } | null = null;
  private runSeed = 1;

  private readonly camera: CameraState = { x: 0, y: 0, zoom: 1 };
  private readonly ui: UiState;
  private hudClickRects: ClickRect[] = [];
  private layoutEditorHandler: ((onClose: () => void) => void) | null = null;
  private weaponSlotOrderGetter: (() => boolean) | null = null;
  private weaponSlotSwapHandler: (() => boolean) | null = null;
  private devPanelHandler: (() => void) | null = null;
  private touchModeChecker: (() => boolean) | null = null;
  private isLayoutEditorOpen = false;

  // Dual Input State (Mouse+Keyboard & Pure Keyboard)
  private readonly keys = new Set<string>();
  private mouseLeftDown = false;
  private jumpJustPressed = false;
  private jumpJustReleased = false;
  private dashJustPressed = false;
  private tacticalJustPressed = false;
  private swapWeaponJustPressed = false;
  private pickupJustPressed = false;

  // Virtual Multi-Touch Input State
  private touchMoveDir: -1 | 0 | 1 = 0;
  private touchJumpHeld = false;
  private touchFireHeld = false;
  private touchFireWeaponSlot: 0 | 1 | null = null;
  private pendingSelectWeaponSlot: 0 | 1 | null = null;
  private touchControlsEnabled = false;
  private readonly minimapPointers = new Map<number, { x: number; y: number }>();
  private minimapPinchDist = 0;
  private minimapDownPos: { x: number; y: number } | null = null;
  private minimapDragged = false;
  private minimapHoveredId: string | null = null;

  // Developer Cheat Mode State
  private devGodMode = false;
  private devInfiniteMp = false;
  private devDropId = 900_000;
  private devPoiCycleIndex = 0;

  // Codex deduplication trackers (per live entity instance)
  private readonly codexRecordedEnemies = new WeakSet<Enemy>();
  private readonly codexRecordedBosses = new WeakSet<Monster>();

  // 2P Direct-LAN Co-op Session & Runtime State
  private readonly lanSession = new LanCoopSession();
  private coopRole: CoopRole = 'none';
  private coopGuestRun: RunState | null = null;
  private coopGuestPlayer: PlayerState | null = null;
  private coopGuestInput: CoopGuestInput = createEmptyGuestInput(0);
  private coopGuestChromatic = false;
  private coopHostPartnerView: CoopPartnerView | null = null;
  private coopLatestSnap: LanWorldSnapshot | null = null;
  private coopSnapshotLevel: LevelState | null = null;
  private coopSnapshotHostPlayer: PlayerState | null = null;
  private lanSnapAccum = 0;
  private lanInputAccum = 0;
  private lanInputSeq = 0;
  private lanLastSentMoveDir = 0;
  private lanLastSentFiring = false;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Failed to acquire 2D rendering context');
    }
    this.ctx = ctx;

    const record = this.loadBestRecord();
    const saveSlots = loadAllSaveSlots();
    const prefs = loadUserRunPrefs();
    this.ui = {
      selectedIndex: 0,
      hoveredId: null,
      clickRects: [],
      rewardChoices: [],
      rewardTitle: undefined,
      rewardSubtitle: undefined,
      rewardFocusedIndex: null,
      shopItems: [],
      shopContext: 'poi',
      sacrificeChoices: [],
      lastStageSummary: null,
      muted: sfx.isMuted(),
      bestSector: record.bestSector,
      bestStages: record.bestStages,
      trueVictory: false,
      pauseConfirmAction: null,
      isTouchUi: false,
      weaponSlotsSwapped: false,
      saveSlots,
      activeSaveSlot: pickDefaultSlotForNewRun(saveSlots),
      deleteSlotConfirm: null,
      saveToastText: null,
      saveToastTimer: 0,
      clearHistory: loadClearHistory(),
      historyPage: 0,
      tutorialCompleted: isTutorialCompleted(),
      selectedDifficulty: prefs.difficulty,
      selectedMapComplexity: prefs.mapComplexity,
      mutatorsEnabled: Boolean(prefs.mutatorsEnabled),
      activeMutators:
        prefs.activeMutators && prefs.activeMutators.length > 0
          ? [...prefs.activeMutators]
          : rollRandomMutators(2),
      chromaticEnabled: Boolean(prefs.chromaticEnabled),
      codexTab: 'weapons',
      codexPage: 0,
      codexData: loadCodexData(),
      forgeFeedback: null,

      lanRole: 'none',
      lanTab: 'host',
      lanStatus: 'idle',
      lanIsApk: this.lanSession.isApk,
      lanLocalIp: this.lanSession.getLocalIp(),
      lanRoomCode: generateRoomCode(),
      lanManualIp: '',
      lanDiscoveredRooms: [],
      lanHostHero: 'flare',
      lanGuestHero: 'zephyr',
      lanGuestConnected: false,
      lanGuestReady: false,
      lanPingMs: 0,
      lanErrorText: null,
      lanWaitingHostText: null,
    };

    this.lanSession.onEvent = (ev) => this.handleLanEvent(ev);
    this.lanSession.onMessage = (msg) => this.handleLanMessage(msg);

    this.handleResize();
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('orientationchange', this.handleResize);
    window.visualViewport?.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown, { passive: false });
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('pointerup', this.handlePointerUp);
    window.addEventListener('pointercancel', this.handlePointerUp);
    window.addEventListener('blur', this.handleBlur);
    document.addEventListener('visibilitychange', this.handleVisibilityChange);
    window.addEventListener('pagehide', this.handlePageHide);
    this.canvas.addEventListener('pointerdown', this.handlePointerDown);
    this.canvas.addEventListener('pointermove', this.handlePointerMove);
    this.canvas.addEventListener('wheel', this.handleWheel, { passive: false });
    this.canvas.addEventListener('contextmenu', this.handleContextMenu);
    this.canvas.addEventListener('auxclick', this.handleAuxClick);
  }

  public setLayoutEditorHandler(handler: (onClose: () => void) => void): void {
    this.layoutEditorHandler = handler;
  }

  public setWeaponSlotSwapHandlers(getter: () => boolean, toggle: () => boolean): void {
    this.weaponSlotOrderGetter = getter;
    this.weaponSlotSwapHandler = toggle;
    this.ui.weaponSlotsSwapped = Boolean(getter());
  }

  public setDevPanelHandler(handler: () => void): void {
    this.devPanelHandler = handler;
  }

  public setTouchModeChecker(checker: () => boolean): void {
    this.touchModeChecker = checker;
  }

  public start(): void {
    if (this.rafId !== null) return;
    this.lastTime = performance.now();
    this.rafId = requestAnimationFrame(this.loop);
  }

  public destroy(): void {
    this.lanSession.close();
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('orientationchange', this.handleResize);
    window.visualViewport?.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('pointerup', this.handlePointerUp);
    window.removeEventListener('pointercancel', this.handlePointerUp);
    window.removeEventListener('blur', this.handleBlur);
    document.removeEventListener('visibilitychange', this.handleVisibilityChange);
    window.removeEventListener('pagehide', this.handlePageHide);
    this.canvas.removeEventListener('pointerdown', this.handlePointerDown);
    this.canvas.removeEventListener('pointermove', this.handlePointerMove);
    this.canvas.removeEventListener('wheel', this.handleWheel);
    this.canvas.removeEventListener('contextmenu', this.handleContextMenu);
    this.canvas.removeEventListener('auxclick', this.handleAuxClick);
  }

  private readonly handleResize = (): void => {
    const parentW = this.canvas.parentElement?.clientWidth || window.innerWidth;
    const parentH = this.canvas.parentElement?.clientHeight || window.innerHeight;
    const vv = window.visualViewport;
    const useVisualVp = Boolean(vv && Math.abs(vv.scale - 1) < 0.02);
    const rawW = useVisualVp && vv ? Math.min(parentW, vv.width) : parentW;
    const rawH = useVisualVp && vv ? Math.min(parentH, vv.height) : parentH;
    this.width = Math.max(320, Math.round(rawW));
    this.height = Math.max(240, Math.round(rawH));
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.style.width = `${this.width}px`;
    this.canvas.style.height = `${this.height}px`;
    this.canvas.width = Math.floor(this.width * this.dpr);
    this.canvas.height = Math.floor(this.height * this.dpr);
  };

  private readonly handleContextMenu = (e: MouseEvent): void => {
    e.preventDefault();
  };

  private readonly handleAuxClick = (e: MouseEvent): void => {
    if (e.button === 1 || e.button === 2) {
      e.preventDefault();
    }
  };

  private getCanvasPoint(e: PointerEvent): { x: number; y: number } {
    const rect = this.canvas.getBoundingClientRect();
    const scaleX = rect.width > 0 ? this.width / rect.width : 1;
    const scaleY = rect.height > 0 ? this.height / rect.height : 1;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  }

  private hitTestRectList(rects: ClickRect[], x: number, y: number): ClickRect | null {
    for (let i = rects.length - 1; i >= 0; i--) {
      const r = rects[i];
      if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) {
        return r;
      }
    }
    return null;
  }

  private hitTestClickRect(x: number, y: number): ClickRect | null {
    return this.hitTestRectList(this.ui.clickRects, x, y);
  }

  private readonly handlePointerMove = (e: PointerEvent): void => {
    if (this.isLayoutEditorOpen) {
      return;
    }

    if (this.screen === 'PLAYING') {
      const pt = this.getCanvasPoint(e);
      if (this.ui.minimapExpanded) {
        if (this.minimapPointers.has(e.pointerId)) {
          const prev = this.minimapPointers.get(e.pointerId)!;
          this.minimapPointers.set(e.pointerId, pt);
          const { scale, bounds } = getExpandedMinimapMetrics();
          const curFocusX = this.ui.minimapFocusX ?? this.player?.x ?? 0;
          const curFocusY = this.ui.minimapFocusY ?? this.player?.y ?? 0;

          if (this.minimapPointers.size >= 2) {
            this.minimapDragged = true;
            const pts = Array.from(this.minimapPointers.values());
            const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
            if (this.minimapPinchDist > 8 && dist > 8) {
              const ratio = dist / this.minimapPinchDist;
              this.ui.minimapZoom = clamp((this.ui.minimapZoom ?? 2.5) * ratio, 0.8, 5.0);
            }
            this.minimapPinchDist = dist;
            this.canvas.style.cursor = 'grabbing';
          } else {
            if (
              !this.minimapDragged &&
              this.minimapDownPos &&
              Math.hypot(pt.x - this.minimapDownPos.x, pt.y - this.minimapDownPos.y) > 9
            ) {
              this.minimapDragged = true;
            }
            if (this.minimapDragged) {
              const dx = pt.x - prev.x;
              const dy = pt.y - prev.y;
              this.ui.minimapFocusX = clamp(curFocusX - dx / scale, bounds.minX, bounds.maxX);
              this.ui.minimapFocusY = clamp(curFocusY - dy / scale, bounds.minY, bounds.maxY);
              this.canvas.style.cursor = 'grabbing';
            }
          }
          return;
        }
        const hudHit = this.hitTestRectList(this.hudClickRects, pt.x, pt.y);
        this.minimapHoveredId = hudHit ? hudHit.id : null;
        this.canvas.style.cursor = hudHit ? 'pointer' : 'grab';
        return;
      }

      const hudHit = this.hitTestRectList(this.hudClickRects, pt.x, pt.y);
      this.canvas.style.cursor = hudHit ? 'pointer' : 'default';
      if (this.ui.hoveredId !== null) {
        this.ui.hoveredId = null;
      }
      return;
    }

    const pt = this.getCanvasPoint(e);
    const hit = this.hitTestClickRect(pt.x, pt.y);
    const nextId = hit ? hit.id : null;
    if (nextId !== this.ui.hoveredId) {
      this.ui.hoveredId = nextId;
      this.canvas.style.cursor = nextId ? 'pointer' : 'default';

      // Sync hovered card preview for responsive keyboard + mouse harmony
      if (nextId) {
        this.syncSelectionFromHover(nextId);
      }
    }
  };

  private getTitleActionIds(): string[] {
    const fromUi = this.ui.clickRects
      .map((r) => r.id)
      .filter(
        (id) =>
          id.startsWith('title:') &&
          !id.startsWith('title:diff:') &&
          !id.startsWith('title:map:') &&
          !id.startsWith('title:mutator:')
      );
    if (fromUi.length > 0) return fromUi;
    const hasSave = getMostRecentSaveSlot(this.ui.saveSlots) !== null;
    const isFirstTimeUser =
      !this.ui.tutorialCompleted &&
      !hasSave &&
      this.ui.clearHistory.length === 0 &&
      this.ui.bestSector <= 0 &&
      this.ui.bestStages <= 0;
    if (isFirstTimeUser) {
      return ['title:tutorial'];
    }
    return hasSave
      ? ['title:continue', 'title:start', 'title:saves', 'title:tutorial', 'title:codex', 'title:history']
      : ['title:start', 'title:saves', 'title:tutorial', 'title:codex', 'title:history'];
  }

  private getHistoryActionIds(): string[] {
    const fromUi = this.ui.clickRects
      .map((r) => r.id)
      .filter((id) => id.startsWith('history:'));
    if (fromUi.length > 0) return fromUi;
    const maxPage = Math.max(0, Math.ceil(this.ui.clearHistory.length / 5) - 1);
    return maxPage > 0 ? ['history:prev', 'history:next', 'history:back'] : ['history:back'];
  }

  private getPauseActionIds(): string[] {
    const fromUi = this.ui.clickRects
      .map((r) => r.id)
      .filter(
        (id) =>
          id.startsWith('pause:') &&
          !id.startsWith('pause:swap_weapon:') &&
          id !== 'pause:confirm_retry' &&
          id !== 'pause:confirm_abandon' &&
          id !== 'pause:cancel_confirm'
      );
    if (fromUi.length > 0) return fromUi;
    return [
      'pause:resume',
      'pause:home',
      'pause:layout',
      'pause:swap_weapon_pos',
      'pause:mute',
      'pause:dev',
      'pause:retry',
      'pause:abandon',
    ];
  }

  private syncSelectionFromHover(id: string): void {
    if (this.screen === 'TITLE' && id.startsWith('title:')) {
      const idx = this.getTitleActionIds().indexOf(id);
      if (idx >= 0) {
        this.ui.selectedIndex = idx;
      }
    } else if (this.screen === 'SAVES') {
      if (id === 'saves:back') {
        this.ui.selectedIndex = SAVE_SLOT_COUNT;
      } else if (
        id.startsWith('saves:load:') ||
        id.startsWith('saves:new:') ||
        id.startsWith('saves:delete:')
      ) {
        const idx = Number(id.slice(id.lastIndexOf(':') + 1));
        if (Number.isInteger(idx) && idx >= 0 && idx < SAVE_SLOT_COUNT) {
          this.ui.selectedIndex = idx;
        }
      }
    } else if (this.screen === 'HISTORY' && id.startsWith('history:')) {
      const idx = this.getHistoryActionIds().indexOf(id);
      if (idx >= 0) {
        this.ui.selectedIndex = idx;
      }
    } else if (this.screen === 'TUTORIAL_DONE') {
      if (id === 'tutorial:start_run') this.ui.selectedIndex = 0;
      else if (id === 'tutorial:title') this.ui.selectedIndex = 1;
    } else if (this.screen === 'CHAR_SELECT' || this.screen === 'SHOP' || this.screen === 'REWARD') {
      // Master-Detail & anti-mistap screens: keep focus/selectedIndex owned by
      // explicit clicks/taps & keyboard so cursor motion never hijacks selection.
    } else if (this.screen === 'SACRIFICE') {
      if (id.startsWith('sacrifice:')) {
        const rest = id.slice(10);
        if (rest === 'leave') {
          this.ui.selectedIndex = this.ui.sacrificeChoices.length;
        } else {
          const idx = Number(rest);
          if (Number.isInteger(idx) && idx >= 0 && idx < this.ui.sacrificeChoices.length) {
            this.ui.selectedIndex = idx;
          }
        }
      }
    } else if (this.screen === 'SECTOR3_CHOICE') {
      if (id === 'sector3:victory') this.ui.selectedIndex = 0;
      else if (id === 'sector3:abyss') this.ui.selectedIndex = 1;
    } else if (this.screen === 'PAUSED') {
      if (this.ui.pauseConfirmAction === null) {
        const idx = this.getPauseActionIds().indexOf(id);
        if (idx >= 0) {
          this.ui.selectedIndex = idx;
        }
      }
    } else if (this.screen === 'VICTORY') {
      if (id === 'end:new_run') this.ui.selectedIndex = 0;
      else if (id === 'end:title') this.ui.selectedIndex = 1;
    } else if (this.screen === 'GAME_OVER') {
      if (id === 'end:retry_stage') this.ui.selectedIndex = 0;
      else if (id === 'end:new_run') this.ui.selectedIndex = 1;
      else if (id === 'end:title') this.ui.selectedIndex = 2;
    }
  }

  private readonly handlePointerDown = (e: PointerEvent): void => {
    sfx.unlock();
    if (this.isLayoutEditorOpen) {
      return;
    }

    if (this.screen === 'PLAYING') {
      const pt = this.getCanvasPoint(e);
      const hudHit = this.hitTestRectList(this.hudClickRects, pt.x, pt.y);

      // Fullscreen Star Map mode: ONLY Close button closes; dragging/pinching pans & zooms!
      if (this.ui.minimapExpanded) {
        e.preventDefault();
        this.mouseLeftDown = false;
        this.clearTouchHeldInputs();
        this.clearTransientInputs();

        if (hudHit && hudHit.id === 'hud:minimap_close') {
          this.ui.minimapExpanded = false;
          this.ui.minimapSelectedCpId = null;
          this.ui.minimapToastText = null;
          this.ui.minimapToastTimer = 0;
          this.minimapPointers.clear();
          this.minimapPinchDist = 0;
          this.minimapDownPos = null;
          this.minimapDragged = false;
          this.minimapHoveredId = null;
          sfx.uiMove();
          return;
        }
        if (hudHit && hudHit.id === 'hud:minimap_zoom_in') {
          this.ui.minimapZoom = clamp((this.ui.minimapZoom ?? 2.5) * 1.28, 0.8, 5.0);
          sfx.uiMove();
          return;
        }
        if (hudHit && hudHit.id === 'hud:minimap_zoom_out') {
          this.ui.minimapZoom = clamp((this.ui.minimapZoom ?? 2.5) / 1.28, 0.8, 5.0);
          sfx.uiMove();
          return;
        }
        if (hudHit && hudHit.id === 'hud:minimap_center') {
          this.ui.minimapFocusX = this.player?.x ?? null;
          this.ui.minimapFocusY = this.player?.y ?? null;
          this.ui.minimapZoom = 2.5;
          sfx.uiMove();
          return;
        }

        // Start drag-pan (1 pointer), pinch-zoom (2 pointers), or clean tap-to-select/confirm on pointerup
        if (this.minimapPointers.size === 0) {
          this.minimapDownPos = pt;
          this.minimapDragged = false;
        } else {
          this.minimapDragged = true;
        }
        this.minimapPointers.set(e.pointerId, pt);
        if (this.minimapPointers.size >= 2) {
          const pts = Array.from(this.minimapPointers.values());
          this.minimapPinchDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        } else {
          this.minimapPinchDist = 0;
        }
        return;
      }

      // Check clickable HUD buttons (top-right ⏸ pause & minimap expand) on BOTH touch and mouse!
      if (hudHit && hudHit.id === 'hud:minimap_open') {
        e.preventDefault();
        this.mouseLeftDown = false;
        this.clearTouchHeldInputs();
        this.clearTransientInputs();
        this.ui.minimapExpanded = true;
        this.ui.minimapZoom = 2.5;
        this.ui.minimapFocusX = this.player?.x ?? null;
        this.ui.minimapFocusY = this.player?.y ?? null;
        this.ui.minimapSelectedCpId = null;
        this.ui.minimapToastText = null;
        this.ui.minimapToastTimer = 0;
        this.minimapPointers.clear();
        this.minimapPinchDist = 0;
        this.minimapDownPos = null;
        this.minimapDragged = false;
        this.minimapHoveredId = null;
        sfx.uiConfirm();
        return;
      }
      if (hudHit && hudHit.id === 'hud:pause') {
        e.preventDefault();
        this.mouseLeftDown = false;
        this.clearTouchHeldInputs();
        this.clearTransientInputs();
        sfx.uiMove();
        this.setScreen('PAUSED');
        return;
      }

      if (e.pointerType === 'touch' || this.touchControlsEnabled) {
        return;
      }
      if (e.button === 0) {
        this.mouseLeftDown = true;
      } else if (e.button === 1) {
        e.preventDefault();
        this.swapWeaponJustPressed = true;
      } else if (e.button === 2) {
        e.preventDefault();
        this.tacticalJustPressed = true;
      }
      return;
    }

    // Menu / Shop left-click dispatch via ui.clickRects
    if (e.button !== 0) return;
    const pt = this.getCanvasPoint(e);
    const hit = this.hitTestClickRect(pt.x, pt.y);
    if (hit) {
      this.handleClickRect(hit.id);
    }
  };

  private readonly handlePointerUp = (e: PointerEvent): void => {
    if (
      this.screen === 'PLAYING' &&
      this.ui.minimapExpanded &&
      this.minimapPointers.has(e.pointerId)
    ) {
      const wasCleanClick = !this.minimapDragged && this.minimapPointers.size === 1;
      const pt = this.getCanvasPoint(e);
      this.minimapPointers.delete(e.pointerId);
      if (this.minimapPointers.size < 2) {
        this.minimapPinchDist = 0;
      }
      if (this.minimapPointers.size === 0) {
        this.minimapDownPos = null;
        this.minimapDragged = false;
      }
      if (wasCleanClick) {
        const hit = this.hitTestRectList(this.hudClickRects, pt.x, pt.y);
        if (hit && hit.id.startsWith('hud:minimap_tp_confirm:')) {
          const cpId = Number(hit.id.slice('hud:minimap_tp_confirm:'.length));
          if (Number.isFinite(cpId)) {
            this.tryTeleportToCheckpoint(cpId);
          }
        } else if (hit && hit.id.startsWith('hud:minimap_tp:')) {
          const cpId = Number(hit.id.slice('hud:minimap_tp:'.length));
          if (Number.isFinite(cpId)) {
            this.selectMinimapCheckpoint(cpId);
          }
        } else {
          // Clean click on empty map area dismisses the selected checkpoint popover
          this.ui.minimapSelectedCpId = null;
        }
      }
      if (e.button === 0) {
        this.mouseLeftDown = false;
      }
      return;
    }

    this.minimapPointers.delete(e.pointerId);
    if (this.minimapPointers.size < 2) {
      this.minimapPinchDist = 0;
    }
    if (this.minimapPointers.size === 0) {
      this.minimapDownPos = null;
      this.minimapDragged = false;
    }
    if (e.button === 0) {
      this.mouseLeftDown = false;
    }
  };

  private showMinimapToast(text: string): void {
    this.ui.minimapToastText = text;
    this.ui.minimapToastTimer = 2.1;
    sfx.uiMove();
  }

  private selectMinimapCheckpoint(cpId: number): void {
    if (!this.level || !this.player) return;
    const cp = this.level.checkpoints?.find((c) => c.id === cpId);
    if (!cp) return;
    if (!cp.activated) {
      this.ui.minimapSelectedCpId = null;
      this.showMinimapToast(`需先抵达「${cp.label}」激活该传送点`);
      return;
    }
    this.ui.minimapSelectedCpId = cp.id;
    this.ui.minimapToastText = null;
    this.ui.minimapToastTimer = 0;
    sfx.uiMove();
  }

  private tryTeleportToCheckpoint(cpId: number): void {
    if (!this.level || !this.player) return;

    if (this.coopRole === 'guest') {
      this.showMinimapToast('联机客机暂不支持地图传送');
      return;
    }
    if (this.level.nodeKind === 'boss') {
      this.showMinimapToast('Boss 战中无法传送');
      return;
    }
    const activeBounty = this.level.clusterEvents?.some(
      (ev) => ev.kind === 'bounty_trial' && ev.active && !ev.completed
    );
    if (activeBounty) {
      this.showMinimapToast('悬赏试炼结界中无法传送！');
      return;
    }

    const cp = this.level.checkpoints?.find((c) => c.id === cpId);
    if (!cp) return;
    if (!cp.activated) {
      this.showMinimapToast(`需先抵达「${cp.label}」激活该传送点`);
      return;
    }

    const host = findPlanetById(this.level, cp.planetId);
    if (!host) return;

    // Close expanded star map cleanly
    this.ui.minimapExpanded = false;
    this.ui.minimapSelectedCpId = null;
    this.ui.minimapToastText = null;
    this.ui.minimapToastTimer = 0;
    this.minimapPointers.clear();
    this.minimapPinchDist = 0;
    this.minimapDownPos = null;
    this.minimapDragged = false;
    this.minimapHoveredId = null;
    this.clearTouchHeldInputs();
    this.clearTransientInputs();

    if (this.player.grounded && this.player.planetId === host.id) {
      addFloatingText(this.level, this.player.x, this.player.y - 26, `已在 ${cp.label}`, '#5cf2ff', 1.1);
      sfx.uiMove();
      return;
    }

    // Departure burst
    spawnParticles(this.level, this.player.x, this.player.y, 16, '#5cf2ff', 45, 190, 2.8, 6, 'diamond');

    const dest = pointOnPlanetAtAngle(host, cp.angle, this.player.radius + 2);
    this.player.x = dest.x;
    this.player.y = dest.y;
    this.player.nx = dest.nx;
    this.player.ny = dest.ny;
    this.player.vx = 0;
    this.player.vy = 0;
    this.player.grounded = true;
    this.player.planetId = host.id;
    this.player.gravityPlanetId = host.id;
    this.player.springFlightTimer = 0;
    this.player.dashTimer = 0;
    this.player.dashMode = 'none';
    this.player.slingshotTimer = 0;
    this.player.invulnTimer = Math.max(this.player.invulnTimer, 0.9);
    this.player.scarfTrail.length = 0;
    this.player.dashGhosts.length = 0;

    // Snap camera right to destination checkpoint so there is no dizzying cross-map whip
    this.camera.x = this.player.x;
    this.camera.y = this.player.y;

    cp.activateAnim = 1.0;
    sfx.orbitFlow();
    addScreenShake(this.level, 4.5, 0.14);
    spawnParticles(this.level, dest.x, dest.y, 20, '#5cf2ff', 55, 220, 3, 6.8, 'diamond');
    spawnParticles(this.level, dest.x, dest.y, 12, '#ffd166', 40, 175, 2.5, 5.5, 'star');
    addFloatingText(this.level, dest.x, dest.y - 30, `✦ 已传送至 ${cp.label}`, '#5cf2ff', 1.25);
  }

  private readonly handleWheel = (e: WheelEvent): void => {
    if (this.screen === 'PLAYING' && this.ui.minimapExpanded) {
      e.preventDefault();
      const factor = e.deltaY < 0 ? 1.16 : 1 / 1.16;
      this.ui.minimapZoom = clamp((this.ui.minimapZoom ?? 2.5) * factor, 0.8, 5.0);
    }
  };

  private readonly handleBlur = (): void => {
    this.keys.clear();
    this.mouseLeftDown = false;
    this.minimapPointers.clear();
    this.minimapPinchDist = 0;
    this.minimapDownPos = null;
    this.minimapDragged = false;
    this.minimapHoveredId = null;
    this.clearTouchHeldInputs();
    this.clearTransientInputs();
  };

  private isAutoSaveableScreen(): boolean {
    return (
      this.screen === 'PLAYING' ||
      this.screen === 'PAUSED' ||
      this.screen === 'SHOP' ||
      this.screen === 'FORGE' ||
      this.screen === 'SACRIFICE' ||
      this.screen === 'REWARD'
    );
  }

  private readonly handleVisibilityChange = (): void => {
    if (
      document.visibilityState === 'hidden' &&
      this.run &&
      !this.run.isTutorial &&
      this.isAutoSaveableScreen()
    ) {
      this.autoSaveCurrentRun();
    }
  };

  private readonly handlePageHide = (): void => {
    if (this.run && !this.run.isTutorial && this.isAutoSaveableScreen()) {
      this.autoSaveCurrentRun();
    }
  };

  private clearTouchHeldInputs(): void {
    this.touchMoveDir = 0;
    this.touchJumpHeld = false;
    this.touchFireHeld = false;
    this.touchFireWeaponSlot = null;
    this.pendingSelectWeaponSlot = null;
  }

  private isJumpKey(code: string): boolean {
    return code === 'Space' || code === 'KeyW' || code === 'ArrowUp';
  }

  private isJumpDown(): boolean {
    return this.keys.has('Space') || this.keys.has('KeyW') || this.keys.has('ArrowUp');
  }

  private clearTransientInputs(): void {
    this.jumpJustPressed = false;
    this.jumpJustReleased = false;
    this.dashJustPressed = false;
    this.tacticalJustPressed = false;
    this.swapWeaponJustPressed = false;
    this.pickupJustPressed = false;
    this.pendingSelectWeaponSlot = null;
  }

  private isTypingInFormControl(target?: EventTarget | null): boolean {
    const active = document.activeElement;
    if (active instanceof HTMLElement) {
      const tag = active.tagName;
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA' || active.isContentEditable) {
        return true;
      }
    }
    if (target instanceof HTMLElement) {
      const tag = target.tagName;
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA' || target.isContentEditable) {
        return true;
      }
    }
    return false;
  }

  private readonly handleKeyDown = (e: KeyboardEvent): void => {
    if (this.isTypingInFormControl(e.target)) {
      return;
    }

    // Ignore canvas keys while the Honor-of-Kings touch layout editor is active
    if (this.isLayoutEditorOpen) {
      return;
    }

    if (PREVENT_DEFAULT_KEYS.has(e.code)) {
      e.preventDefault();
    }

    sfx.unlock();

    // Global mute toggle
    if (e.code === 'KeyM' && !e.repeat) {
      this.ui.muted = sfx.toggleMute();
      return;
    }

    this.keys.add(e.code);

    if (this.screen === 'PLAYING') {
      if (!e.repeat) {
        if (e.code === 'Escape') {
          this.mouseLeftDown = false;
          this.clearTransientInputs();
          sfx.uiMove();
          if (this.ui.minimapExpanded) {
            this.ui.minimapExpanded = false;
            this.ui.minimapSelectedCpId = null;
          } else {
            this.setScreen('PAUSED');
          }
          return;
        }
        if (this.ui.minimapExpanded) {
          return;
        }
        if (this.isJumpKey(e.code)) {
          this.jumpJustPressed = true;
        } else if (e.code === 'KeyK' || e.code === 'KeyX') {
          this.tacticalJustPressed = true;
        } else if (
          e.code === 'ShiftLeft' ||
          e.code === 'ShiftRight' ||
          e.code === 'KeyL' ||
          e.code === 'KeyQ' ||
          e.code === 'Tab'
        ) {
          this.swapWeaponJustPressed = true;
        } else if (e.code === 'Digit1') {
          this.pendingSelectWeaponSlot = 0;
        } else if (e.code === 'Digit2') {
          if (this.run && this.run.weapons.length >= 2) {
            this.pendingSelectWeaponSlot = 1;
          }
        } else if (e.code === 'KeyE' || e.code === 'KeyF') {
          this.pickupJustPressed = true;
        }
      }
      return;
    }

    // Menu & Shop keyboard controls
    if (e.repeat) return;

    // Quick swap active weapon inside SHOP, FORGE, or PAUSED Backpack!
    if (
      (this.screen === 'SHOP' ||
        this.screen === 'FORGE' ||
        (this.screen === 'PAUSED' && this.ui.pauseConfirmAction === null)) &&
      (e.code === 'ShiftLeft' ||
        e.code === 'ShiftRight' ||
        e.code === 'KeyL' ||
        e.code === 'KeyQ' ||
        e.code === 'Tab')
    ) {
      this.swapShopActiveWeapon();
      return;
    }

    if (
      e.code === 'ArrowLeft' ||
      e.code === 'KeyA' ||
      e.code === 'ArrowUp' ||
      e.code === 'KeyW'
    ) {
      this.moveMenuSelection(-1);
    } else if (
      e.code === 'ArrowRight' ||
      e.code === 'KeyD' ||
      e.code === 'ArrowDown' ||
      e.code === 'KeyS'
    ) {
      this.moveMenuSelection(1);
    } else if (
      e.code === 'Space' ||
      e.code === 'Enter' ||
      e.code === 'KeyJ' ||
      e.code === 'KeyZ'
    ) {
      this.confirmMenuSelection();
    } else if (e.code === 'Escape') {
      this.handleMenuBack();
    }
  };

  private readonly handleKeyUp = (e: KeyboardEvent): void => {
    if (this.isTypingInFormControl(e.target) || this.isLayoutEditorOpen) {
      this.keys.delete(e.code);
      return;
    }
    const wasJump = this.isJumpKey(e.code);
    this.keys.delete(e.code);
    if (this.screen === 'PLAYING' && wasJump && !this.isJumpDown() && !this.touchJumpHeld) {
      this.jumpJustReleased = true;
    }
  };

  private persistUserRunPrefs(): void {
    saveUserRunPrefs({
      difficulty: this.ui.selectedDifficulty,
      mapComplexity: this.ui.selectedMapComplexity,
      mutatorsEnabled: Boolean(this.ui.mutatorsEnabled),
      activeMutators: this.ui.activeMutators ?? [],
      chromaticEnabled: Boolean(this.ui.chromaticEnabled),
    });
  }

  private handleClickRect(id: string): void {
    if (id === 'global:mute') {
      this.ui.muted = sfx.toggleMute();
      return;
    }

    switch (this.screen) {
      case 'TITLE': {
        if (id === 'title:continue') {
          this.ui.saveSlots = loadAllSaveSlots();
          const latest = getMostRecentSaveSlot(this.ui.saveSlots);
          if (latest) {
            sfx.uiConfirm();
            this.loadFromSaveSlot(latest.slotIndex);
          }
        } else if (id === 'title:start') {
          sfx.uiConfirm();
          this.ui.saveSlots = loadAllSaveSlots();
          this.ui.activeSaveSlot = pickDefaultSlotForNewRun(this.ui.saveSlots);
          this.setScreen('CHAR_SELECT');
        } else if (id === 'title:lan') {
          if (!ENABLE_LAN_COOP) break;
          sfx.uiConfirm();
          this.openLanLobby();
        } else if (id === 'title:saves') {
          sfx.uiConfirm();
          this.ui.saveSlots = loadAllSaveSlots();
          this.ui.deleteSlotConfirm = null;
          this.setScreen('SAVES');
        } else if (id === 'title:tutorial') {
          sfx.uiConfirm();
          this.startTutorialRun();
        } else if (id === 'title:codex') {
          this.ui.codexData = loadCodexData();
          this.ui.codexTab = 'weapons';
          this.ui.codexPage = 0;
          sfx.uiConfirm();
          this.setScreen('CODEX');
        } else if (id === 'title:history') {
          sfx.uiConfirm();
          this.ui.clearHistory = loadClearHistory();
          this.ui.historyPage = 0;
          this.setScreen('HISTORY');
        } else if (id === 'title:mutator:toggle') {
          this.ui.mutatorsEnabled = !this.ui.mutatorsEnabled;
          if (
            this.ui.mutatorsEnabled &&
            (!this.ui.activeMutators || this.ui.activeMutators.length === 0)
          ) {
            this.ui.activeMutators = rollRandomMutators(2);
          }
          this.ui.mutatorInfoExpanded = this.ui.mutatorsEnabled;
          this.persistUserRunPrefs();
          sfx.uiMove();
        } else if (id === 'title:mutator:reroll') {
          this.ui.mutatorsEnabled = true;
          this.ui.activeMutators = rollRandomMutators(2, this.ui.activeMutators);
          this.ui.mutatorInfoExpanded = true;
          this.persistUserRunPrefs();
          sfx.uiConfirm();
        } else if (id === 'title:mutator:info') {
          this.ui.mutatorInfoExpanded = !this.ui.mutatorInfoExpanded;
          sfx.uiMove();
        } else if (id === 'title:mutator:info_close') {
          this.ui.mutatorInfoExpanded = false;
          sfx.uiMove();
        } else if (id.startsWith('title:diff:')) {
          const raw = id.slice('title:diff:'.length);
          if (raw === 'easy' || raw === 'normal' || raw === 'hard' || raw === 'hell') {
            const difficulty: GameDifficulty = raw;
            this.ui.selectedDifficulty = difficulty;
            this.persistUserRunPrefs();
            sfx.uiMove();
          }
        } else if (id.startsWith('title:map:')) {
          const raw = id.slice('title:map:'.length);
          if (raw === 'simple' || raw === 'normal' || raw === 'huge') {
            const mapComplexity: MapComplexity = raw;
            this.ui.selectedMapComplexity = mapComplexity;
            this.persistUserRunPrefs();
            sfx.uiMove();
          }
        }
        break;
      }

      case 'LAN_LOBBY': {
        this.handleLanLobbyClick(id);
        break;
      }

      case 'CODEX': {
        if (id === 'codex:back') {
          sfx.uiMove();
          this.setScreen('TITLE');
        } else if (
          id === 'codex:tab:weapons' ||
          id === 'codex:tab:relics' ||
          id === 'codex:tab:enemies' ||
          id === 'codex:tab:achievements'
        ) {
          this.ui.codexTab = id.slice('codex:tab:'.length) as
            | 'weapons'
            | 'relics'
            | 'enemies'
            | 'achievements';
          this.ui.codexPage = 0;
          sfx.uiMove();
        } else if (id === 'codex:prev') {
          this.ui.codexPage = Math.max(0, (this.ui.codexPage ?? 0) - 1);
          sfx.uiMove();
        } else if (id === 'codex:next') {
          this.ui.codexPage = (this.ui.codexPage ?? 0) + 1;
          sfx.uiMove();
        }
        break;
      }

      case 'SAVES': {
        if (id === 'saves:cancel_delete') {
          this.ui.deleteSlotConfirm = null;
          sfx.uiMove();
        } else if (id.startsWith('saves:confirm_delete:')) {
          const idx = Number(id.slice('saves:confirm_delete:'.length));
          if (Number.isInteger(idx) && idx >= 0 && idx < SAVE_SLOT_COUNT) {
            deleteSaveSlot(idx);
            this.ui.deleteSlotConfirm = null;
            this.ui.saveSlots = loadAllSaveSlots();
            this.ui.activeSaveSlot = pickDefaultSlotForNewRun(this.ui.saveSlots);
            sfx.uiConfirm();
          }
        } else if (id === 'saves:back') {
          this.ui.deleteSlotConfirm = null;
          sfx.uiMove();
          this.setScreen('TITLE');
        } else if (id.startsWith('saves:delete:')) {
          const idx = Number(id.slice('saves:delete:'.length));
          if (Number.isInteger(idx) && idx >= 0 && idx < SAVE_SLOT_COUNT) {
            this.ui.deleteSlotConfirm = idx;
            sfx.uiMove();
          }
        } else if (id.startsWith('saves:load:')) {
          const idx = Number(id.slice('saves:load:'.length));
          if (Number.isInteger(idx) && idx >= 0 && idx < SAVE_SLOT_COUNT) {
            this.ui.deleteSlotConfirm = null;
            sfx.uiConfirm();
            this.loadFromSaveSlot(idx);
          }
        } else if (id.startsWith('saves:new:')) {
          const idx = Number(id.slice('saves:new:'.length));
          if (Number.isInteger(idx) && idx >= 0 && idx < SAVE_SLOT_COUNT) {
            this.ui.deleteSlotConfirm = null;
            this.ui.activeSaveSlot = idx;
            sfx.uiConfirm();
            this.setScreen('CHAR_SELECT');
          }
        }
        break;
      }

      case 'HISTORY': {
        if (id === 'history:prev') {
          if (this.ui.historyPage > 0) {
            this.ui.historyPage = Math.max(0, this.ui.historyPage - 1);
            sfx.uiMove();
          }
        } else if (id === 'history:next') {
          const maxPage = Math.max(0, Math.ceil(this.ui.clearHistory.length / 5) - 1);
          if (this.ui.historyPage < maxPage) {
            this.ui.historyPage = Math.min(maxPage, this.ui.historyPage + 1);
            sfx.uiMove();
          }
        } else if (id === 'history:back') {
          sfx.uiMove();
          this.setScreen('TITLE');
        }
        break;
      }

      case 'TUTORIAL_DONE': {
        if (id === 'tutorial:title' || id === 'tutorial:start_run') {
          sfx.uiConfirm();
          this.ui.saveSlots = loadAllSaveSlots();
          this.ui.activeSaveSlot = pickDefaultSlotForNewRun(this.ui.saveSlots);
          this.setScreen('TITLE');
        }
        break;
      }

      case 'CHAR_SELECT': {
        if (id === 'char:back') {
          this.handleMenuBack();
        } else if (id === 'char:confirm' || id === 'char:start') {
          this.confirmMenuSelection();
        } else if (id === 'char:chromatic') {
          this.ui.chromaticEnabled = !this.ui.chromaticEnabled;
          this.persistUserRunPrefs();
          sfx.uiMove();
        } else if (id.startsWith('char:')) {
          const idx = Number(id.slice(5));
          if (Number.isInteger(idx) && idx >= 0 && idx < CHARACTERS.length) {
            if (this.ui.selectedIndex === idx) {
              // Clicking already-selected card confirms immediately
              this.confirmMenuSelection();
            } else {
              this.ui.selectedIndex = idx;
              sfx.uiMove();
            }
          }
        }
        break;
      }

      case 'REWARD': {
        if (id === 'reward:skip') {
          sfx.uiConfirm();
          this.finishRewardScreen();
        } else if (id.startsWith('reward_confirm:')) {
          const idx = Number(id.slice('reward_confirm:'.length));
          if (
            Number.isInteger(idx) &&
            idx >= 0 &&
            idx < this.ui.rewardChoices.length &&
            this.ui.rewardFocusedIndex === idx
          ) {
            this.ui.selectedIndex = idx;
            this.claimRewardAt(idx);
          }
        } else if (id.startsWith('reward:')) {
          const idx = Number(id.slice(7));
          if (Number.isInteger(idx) && idx >= 0 && idx < this.ui.rewardChoices.length) {
            // Anti-mistap: tapping a card focuses it and reveals the in-card Confirm CTA
            if (this.ui.rewardFocusedIndex !== idx) {
              this.ui.rewardFocusedIndex = idx;
              this.ui.selectedIndex = idx;
              sfx.uiMove();
            }
          }
        }
        break;
      }

      case 'SHOP': {
        if (!this.run) return;
        if (id === 'shop_swap_weapon') {
          this.swapShopActiveWeapon();
        } else if (id.startsWith('shop_weapon_slot:')) {
          const slot = Number(id.slice(17));
          if (slot >= 0 && slot < this.run.weapons.length) {
            this.run.activeWeaponIdx = slot;
            sfx.weaponSwap();
          }
        } else if (id === 'shop:buy' || id === 'shop_action:buy') {
          const idx = this.ui.selectedIndex;
          if (Number.isInteger(idx) && idx >= 0 && idx < this.ui.shopItems.length) {
            this.purchaseShopItem(idx);
          } else {
            sfx.hurt();
          }
        } else if (id === 'shop:reroll' || id === 'shop_action:reroll') {
          this.rerollShop();
        } else if (id === 'shop:leave' || id === 'shop_action:leave' || id === 'shop_leave') {
          this.leaveShop();
        } else if (id.startsWith('shop:') || id.startsWith('shop_item:')) {
          const rawIdx = id.startsWith('shop:') ? id.slice(5) : id.slice(10);
          const idx = Number(rawIdx);
          if (Number.isInteger(idx) && idx >= 0 && idx < this.ui.shopItems.length) {
            this.ui.selectedIndex = idx;
            sfx.uiMove();
          }
        }
        break;
      }

      case 'FORGE': {
        if (!this.run) return;
        if (id === 'forge:leave') {
          this.leaveForge();
        } else if (id === 'forge:fuse') {
          this.handleForgeFuse();
        } else if (id === 'forge:dismantle') {
          this.handleForgeDismantle();
        } else if (id === 'forge:gacha' || id === 'forge:reforge') {
          this.handleForgeGacha();
        } else if (id === 'forge:swap') {
          this.swapShopActiveWeapon();
        } else if (id.startsWith('forge:weapon_slot:')) {
          const slot = Number(id.slice('forge:weapon_slot:'.length));
          if (Number.isInteger(slot) && slot >= 0 && slot < this.run.weapons.length) {
            this.run.activeWeaponIdx = slot;
            sfx.weaponSwap();
          }
        }
        break;
      }

      case 'SACRIFICE': {
        if (!this.run) return;
        if (id === 'sacrifice:leave') {
          this.leaveSacrifice();
        } else if (id.startsWith('sacrifice:')) {
          const idx = Number(id.slice(10));
          if (Number.isInteger(idx) && idx >= 0 && idx < this.ui.sacrificeChoices.length) {
            this.ui.selectedIndex = idx;
            this.executeSacrificeChoice(idx);
          }
        }
        break;
      }

      case 'SECTOR3_CHOICE': {
        if (id === 'sector3:victory') {
          this.ui.selectedIndex = 0;
          this.confirmMenuSelection();
        } else if (id === 'sector3:abyss') {
          this.ui.selectedIndex = 1;
          this.confirmMenuSelection();
        }
        break;
      }

      case 'PAUSED': {
        if (id === 'pause:confirm_retry') {
          this.ui.pauseConfirmAction = null;
          sfx.uiConfirm();
          this.retryCurrentStage();
        } else if (id === 'pause:confirm_abandon') {
          this.ui.pauseConfirmAction = null;
          sfx.hurt();
          this.abandonActiveRun();
        } else if (id === 'pause:cancel_confirm') {
          sfx.uiMove();
          this.ui.pauseConfirmAction = null;
        } else if (this.ui.pauseConfirmAction !== null) {
          // Ignore background clicks while two-step confirmation is active
          break;
        } else if (id === 'pause:resume') {
          const idx = this.getPauseActionIds().indexOf(id);
          if (idx >= 0) this.ui.selectedIndex = idx;
          sfx.uiConfirm();
          this.setScreen('PLAYING');
        } else if (id === 'pause:home') {
          const idx = this.getPauseActionIds().indexOf(id);
          if (idx >= 0) this.ui.selectedIndex = idx;
          sfx.uiConfirm();
          if (this.run && !this.run.isTutorial && this.coopRole !== 'guest') {
            this.autoSaveCurrentRun();
          }
          if (this.coopRole !== 'none') {
            this.closeCoopSession();
          }
          this.ui.saveSlots = loadAllSaveSlots();
          this.clearTransientInputs();
          this.ui.pauseConfirmAction = null;
          this.setScreen('TITLE');
        } else if (id === 'pause:layout') {
          const idx = this.getPauseActionIds().indexOf(id);
          if (idx >= 0) this.ui.selectedIndex = idx;
          sfx.uiConfirm();
          if (this.layoutEditorHandler) {
            this.isLayoutEditorOpen = true;
            this.layoutEditorHandler(() => {
              this.isLayoutEditorOpen = false;
            });
          }
        } else if (id === 'pause:swap_weapon_pos') {
          const idx = this.getPauseActionIds().indexOf(id);
          if (idx >= 0) this.ui.selectedIndex = idx;
          const swapped = this.weaponSlotSwapHandler
            ? this.weaponSlotSwapHandler()
            : !this.ui.weaponSlotsSwapped;
          this.ui.weaponSlotsSwapped = swapped;
          sfx.uiConfirm();
          this.ui.saveToastText = swapped
            ? '武器键位：副武在上 / 主武在下'
            : '武器键位：主武在上 / 副武在下';
          this.ui.saveToastTimer = 1.8;
        } else if (id === 'pause:mute') {
          const idx = this.getPauseActionIds().indexOf(id);
          if (idx >= 0) this.ui.selectedIndex = idx;
          this.ui.muted = sfx.toggleMute();
        } else if (id === 'pause:dev') {
          const idx = this.getPauseActionIds().indexOf(id);
          if (idx >= 0) this.ui.selectedIndex = idx;
          sfx.uiConfirm();
          this.devPanelHandler?.();
        } else if (id === 'pause:retry') {
          const idx = this.getPauseActionIds().indexOf(id);
          if (idx >= 0) this.ui.selectedIndex = idx;
          sfx.uiMove();
          this.ui.pauseConfirmAction = 'retry';
        } else if (id === 'pause:abandon') {
          const idx = this.getPauseActionIds().indexOf(id);
          if (idx >= 0) this.ui.selectedIndex = idx;
          sfx.uiMove();
          this.ui.pauseConfirmAction = 'abandon';
        } else if (id.startsWith('pause:swap_weapon:')) {
          const slot = Number(id.slice('pause:swap_weapon:'.length));
          if (
            this.run &&
            Number.isInteger(slot) &&
            slot >= 0 &&
            slot < this.run.weapons.length
          ) {
            this.run.activeWeaponIdx = slot;
            sfx.weaponSwap();
          }
        }
        break;
      }

      case 'VICTORY': {
        if (id === 'end:new_run') {
          this.ui.selectedIndex = 0;
          this.confirmMenuSelection();
        } else if (id === 'end:title') {
          this.ui.selectedIndex = 1;
          this.confirmMenuSelection();
        }
        break;
      }

      case 'GAME_OVER': {
        if (id === 'end:retry_stage') {
          this.ui.selectedIndex = 0;
          this.confirmMenuSelection();
        } else if (id === 'end:new_run') {
          this.ui.selectedIndex = 1;
          this.confirmMenuSelection();
        } else if (id === 'end:title') {
          this.ui.selectedIndex = 2;
          this.confirmMenuSelection();
        }
        break;
      }

      case 'PLAYING':
        break;
    }
  }

  private getMenuOptionCount(): number {
    switch (this.screen) {
      case 'TITLE':
        return this.getTitleActionIds().length;
      case 'SAVES':
        return this.ui.deleteSlotConfirm !== null ? 0 : SAVE_SLOT_COUNT + 1;
      case 'HISTORY':
        return this.getHistoryActionIds().length;
      case 'CODEX':
        return 0;
      case 'TUTORIAL_DONE':
        return 1;
      case 'CHAR_SELECT':
        return CHARACTERS.length;
      case 'LAN_LOBBY':
        return 0;
      case 'REWARD':
        return Math.max(1, this.ui.rewardChoices.length);
      case 'SHOP':
        return Math.max(1, this.ui.shopItems.length);
      case 'FORGE':
        return 0;
      case 'SACRIFICE':
        return this.ui.sacrificeChoices.length + 1; // 1 Sacrifice contract + Leave
      case 'SECTOR3_CHOICE':
        return 2;
      case 'PAUSED':
        return this.ui.pauseConfirmAction !== null ? 0 : this.getPauseActionIds().length;
      case 'VICTORY':
        return 2;
      case 'GAME_OVER':
        return 3;
      case 'PLAYING':
        return 0;
    }
  }

  private moveMenuSelection(delta: number): void {
    const count = this.getMenuOptionCount();
    if (this.screen === 'REWARD') {
      if (this.ui.rewardChoices.length === 0) return;
      const n = this.ui.rewardChoices.length;
      const cur = this.ui.rewardFocusedIndex;
      const next =
        cur === null || cur === undefined
          ? delta >= 0
            ? 0
            : n - 1
          : (cur + delta + n) % n;
      this.ui.rewardFocusedIndex = next;
      this.ui.selectedIndex = next;
      sfx.uiMove();
      return;
    }
    if (count <= 1) return;
    this.ui.selectedIndex = (this.ui.selectedIndex + delta + count) % count;
    sfx.uiMove();
  }

  private handleMenuBack(): void {
    if (this.screen === 'PAUSED') {
      if (this.ui.pauseConfirmAction !== null) {
        sfx.uiMove();
        this.ui.pauseConfirmAction = null;
        return;
      }
      sfx.uiMove();
      this.setScreen('PLAYING');
    } else if (this.screen === 'SAVES') {
      if (this.ui.deleteSlotConfirm !== null) {
        sfx.uiMove();
        this.ui.deleteSlotConfirm = null;
        return;
      }
      sfx.uiMove();
      this.setScreen('TITLE');
    } else if (
      this.screen === 'HISTORY' ||
      this.screen === 'CODEX' ||
      this.screen === 'TUTORIAL_DONE'
    ) {
      sfx.uiMove();
      this.setScreen('TITLE');
    } else if (this.screen === 'CHAR_SELECT') {
      sfx.uiMove();
      this.setScreen('TITLE');
    } else if (this.screen === 'LAN_LOBBY') {
      this.handleLanLobbyClick('lan:back');
    } else if (this.screen === 'SHOP') {
      this.leaveShop();
    } else if (this.screen === 'FORGE') {
      this.leaveForge();
    } else if (this.screen === 'SACRIFICE') {
      this.leaveSacrifice();
    } else if (this.screen === 'VICTORY' || this.screen === 'GAME_OVER') {
      sfx.uiMove();
      this.resetRunToTitle();
    }
  }

  private abandonActiveRun(): void {
    if (this.run && !this.run.isTutorial && this.run.saveSlotIndex !== undefined) {
      deleteSaveSlot(this.run.saveSlotIndex);
      this.ui.saveSlots = loadAllSaveSlots();
      this.ui.activeSaveSlot = pickDefaultSlotForNewRun(this.ui.saveSlots);
    }
    this.resetRunToTitle();
  }

  private resetRunToTitle(): void {
    this.closeCoopSession();
    this.run = null;
    this.level = null;
    this.player = null;
    this.activePoi = null;
    this.pendingAfterReward = 'NEXT_STAGE';
    this.pendingStageCarryStyleEnergy = 0;
    this.lastStageAttempt = null;
    this.ui.lastStageSummary = null;
    this.ui.rewardChoices = [];
    this.ui.rewardTitle = undefined;
    this.ui.rewardSubtitle = undefined;
    this.ui.rewardFocusedIndex = null;
    this.ui.shopItems = [];
    this.ui.shopContext = 'poi';
    this.ui.sacrificeChoices = [];
    this.ui.forgeFeedback = null;
    this.ui.trueVictory = false;
    this.ui.saveSlots = loadAllSaveSlots();
    this.ui.activeSaveSlot = pickDefaultSlotForNewRun(this.ui.saveSlots);
    this.ui.clearHistory = loadClearHistory();
    this.setScreen('TITLE');
  }

  private finishRewardScreen(): void {
    this.ui.rewardChoices = [];
    this.ui.rewardTitle = undefined;
    this.ui.rewardSubtitle = undefined;
    this.ui.rewardFocusedIndex = null;
    const nextAction = this.pendingAfterReward;
    this.pendingAfterReward = 'NEXT_STAGE';
    this.autoSaveCurrentRun();

    if (nextAction === 'RETURN_TO_SHOP' && this.run) {
      this.setScreen('SHOP');
      this.selectNextUnsoldShopItem(0);
    } else if (nextAction === 'RESUME_PLAYING' && this.level && this.player) {
      this.setScreen('PLAYING');
    } else if (this.run) {
      this.openIntermissionShop(this.run);
    } else {
      this.setScreen('TITLE');
    }
  }

  private claimRewardAt(index: number): void {
    if (!this.run) return;
    if (this.ui.rewardChoices.length === 0) {
      sfx.uiConfirm();
      this.finishRewardScreen();
      return;
    }
    const idx = clamp(index, 0, this.ui.rewardChoices.length - 1);
    const relic = this.ui.rewardChoices[idx];
    relic.apply(this.run);
    this.run.relicCounts[relic.id] = (this.run.relicCounts[relic.id] ?? 0) + 1;
    if (!Array.isArray(this.run.relicOrder)) {
      this.run.relicOrder = [];
    }
    this.run.relicOrder.push(relic.id);
    if (!this.run.isTutorial) {
      this.ui.codexData = recordCodexRelic(relic.id);
    }
    if (this.coopRole === 'host' && this.coopGuestRun) {
      syncHostEconomyAndTalentsToGuest(this.run, this.coopGuestRun);
    }

    if (this.pendingAfterReward === 'RETURN_TO_SHOP') {
      this.ui.saveToastText = `✦ 已替换为新天赋：${relic.name}`;
      this.ui.saveToastTimer = 2.2;
    } else if (this.pendingAfterReward === 'RESUME_PLAYING' && this.level && this.player) {
      this.level.eventBannerText = `✦ 献祭觉醒 · ${relic.name}`;
      this.level.eventBannerSub = relic.desc;
      this.level.eventBannerColor = relic.color || '#e056fd';
      this.level.eventBannerTimer = 3.4;
      spawnParticles(
        this.level,
        this.player.x,
        this.player.y,
        16,
        relic.color,
        50,
        175,
        3,
        7,
        'diamond'
      );
      addFloatingText(
        this.level,
        this.player.x,
        this.player.y - 34,
        `获得天赋：${relic.name}`,
        relic.color,
        1.18
      );
    }
    sfx.uiConfirm();
    this.finishRewardScreen();
  }

  private confirmMenuSelection(): void {
    switch (this.screen) {
      case 'TITLE': {
        const ids = this.getTitleActionIds();
        const targetId = ids[clamp(this.ui.selectedIndex, 0, Math.max(0, ids.length - 1))];
        if (targetId) {
          this.handleClickRect(targetId);
        }
        break;
      }

      case 'SAVES': {
        if (this.ui.deleteSlotConfirm !== null) {
          const idx = this.ui.deleteSlotConfirm;
          deleteSaveSlot(idx);
          this.ui.deleteSlotConfirm = null;
          this.ui.saveSlots = loadAllSaveSlots();
          this.ui.activeSaveSlot = pickDefaultSlotForNewRun(this.ui.saveSlots);
          sfx.uiConfirm();
        } else if (this.ui.selectedIndex >= SAVE_SLOT_COUNT) {
          sfx.uiMove();
          this.setScreen('TITLE');
        } else {
          const idx = clamp(this.ui.selectedIndex, 0, SAVE_SLOT_COUNT - 1);
          const slot = this.ui.saveSlots[idx];
          sfx.uiConfirm();
          if (slot) {
            this.loadFromSaveSlot(idx);
          } else {
            this.ui.activeSaveSlot = idx;
            this.setScreen('CHAR_SELECT');
          }
        }
        break;
      }

      case 'HISTORY': {
        const ids = this.getHistoryActionIds();
        const targetId = ids[clamp(this.ui.selectedIndex, 0, Math.max(0, ids.length - 1))];
        if (targetId) {
          this.handleClickRect(targetId);
        }
        break;
      }

      case 'CODEX':
        break;

      case 'TUTORIAL_DONE': {
        this.handleClickRect('tutorial:title');
        break;
      }

      case 'CHAR_SELECT': {
        const char = CHARACTERS[this.ui.selectedIndex] ?? CHARACTERS[0];
        sfx.uiConfirm();
        this.startNewRun(char.id);
        break;
      }

      case 'LAN_LOBBY':
        break;

      case 'REWARD': {
        if (!this.run) return;
        if (this.ui.rewardChoices.length === 0) {
          sfx.uiConfirm();
          this.finishRewardScreen();
          return;
        }
        if (this.ui.rewardFocusedIndex === null || this.ui.rewardFocusedIndex === undefined) {
          this.ui.rewardFocusedIndex = 0;
          this.ui.selectedIndex = 0;
          sfx.uiMove();
          return;
        }
        this.claimRewardAt(this.ui.rewardFocusedIndex);
        break;
      }

      case 'SHOP': {
        if (!this.run) return;
        const n = this.ui.shopItems.length;
        if (this.ui.selectedIndex >= 0 && this.ui.selectedIndex < n) {
          this.purchaseShopItem(this.ui.selectedIndex);
        }
        break;
      }

      case 'FORGE':
        break;

      case 'SACRIFICE': {
        if (!this.run) return;
        if (this.ui.selectedIndex < this.ui.sacrificeChoices.length) {
          this.executeSacrificeChoice(this.ui.selectedIndex);
        } else {
          this.leaveSacrifice();
        }
        break;
      }

      case 'SECTOR3_CHOICE': {
        if (!this.run) return;
        sfx.uiConfirm();
        if (this.ui.selectedIndex === 0) {
          // Main Story Victory
          this.pendingStageCarryStyleEnergy = 0;
          this.ui.trueVictory = false;
          this.saveBestRecord(this.run);
          if (!this.run.isTutorial) {
            this.run.difficulty = this.run.difficulty ?? 'normal';
            this.run.mapComplexity = this.run.mapComplexity ?? 'normal';
            this.run.maxStyleRank = this.run.maxStyleRank ?? 'NONE';
            this.run.styleSTimeSec = Math.round(this.run.styleSTimeSec ?? 0);
            recordClearRun(this.run, 'main');
            this.ui.clearHistory = loadClearHistory();
            this.recordVictoryCodexAndToast(this.run, false);
            if (this.run.saveSlotIndex !== undefined) {
              deleteSaveSlot(this.run.saveSlotIndex);
              this.ui.saveSlots = loadAllSaveSlots();
              this.ui.activeSaveSlot = pickDefaultSlotForNewRun(this.ui.saveSlots);
            }
          }
          this.setScreen('VICTORY');
        } else {
          // Enter Sector 4 Bonus Void Abyss (4-1 .. 4-5)!
          // Strictly preserve HP and MP; only refill Shield on stage transition
          this.run.sectorIndex = 3;
          this.run.stageIndex = 0;
          this.run.inVoidAbyss = true;
          this.run.shield = this.run.maxShield;
          this.run.shieldRegenDelay = 0;
          this.run.shieldRegenAccum = 0;
          this.saveBestRecord(this.run);
          this.autoSaveCurrentRun();
          const choices = rollRelicChoices(this.run, 3);
          if (choices.length > 0) {
            this.ui.rewardChoices = choices;
            this.ui.rewardTitle = '星穹赐福';
            this.ui.rewardSubtitle = '虚空深渊在前方展开，选一项带走';
            this.pendingAfterReward = 'NEXT_STAGE';
            this.setScreen('REWARD');
          } else {
            this.startStage(3, 0);
          }
        }
        break;
      }

      case 'PAUSED': {
        if (this.ui.pauseConfirmAction === 'retry') {
          this.ui.pauseConfirmAction = null;
          sfx.uiConfirm();
          this.retryCurrentStage();
        } else if (this.ui.pauseConfirmAction === 'abandon') {
          this.ui.pauseConfirmAction = null;
          sfx.hurt();
          this.abandonActiveRun();
        } else {
          const ids = this.getPauseActionIds();
          const targetId = ids[clamp(this.ui.selectedIndex, 0, Math.max(0, ids.length - 1))];
          if (targetId) {
            this.handleClickRect(targetId);
          }
        }
        break;
      }

      case 'VICTORY': {
        sfx.uiConfirm();
        if (this.ui.selectedIndex === 1 || this.coopRole === 'guest') {
          this.resetRunToTitle();
        } else {
          this.closeCoopSession();
          this.run = null;
          this.level = null;
          this.player = null;
          this.activePoi = null;
          this.pendingAfterReward = 'NEXT_STAGE';
          this.lastStageAttempt = null;
          this.ui.lastStageSummary = null;
          this.ui.rewardChoices = [];
          this.ui.rewardTitle = undefined;
          this.ui.rewardSubtitle = undefined;
          this.ui.rewardFocusedIndex = null;
          this.ui.shopItems = [];
          this.ui.shopContext = 'poi';
          this.ui.sacrificeChoices = [];
          this.ui.trueVictory = false;
          this.ui.saveSlots = loadAllSaveSlots();
          this.ui.activeSaveSlot = pickDefaultSlotForNewRun(this.ui.saveSlots);
          this.setScreen('CHAR_SELECT');
        }
        break;
      }

      case 'GAME_OVER': {
        sfx.uiConfirm();
        if (this.coopRole === 'guest') {
          if (this.ui.selectedIndex === 2) {
            this.resetRunToTitle();
          }
          break;
        }
        if (this.ui.selectedIndex === 0) {
          this.retryCurrentStage();
        } else if (this.ui.selectedIndex === 2) {
          this.resetRunToTitle();
        } else {
          this.closeCoopSession();
          this.run = null;
          this.level = null;
          this.player = null;
          this.activePoi = null;
          this.pendingAfterReward = 'NEXT_STAGE';
          this.lastStageAttempt = null;
          this.ui.lastStageSummary = null;
          this.ui.rewardChoices = [];
          this.ui.rewardTitle = undefined;
          this.ui.rewardSubtitle = undefined;
          this.ui.rewardFocusedIndex = null;
          this.ui.shopItems = [];
          this.ui.shopContext = 'poi';
          this.ui.sacrificeChoices = [];
          this.ui.trueVictory = false;
          this.ui.saveSlots = loadAllSaveSlots();
          this.ui.activeSaveSlot = pickDefaultSlotForNewRun(this.ui.saveSlots);
          this.setScreen('CHAR_SELECT');
        }
        break;
      }

      case 'PLAYING':
        break;
    }
  }

  private setScreen(screen: GameScreen): void {
    this.screen = screen;
    this.ui.selectedIndex = 0;
    this.ui.hoveredId = null;
    this.ui.pauseConfirmAction = null;
    this.ui.deleteSlotConfirm = null;
    this.ui.minimapExpanded = false;
    if (screen === 'CHAR_SELECT' || screen === 'CODEX') {
      this.ui.codexData = loadCodexData();
    }
    if (screen === 'REWARD') {
      const isTouch = this.touchControlsEnabled || Boolean(this.touchModeChecker?.());
      this.ui.isTouchUi = isTouch;
      this.ui.rewardFocusedIndex =
        this.ui.rewardChoices.length === 0 || isTouch ? null : 0;
    } else {
      this.ui.rewardFocusedIndex = null;
    }
    this.canvas.style.cursor = 'default';
    this.clearTransientInputs();
    if (screen !== 'PLAYING') {
      this.mouseLeftDown = false;
      this.clearTouchHeldInputs();
    }
    if (screen === 'PAUSED' && this.coopRole !== 'guest') {
      this.autoSaveCurrentRun();
    }
    if (this.coopRole === 'host' && this.lanSession.status === 'connected') {
      this.sendHostSnapshotNow();
    }
  }

  private autoSaveCurrentRun(): void {
    if (!this.run || this.run.isTutorial || this.coopRole !== 'none') return;
    const slot = clamp(
      this.run.saveSlotIndex ?? this.ui.activeSaveSlot,
      0,
      SAVE_SLOT_COUNT - 1
    );
    this.run.saveSlotIndex = slot;
    saveRunToSlot(slot, this.run, this.runSeed);
    this.ui.saveSlots = loadAllSaveSlots();
  }

  private startTutorialRun(): void {
    const char = getCharacter('flare');
    const starterWeapon: WeaponInstance = createWeaponInstance(1, char.weaponId);

    const run: RunState = {
      characterId: char.id,
      sectorIndex: 0,
      stageIndex: 0,
      stagesPerSector: STAGES_PER_SECTOR,
      mainSectors: 3,
      inVoidAbyss: false,
      hp: char.maxHp,
      maxHp: char.maxHp,
      shield: char.maxShield,
      maxShield: char.maxShield,
      shieldRegenDelay: 0,
      shieldRegenAccum: 0,
      mp: char.maxMp,
      maxMp: char.maxMp,
      diamonds: 6,
      totalKills: 0,
      vampireCounter: 0,
      stagesCleared: 0,
      weapons: [starterWeapon],
      activeWeaponIdx: 0,
      nextWeaponUid: 2,
      relicCounts: {},
      relicOrder: [],
      mods: createDefaultModifiers(),
      shopRerollCost: 4,
      shopTalentRerollCost: 8,
      maxStyleRank: 'NONE',
      styleSTimeSec: 0,
      difficulty: 'normal',
      mapComplexity: 'simple',
      isTutorial: true,
      saveSlotIndex: undefined,
      runElapsedSec: 0,
    };

    this.run = run;
    this.activePoi = null;
    this.pendingAfterReward = 'NEXT_STAGE';
    this.pendingStageCarryStyleEnergy = 0;
    this.lastStageAttempt = null;
    this.ui.lastStageSummary = null;
    this.ui.rewardChoices = [];
    this.ui.rewardTitle = undefined;
    this.ui.rewardSubtitle = undefined;
    this.ui.rewardFocusedIndex = null;
    this.ui.shopItems = [];
    this.ui.shopContext = 'poi';
    this.ui.sacrificeChoices = [];
    this.ui.forgeFeedback = null;
    this.ui.trueVictory = false;
    this.devPoiCycleIndex = 0;

    const level = generateTutorialLevel(run);
    const player = createInitialPlayer(level, run);
    initPlayerStyleFields(player, 0);
    level.lockTarget = findLockTarget(level, player, run);

    this.level = level;
    this.player = player;
    this.camera.x = player.x;
    this.camera.y = player.y;
    this.camera.zoom = this.computeTargetZoom(level, player);
    this.setScreen('PLAYING');
  }

  private loadFromSaveSlot(slotIndex: number): void {
    const safeIdx = clamp(Math.round(slotIndex), 0, SAVE_SLOT_COUNT - 1);
    const slots = loadAllSaveSlots();
    this.ui.saveSlots = slots;
    const slot = slots[safeIdx];
    if (!slot) {
      this.ui.activeSaveSlot = safeIdx;
      this.setScreen('CHAR_SELECT');
      return;
    }

    const clonedRun = JSON.parse(JSON.stringify(slot.run)) as RunState;
    if (Array.isArray(clonedRun.weapons)) {
      clonedRun.weapons = clonedRun.weapons.map((w) => ({
        ...w,
        rarity: getWeaponDef(w.weaponId).rarity,
      }));
    }
    clonedRun.saveSlotIndex = safeIdx;
    clonedRun.isTutorial = false;
    clonedRun.difficulty =
      clonedRun.difficulty === 'easy' ||
      clonedRun.difficulty === 'normal' ||
      clonedRun.difficulty === 'hard' ||
      clonedRun.difficulty === 'hell'
        ? clonedRun.difficulty
        : 'normal';
    clonedRun.mapComplexity =
      clonedRun.mapComplexity === 'simple' ||
      clonedRun.mapComplexity === 'normal' ||
      clonedRun.mapComplexity === 'huge'
        ? clonedRun.mapComplexity
        : 'normal';
    if (!Array.isArray(clonedRun.relicOrder)) {
      clonedRun.relicOrder = Object.entries(clonedRun.relicCounts ?? {})
        .filter(([, count]) => count > 0)
        .map(([id]) => id);
    }
    if (
      typeof clonedRun.shopTalentRerollCost !== 'number' ||
      !Number.isFinite(clonedRun.shopTalentRerollCost)
    ) {
      clonedRun.shopTalentRerollCost = 8;
    }
    if (
      typeof clonedRun.forgeGachaCount !== 'number' ||
      !Number.isFinite(clonedRun.forgeGachaCount)
    ) {
      clonedRun.forgeGachaCount = 0;
    }
    if (!Array.isArray(clonedRun.activeMutators)) {
      clonedRun.activeMutators = [];
    }
    clonedRun.bossDamagedThisStage = false;
    clonedRun.usedNonMeleeThisRun = Boolean(clonedRun.usedNonMeleeThisRun);
    clonedRun.fusedWeaponThisRun = Boolean(clonedRun.fusedWeaponThisRun);
    clonedRun.maxStyleRank =
      clonedRun.maxStyleRank === 'A' || clonedRun.maxStyleRank === 'S'
        ? clonedRun.maxStyleRank
        : 'NONE';
    clonedRun.styleSTimeSec =
      typeof clonedRun.styleSTimeSec === 'number' &&
      Number.isFinite(clonedRun.styleSTimeSec) &&
      clonedRun.styleSTimeSec >= 0
        ? clonedRun.styleSTimeSec
        : 0;
    this.run = clonedRun;
    this.runSeed = slot.runSeed;
    this.ui.activeSaveSlot = safeIdx;
    this.activePoi = null;
    this.pendingAfterReward = 'NEXT_STAGE';
    this.pendingStageCarryStyleEnergy = 0;
    this.lastStageAttempt = null;
    this.ui.lastStageSummary = null;
    this.ui.rewardChoices = [];
    this.ui.rewardTitle = undefined;
    this.ui.rewardSubtitle = undefined;
    this.ui.rewardFocusedIndex = null;
    this.ui.shopItems = [];
    this.ui.shopContext = 'poi';
    this.ui.sacrificeChoices = [];
    this.ui.forgeFeedback = null;
    this.ui.trueVictory = false;
    this.startStage(this.run.sectorIndex, this.run.stageIndex, undefined, undefined, false);
  }

  private startNewRun(characterId: RunState['characterId'], slotIndex?: number): void {
    const char = CHARACTERS.find((c) => c.id === characterId) ?? CHARACTERS[0];
    const slot =
      slotIndex !== undefined
        ? clamp(slotIndex, 0, SAVE_SLOT_COUNT - 1)
        : clamp(this.ui.activeSaveSlot, 0, SAVE_SLOT_COUNT - 1);
    this.ui.activeSaveSlot = slot;
    this.runSeed = Math.floor(Math.random() * 1_000_000_000) + 1;

    const starterWeapon: WeaponInstance = createWeaponInstance(1, char.weaponId);
    const difficulty = this.ui.selectedDifficulty;
    const effectiveStats = getEffectiveCharacterStats(char, difficulty);
    const baseMods = createDefaultModifiers();
    baseMods.damageMult = effectiveStats.damageMult;
    baseMods.cooldownMult = effectiveStats.cooldownMult;
    baseMods.shieldRegenSpeedMult = effectiveStats.shieldRegenSpeedMult;

    const activeMutators = this.ui.mutatorsEnabled ? [...(this.ui.activeMutators ?? [])] : [];
    const maxShield = activeMutators.includes('glass_cannon')
      ? Math.max(1, effectiveStats.maxShield - 2)
      : effectiveStats.maxShield;
    this.ui.codexData = recordCodexWeapon(char.weaponId);
    const chromaticSkin = Boolean(
      this.ui.chromaticEnabled && this.ui.codexData?.unlockedChromaticChars?.includes(char.id)
    );

    this.run = {
      characterId: char.id,
      sectorIndex: 0,
      stageIndex: 0,
      stagesPerSector: STAGES_PER_SECTOR,
      mainSectors: 3,
      inVoidAbyss: false,
      hp: effectiveStats.maxHp,
      maxHp: effectiveStats.maxHp,
      shield: maxShield,
      maxShield,
      shieldRegenDelay: 0,
      shieldRegenAccum: 0,
      mp: effectiveStats.maxMp,
      maxMp: effectiveStats.maxMp,
      diamonds: 3,
      totalKills: 0,
      vampireCounter: 0,
      stagesCleared: 0,
      weapons: [starterWeapon],
      activeWeaponIdx: 0,
      nextWeaponUid: 2,
      relicCounts: {},
      relicOrder: [],
      mods: baseMods,
      shopRerollCost: 4,
      shopTalentRerollCost: 8,
      forgeGachaCount: 0,
      activeMutators,
      chromaticSkin,
      bossDamagedThisStage: false,
      usedNonMeleeThisRun: false,
      fusedWeaponThisRun: false,
      maxStyleRank: 'NONE',
      styleSTimeSec: 0,
      difficulty,
      mapComplexity: this.ui.selectedMapComplexity,
      isTutorial: false,
      saveSlotIndex: slot,
      runElapsedSec: 0,
    };

    this.level = null;
    this.player = null;
    this.activePoi = null;
    this.pendingAfterReward = 'NEXT_STAGE';
    this.pendingStageCarryStyleEnergy = 0;
    this.ui.lastStageSummary = null;
    this.ui.rewardChoices = [];
    this.ui.rewardTitle = undefined;
    this.ui.rewardSubtitle = undefined;
    this.ui.rewardFocusedIndex = null;
    this.ui.shopItems = [];
    this.ui.shopContext = 'poi';
    this.ui.sacrificeChoices = [];
    this.ui.forgeFeedback = null;
    this.ui.trueVictory = false;
    this.startStage(0, 0, undefined, undefined, false);
    this.autoSaveCurrentRun();
  }

  private startStage(
    sectorIndex: number,
    stageIndex: number,
    customSeed?: number,
    forcedBossId?: BossId,
    preserveStyle = true,
    sendCoopStageInit = true
  ): void {
    if (!this.run) return;
    const run = this.run;
    const prevEnergy = preserveStyle
      ? this.player
        ? (this.player.styleEnergy ?? 0)
        : this.pendingStageCarryStyleEnergy
      : 0;
    this.pendingStageCarryStyleEnergy = 0;
    const carryEnergy =
      prevEnergy >= STYLE_S_THRESHOLD
        ? 86
        : prevEnergy >= STYLE_A_THRESHOLD
          ? 47
          : 0;

    const s = clamp(Math.round(sectorIndex), 0, 3);
    const st = clamp(Math.round(stageIndex), 0, STAGES_PER_SECTOR - 1);
    run.sectorIndex = s;
    run.stageIndex = st;
    run.inVoidAbyss = s >= 3;

    // Strictly preserve HP & MP across stages; only refill Shield on stage entry
    run.hp = clamp(run.hp, 1, run.maxHp);
    run.mp = clamp(run.mp, 0, run.maxMp);
    run.shield = run.maxShield;
    run.shieldRegenDelay = 0;
    run.shieldRegenAccum = 0;
    run.bossDamagedThisStage = false;

    const seed = customSeed ?? getStageSeed(this.runSeed, s, st);
    this.activePoi = null;
    this.devPoiCycleIndex = 0;
    this.lastStageAttempt = {
      sectorIndex: s,
      stageIndex: st,
      seed,
      entryHp: run.hp,
      entryMp: run.mp,
      entryDiamonds: run.diamonds,
      forcedBossId,
    };

    const level = generateLevel(s, st, seed, run, forcedBossId);
    const player = createInitialPlayer(level, run);
    initPlayerStyleFields(player, carryEnergy);
    level.lockTarget = findLockTarget(level, player, run);

    if (this.coopRole === 'host' && this.coopGuestRun) {
      if (this.coopGuestRun.hp <= 0) {
        this.coopGuestRun.hp = Math.max(2, Math.ceil(this.coopGuestRun.maxHp * 0.5));
      }
      syncHostEconomyAndTalentsToGuest(run, this.coopGuestRun, { fullShield: true });
      scaleLevelForCoop2P(level);
      const guestPlayer = spawnCoopGuestPlayer(level, this.coopGuestRun);
      this.coopGuestPlayer = guestPlayer;
      level.coopPartner = buildCoopPartnerView(2, guestPlayer, this.coopGuestRun);
      level.coopPingMs = this.lanSession.pingMs;
      this.coopSnapshotLevel = level;
      this.coopSnapshotHostPlayer = player;
      this.coopGuestInput = createEmptyGuestInput(this.coopGuestInput.seq);

      if (sendCoopStageInit && this.lanSession.status === 'connected') {
        this.lanSession.send({
          t: 'stage_init',
          sectorIndex: s,
          stageIndex: st,
          seed,
          forcedBossId,
          hostHero: run.characterId,
          guestHero: this.coopGuestRun.characterId,
          hostHp: run.hp,
          hostMaxHp: run.maxHp,
          hostShield: run.shield,
          hostMaxShield: run.maxShield,
          guestHp: this.coopGuestRun.hp,
          guestMaxHp: this.coopGuestRun.maxHp,
          guestShield: this.coopGuestRun.shield,
          guestMaxShield: this.coopGuestRun.maxShield,
          guestWeapons: this.coopGuestRun.weapons.map((w) => ({ ...w, mods: [...w.mods] })),
          guestActiveWeaponIdx: this.coopGuestRun.activeWeaponIdx,
          diamonds: run.diamonds,
          relicCounts: { ...run.relicCounts },
        });
      }
    }

    this.level = level;
    this.player = player;
    this.camera.x = player.x;
    this.camera.y = player.y;
    this.camera.zoom = this.computeTargetZoom(level, player);
    this.autoSaveCurrentRun();
    this.setScreen('PLAYING');
  }

  private retryCurrentStage(): void {
    if (this.run?.isTutorial) {
      this.keys.clear();
      this.mouseLeftDown = false;
      this.clearTransientInputs();
      this.startTutorialRun();
      return;
    }
    if (!this.run || !this.lastStageAttempt) {
      this.setScreen('CHAR_SELECT');
      return;
    }
    const run = this.run;
    const attempt = this.lastStageAttempt;

    // Fair retry baseline without infinite HP/MP/gold farming
    run.hp = Math.min(run.maxHp, Math.max(Math.ceil(run.maxHp * 0.6), attempt.entryHp));
    run.mp = Math.min(run.maxMp, Math.max(Math.round(run.maxMp * 0.45), attempt.entryMp));
    run.shield = run.maxShield;
    run.shieldRegenDelay = 0;
    run.shieldRegenAccum = 0;
    run.diamonds = Math.min(run.diamonds, attempt.entryDiamonds);
    if (this.coopRole === 'host' && this.coopGuestRun) {
      this.coopGuestRun.hp = Math.max(
        Math.ceil(this.coopGuestRun.maxHp * 0.6),
        this.coopGuestRun.hp
      );
      this.coopGuestRun.mp = Math.max(
        Math.round(this.coopGuestRun.maxMp * 0.45),
        this.coopGuestRun.mp
      );
      syncHostEconomyAndTalentsToGuest(run, this.coopGuestRun, { fullShield: true });
    }

    this.keys.clear();
    this.mouseLeftDown = false;
    this.clearTransientInputs();
    this.pendingStageCarryStyleEnergy = 0;
    this.startStage(
      attempt.sectorIndex,
      attempt.stageIndex,
      attempt.seed,
      attempt.forcedBossId,
      false
    );
  }

  // ==========================================================================
  // In-Map Shop & Sacrifice Altar Logic
  // ==========================================================================

  private openPoiShop(poi: StagePoi, run: RunState): void {
    if (this.level && this.level.nodeKind !== 'boss') {
      for (const proj of this.level.projectiles) {
        if (!proj.fromPlayer) proj.dead = true;
      }
    }
    if (!poi.shopItems) {
      poi.shopItems = this.generateShopItems(run);
    }
    if (typeof poi.shopRerollCost !== 'number') {
      poi.shopRerollCost = 4 + run.sectorIndex * 2;
    }
    this.activePoi = poi;
    this.ui.shopContext = 'poi';
    this.ui.shopItems = poi.shopItems;
    run.shopRerollCost = poi.shopRerollCost;
    sfx.uiConfirm();
    this.setScreen('SHOP');
    const firstUnsold = poi.shopItems.findIndex((it) => !it.sold);
    this.ui.selectedIndex = firstUnsold >= 0 ? firstUnsold : 0;
  }

  private openIntermissionShop(run: RunState): void {
    this.activePoi = null;
    this.ui.shopContext = 'intermission';
    run.shopRerollCost = 4 + run.sectorIndex * 2;
    this.ui.shopItems = this.generateShopItems(run);
    this.ui.selectedIndex = 0;
    this.autoSaveCurrentRun();
    this.setScreen('SHOP');
  }

  private advanceAfterIntermissionShop(): void {
    this.ui.shopContext = 'poi';
    this.activePoi = null;
    this.ui.shopItems = [];
    this.autoSaveCurrentRun();
    sfx.uiConfirm();
    if (this.run) {
      this.startStage(this.run.sectorIndex, this.run.stageIndex);
    } else {
      this.setScreen('TITLE');
    }
  }

  private leaveShop(): void {
    if (this.ui.shopContext === 'intermission') {
      this.advanceAfterIntermissionShop();
      return;
    }
    if (this.activePoi && this.activePoi.kind === 'shop' && this.run) {
      this.activePoi.shopItems = this.ui.shopItems;
      this.activePoi.shopRerollCost = this.run.shopRerollCost;
    }
    this.activePoi = null;
    this.ui.shopContext = 'poi';
    this.autoSaveCurrentRun();
    sfx.uiConfirm();
    if (this.level && this.player) {
      this.setScreen('PLAYING');
    } else if (this.run) {
      this.startStage(this.run.sectorIndex, this.run.stageIndex);
    } else {
      this.setScreen('TITLE');
    }
  }

  private openPoiSacrifice(poi: StagePoi, run: RunState): void {
    if (this.level && this.level.nodeKind !== 'boss') {
      for (const proj of this.level.projectiles) {
        if (!proj.fromPlayer) proj.dead = true;
      }
    }
    if (
      !poi.sacrificeOffer ||
      poi.sacrificeOffer.costKind === 'gold_cost' ||
      poi.sacrificeOffer.costKind === 'sacrifice_weapon'
    ) {
      poi.sacrificeOffer = this.generateRandomSacrificeOffer(run);
    }
    const refreshed = this.refreshSacrificeOffer(poi.sacrificeOffer, run);
    poi.sacrificeOffer = refreshed;
    this.activePoi = poi;
    this.ui.sacrificeChoices = [refreshed];
    sfx.uiConfirm();
    this.setScreen('SACRIFICE');
  }

  private leaveSacrifice(): void {
    this.activePoi = null;
    this.ui.sacrificeChoices = [];
    sfx.uiMove();
    if (this.level && this.player) {
      this.setScreen('PLAYING');
    } else if (this.run) {
      this.startStage(this.run.sectorIndex, this.run.stageIndex);
    } else {
      this.setScreen('TITLE');
    }
  }

  private openPoiForge(poi: StagePoi): void {
    if (this.level && this.level.nodeKind !== 'boss') {
      for (const proj of this.level.projectiles) {
        if (!proj.fromPlayer) proj.dead = true;
      }
    }
    this.activePoi = poi;
    this.ui.activeForgeMode = poi.forgeMode ?? 'reforge';
    this.ui.forgeFeedback = null;
    sfx.uiConfirm();
    this.setScreen('FORGE');
  }

  private leaveForge(): void {
    this.activePoi = null;
    this.ui.forgeFeedback = null;
    this.autoSaveCurrentRun();
    sfx.uiMove();
    if (this.level && this.player) {
      this.setScreen('PLAYING');
    } else if (this.run) {
      this.startStage(this.run.sectorIndex, this.run.stageIndex);
    } else {
      this.setScreen('TITLE');
    }
  }

  private handleForgeFuse(): void {
    if (!this.run) return;
    const recipe = findMatchingFusionRecipe(this.run.weapons);
    if (!recipe) {
      sfx.hurt();
      this.ui.forgeFeedback = '当前两把武器无法融合';
      return;
    }

    const combinedMods: StarCoreModId[] = [];
    for (const w of this.run.weapons) {
      for (const mod of w.mods) {
        if (!combinedMods.includes(mod) && combinedMods.length < 2) {
          combinedMods.push(mod);
        }
      }
    }

    const fusedWeapon = createWeaponInstance(
      this.run.nextWeaponUid++,
      recipe.result,
      combinedMods
    );
    this.run.weapons = [fusedWeapon];
    this.run.activeWeaponIdx = 0;
    this.run.fusedWeaponThisRun = true;

    if (this.player) {
      this.player.railChargeTimer = 0;
      this.player.cycloneActive = false;
    }

    recordCodexWeapon(recipe.result);
    const achRes = recordCodexAchievement('forge_fusion');
    this.ui.codexData = achRes.data;
    if (achRes.newlyUnlocked) {
      this.ui.saveToastText = '🏆 解锁成就：神武铸造师!';
      this.ui.saveToastTimer = 3.5;
    }

    this.ui.forgeFeedback = '✦ 融合成功！获得传说神武【' + recipe.name + '】';
    sfx.flavor();
    sfx.weaponPickup();

    if (this.level) {
      this.level.eventBannerText = `✦ 神武融合 · ${recipe.name}`;
      this.level.eventBannerSub = recipe.desc;
      this.level.eventBannerColor = '#ffd166';
      this.level.eventBannerTimer = 3.6;
      if (this.player) {
        spawnParticles(
          this.level,
          this.player.x,
          this.player.y,
          26,
          '#ffd166',
          65,
          230,
          4,
          8,
          'diamond'
        );
        addScreenShake(this.level, 8, 0.24);
      }
    }
    this.autoSaveCurrentRun();
  }

  private handleForgeDismantle(): void {
    if (!this.run || this.run.weapons.length < 2) {
      sfx.hurt();
      this.ui.forgeFeedback = '需要持有 2 把武器才能拆解';
      return;
    }

    const activeIdx = clamp(this.run.activeWeaponIdx, 0, this.run.weapons.length - 1);
    const offIdx = activeIdx === 0 ? 1 : 0;
    this.run.weapons.splice(offIdx, 1);
    this.run.activeWeaponIdx = 0;

    const activeWeapon = this.run.weapons[0];
    const available = ALL_STAR_CORE_MOD_IDS.filter((m) => !activeWeapon.mods.includes(m));
    const pool = available.length > 0 ? available : ALL_STAR_CORE_MOD_IDS;
    const pickedMod = pool[Math.floor(Math.random() * pool.length)];
    if (activeWeapon.mods.length < 2) {
      activeWeapon.mods.push(pickedMod);
    } else {
      activeWeapon.mods[1] = pickedMod;
    }

    const activeDef = getWeaponDef(activeWeapon.weaponId);
    const modDef = STAR_CORE_MODS[pickedMod];
    this.ui.forgeFeedback =
      '✦ 拆解成功！已为【' + activeDef.name + '】装配【' + modDef.name + '】';
    sfx.uiConfirm();
    this.autoSaveCurrentRun();
  }

  private handleForgeGacha(): void {
    if (!this.run) return;
    const count = this.run.forgeGachaCount ?? 0;
    const cost = getForgeReforgeCost(count);
    if (this.run.diamonds < cost) {
      sfx.hurt();
      this.ui.forgeFeedback = `金币不足，需要 ${cost} 金币`;
      return;
    }

    this.run.diamonds -= cost;
    this.run.forgeGachaCount = count + 1;
    if (this.coopRole === 'host' && this.coopGuestRun) {
      syncHostEconomyAndTalentsToGuest(this.run, this.coopGuestRun);
    }

    const heldIds = this.run.weapons.map((w) => w.weaponId);
    const rarityBoost = Math.min(0.85, 0.3 + count * 0.12);
    const rolled = rollWeaponInstance(
      this.run.nextWeaponUid++,
      this.run.sectorIndex,
      rarityBoost,
      heldIds
    );

    if (this.run.weapons.length === 0) {
      this.run.weapons.push(rolled);
      this.run.activeWeaponIdx = 0;
    } else {
      const slot = clamp(this.run.activeWeaponIdx, 0, this.run.weapons.length - 1);
      this.run.weapons[slot] = rolled;
      this.run.activeWeaponIdx = slot;
    }

    if (this.player) {
      this.player.railChargeTimer = 0;
      this.player.cycloneActive = false;
    }

    this.ui.codexData = recordCodexWeapon(rolled.weaponId);
    this.ui.forgeFeedback =
      '重铸完成！获得【' +
      RARITY_META[rolled.rarity].label +
      '·' +
      getWeaponDef(rolled.weaponId).name +
      '】';
    sfx.weaponPickup();
    this.autoSaveCurrentRun();
  }

  private recordVictoryCodexAndToast(
    run: RunState,
    isAbyss: boolean,
    extraNotice?: string
  ): void {
    const res = recordCodexClear(run.characterId, run.difficulty ?? 'normal', {
      abyss: isAbyss,
      pureMelee: !run.usedNonMeleeThisRun,
      fused: Boolean(run.fusedWeaponThisRun),
      mutators: (run.activeMutators?.length ?? 0) > 0,
    });
    this.ui.codexData = res.data;

    const parts: string[] = [];
    if (res.unlockedChromatic) {
      const charName = getCharacter(run.characterId).name;
      parts.push(`✨ 解锁【${charName}】炫彩星耀配色!`);
    }
    if (extraNotice) {
      parts.push(extraNotice);
    }
    if (res.newAchievements.length > 0) {
      const names = res.newAchievements.map(
        (id) => ACHIEVEMENTS.find((a) => a.id === id)?.name ?? id
      );
      parts.push(`🏆 解锁成就：${names.join('、')}`);
    }
    if (parts.length > 0) {
      this.ui.saveToastText = parts.join('  ');
      this.ui.saveToastTimer = 4.2;
    }
  }

  private getSacrificeComboMeta(
    costKind: SacrificeCostKind,
    rewardKind: SacrificeRewardKind
  ): { title: string; icon: string; color: string } {
    const table: Partial<
      Record<`${SacrificeCostKind}__${SacrificeRewardKind}`, { title: string; icon: string; color: string }>
    > = {
      hp_2__star_core_mod: { title: '鲜血换核', icon: '🩸', color: '#ff4757' },
      hp_2__talent_pick: { title: '血启星穹', icon: '✦', color: '#ff5e8e' },
      hp_2__forge_epic_weapon: { title: '饮血神铸', icon: '⚔', color: '#c77dff' },
      hp_2__forge_weapon: { title: '血熔铸兵', icon: '⚒', color: '#ff6b81' },
      hp_2__boost_shield_2: { title: '血铸星壳', icon: '🛡', color: '#74f2ff' },
      hp_2__boost_mp_45: { title: '燃血涌泉', icon: '💧', color: '#54a0ff' },
      hp_2__gold_jackpot: { title: '血肉换金', icon: '🪙', color: '#ffd166' },

      max_hp_1__star_core_mod: { title: '燃命铸核', icon: '❖', color: '#ff4757' },
      max_hp_1__talent_pick: { title: '折寿启示', icon: '✦', color: '#c77dff' },
      max_hp_1__forge_epic_weapon: { title: '命魂神铸', icon: '⚔', color: '#c77dff' },
      max_hp_1__forge_weapon: { title: '骨血秘锻', icon: '⚒', color: '#ffd166' },
      max_hp_1__boost_shield_2: { title: '舍身化盾', icon: '🛡', color: '#74f2ff' },
      max_hp_1__boost_mp_45: { title: '命火燃泉', icon: '💧', color: '#54a0ff' },
      max_hp_1__gold_jackpot: { title: '血契星矿', icon: '🪙', color: '#ffd166' },

      max_shield_1__star_core_mod: { title: '碎盾凝核', icon: '❖', color: '#5cf2ff' },
      max_shield_1__talent_pick: { title: '碎盾启示', icon: '✦', color: '#c77dff' },
      max_shield_1__forge_epic_weapon: { title: '破壳神铸', icon: '⚔', color: '#c77dff' },
      max_shield_1__forge_weapon: { title: '折盾铸兵', icon: '⚒', color: '#ffd166' },
      max_shield_1__boost_hp_2: { title: '蜕壳丰饶', icon: '♥', color: '#2ed573' },
      max_shield_1__boost_mp_45: { title: '解盾蓄渊', icon: '💧', color: '#54a0ff' },
      max_shield_1__gold_jackpot: { title: '碎壳淘金', icon: '🪙', color: '#ffd166' },

      max_mp_25__star_core_mod: { title: '凝蓝炼核', icon: '❖', color: '#5cf2ff' },
      max_mp_25__talent_pick: { title: '断泉悟道', icon: '✦', color: '#c77dff' },
      max_mp_25__forge_epic_weapon: { title: '聚能铸神', icon: '⚔', color: '#c77dff' },
      max_mp_25__forge_weapon: { title: '星能铸器', icon: '⚒', color: '#ffd166' },
      max_mp_25__boost_shield_2: { title: '凝能成壳', icon: '🛡', color: '#74f2ff' },
      max_mp_25__boost_hp_2: { title: '灵泉润血', icon: '♥', color: '#2ed573' },
      max_mp_25__gold_jackpot: { title: '星能涌金', icon: '🪙', color: '#ffd166' },
    };

    return (
      table[`${costKind}__${rewardKind}`] ?? {
        title: '暗星契约',
        icon: '✦',
        color: '#c77dff',
      }
    );
  }

  private generateRandomSacrificeOffer(run: RunState): SacrificeChoice {
    // Strictly allow ONLY vitality/shield/MP sacrifices (NEVER gold or weapons!)
    const costCandidates: SacrificeCostKind[] = [];
    if (run.hp >= 3) costCandidates.push('hp_2');
    if (run.maxHp >= 3) costCandidates.push('max_hp_1');
    if (run.maxShield >= 2) costCandidates.push('max_shield_1');
    if (run.maxMp >= 60) costCandidates.push('max_mp_25');
    if (costCandidates.length === 0) {
      costCandidates.push('hp_2');
    }

    const costKind = costCandidates[Math.floor(Math.random() * costCandidates.length)];
    const costAmount =
      costKind === 'hp_2'
        ? 2
        : costKind === 'max_hp_1' || costKind === 'max_shield_1'
          ? 1
          : 25;

    const unownedTalentCount = RELICS.filter((r) => (run.relicCounts[r.id] ?? 0) === 0).length;

    // Weighted reward candidates with smart anti-redundancy filtering
    const rewardPool: { kind: SacrificeRewardKind; weight: number }[] = [
      { kind: 'star_core_mod', weight: 2.0 },
      { kind: 'forge_epic_weapon', weight: 1.5 },
      { kind: 'forge_weapon', weight: 1.5 },
      { kind: 'boost_shield_2', weight: 1.1 },
      { kind: 'boost_hp_2', weight: 1.1 },
      { kind: 'boost_mp_45', weight: 1.1 },
      { kind: 'gold_jackpot', weight: 1.0 },
    ];
    if (unownedTalentCount > 0) {
      rewardPool.push({ kind: 'talent_pick', weight: 1.8 });
    }

    const filteredRewards = rewardPool.filter(({ kind }) => {
      if ((costKind === 'hp_2' || costKind === 'max_hp_1') && kind === 'boost_hp_2') return false;
      if (costKind === 'max_shield_1' && kind === 'boost_shield_2') return false;
      if (costKind === 'max_mp_25' && kind === 'boost_mp_45') return false;
      return true;
    });

    const totalWeight = filteredRewards.reduce((sum, item) => sum + item.weight, 0);
    let roll = Math.random() * totalWeight;
    let rewardKind: SacrificeRewardKind = filteredRewards[0]?.kind ?? 'star_core_mod';
    for (const entry of filteredRewards) {
      roll -= entry.weight;
      if (roll <= 0) {
        rewardKind = entry.kind;
        break;
      }
    }

    const goldJackpotAmount = 10 + Math.floor(Math.random() * 5); // 10~14 🪙
    const meta = this.getSacrificeComboMeta(costKind, rewardKind);

    const costText =
      costKind === 'hp_2'
        ? '-2 生命'
        : costKind === 'max_hp_1'
          ? '生命上限 -1'
          : costKind === 'max_shield_1'
            ? '护盾上限 -1'
            : '蓝量上限 -25';

    const rewardText =
      rewardKind === 'star_core_mod'
        ? '随机星核芯片'
        : rewardKind === 'talent_pick'
          ? '随机觉醒天赋'
          : rewardKind === 'forge_epic_weapon'
            ? '史诗/传说神兵'
            : rewardKind === 'forge_weapon'
              ? '高阶随机武器'
              : rewardKind === 'boost_shield_2'
                ? '护盾上限 +2'
                : rewardKind === 'boost_hp_2'
                  ? '生命上限 +2'
                  : rewardKind === 'boost_mp_45'
                    ? '蓝量上限 +45'
                    : `+${goldJackpotAmount} 金币`;

    const baseOffer: SacrificeChoice = {
      id: `sac_${costKind}__${rewardKind}__${goldJackpotAmount}`,
      title: meta.title,
      costKind,
      costAmount,
      costText,
      rewardKind,
      rewardText,
      desc: '',
      icon: meta.icon,
      color: meta.color,
      canAfford: true,
    };

    return this.refreshSacrificeOffer(baseOffer, run);
  }

  private refreshSacrificeOffer(offer: SacrificeChoice, run: RunState): SacrificeChoice {
    const activeWeapon = run.weapons[run.activeWeaponIdx] ?? run.weapons[0];
    const activeDef = activeWeapon ? getWeaponDef(activeWeapon.weaponId) : null;
    const unownedTalentCount = RELICS.filter((r) => (run.relicCounts[r.id] ?? 0) === 0).length;

    let canAfford = true;
    let disabledReason: string | undefined;

    switch (offer.costKind) {
      case 'hp_2':
        if (run.hp <= 2) {
          canAfford = false;
          disabledReason = '生命不足（需 >2）';
        }
        break;
      case 'max_hp_1':
        if (run.maxHp < 3) {
          canAfford = false;
          disabledReason = '生命上限不足';
        }
        break;
      case 'max_shield_1':
        if (run.maxShield < 2) {
          canAfford = false;
          disabledReason = '护盾上限不足';
        }
        break;
      case 'max_mp_25':
        if (run.maxMp < 60) {
          canAfford = false;
          disabledReason = '蓝量上限不足';
        }
        break;
      default:
        canAfford = false;
        disabledReason = '契约已失效';
        break;
    }

    if (canAfford && offer.rewardKind === 'talent_pick' && unownedTalentCount === 0) {
      canAfford = false;
      disabledReason = '天赋已集齐';
    }

    let shortDesc = '以代价换取强力增幅';
    switch (offer.rewardKind) {
      case 'star_core_mod':
        shortDesc = activeDef ? `为「${activeDef.name}」镶嵌星核` : '随机镶嵌星核芯片';
        break;
      case 'talent_pick':
        shortDesc = '三选一项星穹天赋';
        break;
      case 'forge_epic_weapon':
        shortDesc = '锻造史诗或传说级神兵';
        break;
      case 'forge_weapon':
        shortDesc = '铸造自带星核的高阶武器';
        break;
      case 'boost_shield_2':
        shortDesc = '护盾上限 +2 并补满';
        break;
      case 'boost_hp_2':
        shortDesc = '生命上限 +2 并回 3 血';
        break;
      case 'boost_mp_45':
        shortDesc = '蓝量上限 +45 并满蓝';
        break;
      case 'gold_jackpot':
        shortDesc = '立即获得大量星币';
        break;
    }

    return {
      ...offer,
      desc: shortDesc,
      canAfford,
      disabledReason,
    };
  }

  private attachRandomStarCoreMod(run: RunState): { modId: StarCoreModId; weaponName: string } | null {
    const active = run.weapons[run.activeWeaponIdx] ?? run.weapons[0];
    const ordered: WeaponInstance[] = [];
    if (active) ordered.push(active);
    for (const w of run.weapons) {
      if (w !== active) ordered.push(w);
    }

    for (const w of ordered) {
      if (w.mods.length < 2) {
        const available = ALL_STAR_CORE_MOD_IDS.filter((m) => !w.mods.includes(m));
        const pool = available.length > 0 ? available : ALL_STAR_CORE_MOD_IDS;
        const pickedMod = pool[Math.floor(Math.random() * pool.length)];
        w.mods.push(pickedMod);
        return { modId: pickedMod, weaponName: getWeaponDef(w.weaponId).name };
      }
    }
    return null;
  }

  private executeSacrificeChoice(index: number): void {
    if (!this.run) return;
    const run = this.run;
    const rawChoice = this.ui.sacrificeChoices[index];
    if (!rawChoice) {
      sfx.hurt();
      return;
    }
    const choice = this.refreshSacrificeOffer(rawChoice, run);
    this.ui.sacrificeChoices[index] = choice;
    if (!choice.canAfford) {
      sfx.hurt();
      return;
    }

    if (this.activePoi) {
      this.activePoi.used = true;
    }
    const poi = this.activePoi;
    const fxX = this.player?.x ?? poi?.x ?? 0;
    const fxY = this.player?.y ?? poi?.y ?? 0;

    // 1. Pay Sacrifice Cost (vitality/shield/MP only — never gold or weapons)
    switch (choice.costKind) {
      case 'hp_2':
        run.hp = Math.max(1, run.hp - 2);
        break;
      case 'max_hp_1':
        run.maxHp = Math.max(2, run.maxHp - 1);
        run.hp = Math.min(run.hp, run.maxHp);
        break;
      case 'max_shield_1':
        run.maxShield = Math.max(1, run.maxShield - 1);
        run.shield = Math.min(run.shield, run.maxShield);
        break;
      case 'max_mp_25':
        run.maxMp = Math.max(30, run.maxMp - 25);
        run.mp = Math.min(run.mp, run.maxMp);
        break;
    }

    // 2. Grant Sacrifice Reward
    if (choice.rewardKind === 'talent_pick') {
      const choices = rollRelicChoices(run, 3);
      const rewardDetail =
        choices.length > 0 ? '择一天赋作为血契回馈' : '血契觉醒 · 天赋已集齐';
      if (this.level) {
        this.level.eventBannerText = `✦ 献祭成功 · ${choice.title}`;
        this.level.eventBannerSub = rewardDetail;
        this.level.eventBannerColor = choice.color || '#e056fd';
        this.level.eventBannerTimer = 3.4;
        spawnParticles(this.level, fxX, fxY, 22, '#e056fd', 65, 220, 4, 8, 'diamond');
        spawnParticles(this.level, fxX, fxY, 16, '#ffd166', 50, 185, 3, 6, 'circle');
        addScreenShake(this.level, 8, 0.22);
        addFloatingText(
          this.level,
          fxX,
          fxY - 34,
          `献祭觉醒 · ${choice.title}`,
          choice.color || '#e056fd',
          1.2
        );
      }
      sfx.flavor();
      sfx.uiConfirm();
      this.activePoi = null;
      this.ui.sacrificeChoices = [];
      this.autoSaveCurrentRun();

      if (choices.length > 0) {
        this.ui.rewardChoices = choices;
        this.ui.rewardTitle = '献祭觉醒';
        this.ui.rewardSubtitle = '择一天赋作为血契回馈';
        this.pendingAfterReward = 'RESUME_PLAYING';
        this.setScreen('REWARD');
      } else {
        this.setScreen('PLAYING');
      }
      return;
    }

    let rewardDetail = choice.rewardText || '血契回馈已生效';
    let floatColor = choice.color || '#e056fd';

    switch (choice.rewardKind) {
      case 'star_core_mod': {
        const attached = this.attachRandomStarCoreMod(run);
        if (attached) {
          const mod = STAR_CORE_MODS[attached.modId];
          rewardDetail = `获得星核「${mod.name}」→ 镶嵌于 ${attached.weaponName}`;
          floatColor = mod.color;
        } else {
          // All held weapons already have 2/2 mods -> boost vitals without mutating weapon rarity
          run.maxShield += 1;
          run.shield = run.maxShield;
          run.mp = Math.min(run.maxMp, run.mp + Math.round(run.maxMp * 0.5));
          rewardDetail = '护盾上限 +1 并补满 · 回复 50% 蓝量';
          floatColor = '#74f2ff';
        }
        break;
      }

      case 'forge_epic_weapon': {
        const ownedIds = run.weapons.map((w) => w.weaponId);
        const forged = rollHighRarityWeaponInstance(
          run.nextWeaponUid++,
          run.sectorIndex,
          ownedIds
        );
        const forgedDef = getWeaponDef(forged.weaponId);
        const rar = RARITY_META[forged.rarity];
        if (run.weapons.length < 2) {
          run.weapons.push(forged);
          run.activeWeaponIdx = run.weapons.length - 1;
          rewardDetail = `锻造 ${rar.label}·${forgedDef.name}`;
          floatColor = rar.color;
        } else if (this.level) {
          this.dropWeaponOutsidePoi(forged, poi);
          rewardDetail = `锻造 ${rar.label}·${forgedDef.name}（留在祭坛外）`;
          floatColor = rar.color;
        } else {
          run.weapons[run.activeWeaponIdx] = forged;
          rewardDetail = `锻造 ${rar.label}·${forgedDef.name}`;
          floatColor = rar.color;
        }
        if (!run.isTutorial) {
          this.ui.codexData = recordCodexWeapon(forged.weaponId);
        }
        sfx.weaponPickup();
        break;
      }

      case 'forge_weapon': {
        const ownedIds = run.weapons.map((w) => w.weaponId);
        const forged = rollWeaponInstance(
          run.nextWeaponUid++,
          Math.min(3, run.sectorIndex + 1),
          0.7,
          ownedIds
        );
        const forgedDef = getWeaponDef(forged.weaponId);
        if (forged.mods.length === 0) {
          const pickedMod =
            ALL_STAR_CORE_MOD_IDS[Math.floor(Math.random() * ALL_STAR_CORE_MOD_IDS.length)];
          forged.mods.push(pickedMod);
        }
        const rar = RARITY_META[forged.rarity];
        if (run.weapons.length < 2) {
          run.weapons.push(forged);
          run.activeWeaponIdx = run.weapons.length - 1;
          rewardDetail = `锻造获得 ${rar.label}·${forgedDef.name}`;
          floatColor = rar.color;
        } else if (this.level) {
          this.dropWeaponOutsidePoi(forged, poi);
          rewardDetail = `锻造获得 ${rar.label}·${forgedDef.name}（留在祭坛外）`;
          floatColor = rar.color;
        } else {
          run.weapons[run.activeWeaponIdx] = forged;
          rewardDetail = `锻造获得 ${rar.label}·${forgedDef.name}`;
          floatColor = rar.color;
        }
        if (!run.isTutorial) {
          this.ui.codexData = recordCodexWeapon(forged.weaponId);
        }
        sfx.weaponPickup();
        break;
      }

      case 'boost_shield_2':
        run.maxShield += 2;
        run.shield = run.maxShield;
        run.shieldRegenDelay = 0;
        run.shieldRegenAccum = 0;
        rewardDetail = '护盾上限 +2 并补满';
        floatColor = '#74f2ff';
        break;

      case 'boost_hp_2':
        run.maxHp += 2;
        run.hp = Math.min(run.maxHp, run.hp + 3);
        rewardDetail = '生命上限 +2 并回血';
        floatColor = '#2ed573';
        break;

      case 'boost_mp_45':
        run.maxMp += 45;
        run.mp = run.maxMp;
        rewardDetail = '蓝量上限 +45 并回满';
        floatColor = '#54a0ff';
        break;

      case 'gold_jackpot': {
        const match = choice.rewardText.match(/(\d+)/);
        const goldGain = match ? Number(match[1]) : 12;
        run.diamonds += goldGain;
        rewardDetail = `获得 +${goldGain} 金币`;
        floatColor = '#ffd166';
        sfx.diamond();
        break;
      }
    }

    if (this.level) {
      this.level.eventBannerText = `✦ 献祭成功 · ${choice.title}`;
      this.level.eventBannerSub = rewardDetail;
      this.level.eventBannerColor = choice.color || '#e056fd';
      this.level.eventBannerTimer = 3.4;
      spawnParticles(this.level, fxX, fxY, 22, '#e056fd', 65, 225, 4, 8, 'diamond');
      spawnParticles(this.level, fxX, fxY, 16, '#ffd166', 50, 190, 3, 6, 'circle');
      addScreenShake(this.level, 8, 0.22);
      addFloatingText(this.level, fxX, fxY - 34, rewardDetail, floatColor, 1.2);
    }
    sfx.flavor();
    sfx.uiConfirm();
    if (this.coopRole === 'host' && this.coopGuestRun) {
      syncHostEconomyAndTalentsToGuest(run, this.coopGuestRun);
    }
    this.activePoi = null;
    this.ui.sacrificeChoices = [];
    this.autoSaveCurrentRun();
    this.setScreen('PLAYING');
  }

  private allocateDroppedWeaponId(): number {
    let nextId = this.devDropId;
    if (this.level) {
      for (const dw of this.level.droppedWeapons) {
        if (dw.id >= nextId) {
          nextId = dw.id + 1;
        }
      }
    }
    this.devDropId = nextId + 1;
    return nextId;
  }

  private dropWeaponOutsidePoi(weapon: WeaponInstance, poi: StagePoi | null): void {
    if (!this.level) return;
    const host =
      (poi ? findPlanetById(this.level, poi.planetId) : undefined) ??
      (this.player?.planetId !== null && this.player?.planetId !== undefined
        ? findPlanetById(this.level, this.player.planetId)
        : undefined) ??
      (this.player
        ? selectGravityPlanet(
            this.level,
            this.player.x,
            this.player.y,
            this.player.gravityPlanetId
          )
        : undefined) ??
      this.level.planets[0];
    if (!host) return;

    const preferredAngle =
      poi && poi.planetId === host.id
        ? poi.angle + 0.55
        : this.player
          ? Math.atan2(this.player.y - host.y, this.player.x - host.x) -
            host.rotation +
            0.55 * (this.player.facing || 1)
          : -Math.PI / 2;

    const altitude = 20;
    const clearAngle = findClearSurfaceAngle(this.level, host, preferredAngle, altitude, 58);
    const pt = pointOnPlanetAtAngle(host, clearAngle, altitude);

    this.level.droppedWeapons.push({
      id: this.allocateDroppedWeaponId(),
      weapon,
      planetId: host.id,
      angle: clearAngle,
      altitude,
      x: pt.x,
      y: pt.y,
      nx: pt.nx,
      ny: pt.ny,
      bobPhase: Math.random() * Math.PI * 2,
    });

    const color = RARITY_META[weapon.rarity].color;
    spawnParticles(this.level, pt.x, pt.y, 16, color, 45, 160, 3, 6.5, 'diamond');
  }

  private spawnDroppedWeaponInstanceAtPlayer(inst: WeaponInstance): void {
    if (!this.level || !this.player) return;
    const host =
      findPlanetById(this.level, this.player.planetId) ??
      selectGravityPlanet(
        this.level,
        this.player.x,
        this.player.y,
        this.player.gravityPlanetId
      ) ??
      this.level.planets[0];
    if (!host) return;

    const offsetAngle =
      clamp(26 / Math.max(40, host.radius), 0.12, 0.35) * (this.player.facing || 1);
    const preferredAngle =
      Math.atan2(this.player.y - host.y, this.player.x - host.x) -
      host.rotation +
      offsetAngle;
    const altitude = 18;
    const clearAngle = findClearSurfaceAngle(this.level, host, preferredAngle, altitude, 56);
    const pt = pointOnPlanetAtAngle(host, clearAngle, altitude);

    this.level.droppedWeapons.push({
      id: this.allocateDroppedWeaponId(),
      weapon: inst,
      planetId: host.id,
      angle: clearAngle,
      altitude,
      x: pt.x,
      y: pt.y,
      nx: pt.nx,
      ny: pt.ny,
      bobPhase: 0,
    });

    const def = getWeaponDef(inst.weaponId);
    const rar = RARITY_META[inst.rarity];
    spawnParticles(this.level, pt.x, pt.y, 12, rar.color, 35, 130, 3, 6, 'diamond');
    addFloatingText(this.level, pt.x, pt.y - 26, `掉落: [${rar.label}] ${def.name}`, rar.color, 1.05);
  }

  private swapShopActiveWeapon(): void {
    if (!this.run || this.run.weapons.length <= 1) {
      sfx.uiMove();
      return;
    }
    this.run.activeWeaponIdx = (this.run.activeWeaponIdx + 1) % this.run.weapons.length;
    sfx.weaponSwap();
  }

  private getLatestOwnedTalentId(run: RunState): string | null {
    const ownedKeys = Object.keys(run.relicCounts).filter((k) => (run.relicCounts[k] ?? 0) > 0);
    if (ownedKeys.length === 0) return null;
    if (Array.isArray(run.relicOrder)) {
      for (let i = run.relicOrder.length - 1; i >= 0; i--) {
        const cand = run.relicOrder[i];
        if (cand && (run.relicCounts[cand] ?? 0) > 0) {
          return cand;
        }
      }
    }
    return ownedKeys[ownedKeys.length - 1] ?? null;
  }

  private generateShopItems(run: RunState): ShopItem[] {
    const ownedWeaponIds = run.weapons.map((w) => w.weaponId);
    const pickedWeaponIds: WeaponId[] = [...ownedWeaponIds];

    const makeWeaponShopItem = (highTier: boolean): ShopItem => {
      let inst: WeaponInstance;
      if (!highTier && run.sectorIndex === 0 && Math.random() < 0.65) {
        const earlyZeroMp: WeaponId[] = ['phase_blade', 'quake_hammer', 'recoil_crossbow'].filter(
          (id) => !pickedWeaponIds.includes(id)
        );
        if (earlyZeroMp.length > 0) {
          const chosenId = earlyZeroMp[Math.floor(Math.random() * earlyZeroMp.length)];
          inst = createWeaponInstance(run.nextWeaponUid++, chosenId);
        } else {
          inst = rollWeaponInstance(
            run.nextWeaponUid++,
            run.sectorIndex,
            0.22,
            pickedWeaponIds
          );
        }
      } else {
        const luck = highTier
          ? Math.min(1, 0.65 + run.sectorIndex * 0.15)
          : 0.22 + run.sectorIndex * 0.08;
        inst = rollWeaponInstance(run.nextWeaponUid++, run.sectorIndex, luck, pickedWeaponIds);
      }

      pickedWeaponIds.push(inst.weaponId);
      const def = getWeaponDef(inst.weaponId);
      const rar = RARITY_META[inst.rarity];
      const price = rar.basePrice + inst.mods.length * 5 + run.sectorIndex * 2;
      return {
        id: `shop_w_${inst.uid}`,
        shelf: 'weapon',
        name: def.name,
        desc: def.desc,
        subText: `跳联 · ${def.jumpSynergy}`,
        price,
        color: rar.color,
        icon: def.melee ? '⚔' : '🔫',
        tag: rar.label,
        sold: false,
        weapon: inst,
      };
    };

    // Mixed cosmic merchant pool:
    // - NEVER sells Star Core Mods, Max HP, or Max Shield (those come ONLY from Talents or Sacrifice!)
    // - Keeps Weapons, Heal (current HP), MP Refill, Max MP, and refreshable Talent Reroll!
    const pool: (() => ShopItem)[] = [
      () => makeWeaponShopItem(false),
      () => makeWeaponShopItem(true),
      () => ({
        id: 'shop_supply_heal',
        shelf: 'supply',
        name: '星能急救包',
        desc: '回复 3 点生命',
        subText: `生命 ${run.hp}/${run.maxHp}`,
        price: 5 + run.sectorIndex,
        color: '#ff6b81',
        icon: '♥',
        tag: '回复',
        sold: false,
        supplyKind: 'heal',
      }),
      () => ({
        id: 'shop_supply_mp_refill',
        shelf: 'supply',
        name: '聚能蓝瓶',
        desc: '瞬间回满蓝量',
        subText: `蓝量 ${Math.floor(run.mp)}/${run.maxMp}`,
        price: 4 + run.sectorIndex,
        color: '#5cf2ff',
        icon: '⚡',
        tag: '回蓝',
        sold: false,
        supplyKind: 'mp_refill',
      }),
      () => ({
        id: 'shop_supply_mp',
        shelf: 'supply',
        name: '星能扩容',
        desc: '蓝量上限 +30 并回蓝',
        subText: `蓝量上限 ${run.maxMp}`,
        price: 7 + run.sectorIndex,
        color: '#54a0ff',
        icon: '💧',
        tag: '扩容',
        sold: false,
        supplyKind: 'max_mp',
      }),
    ];

    // Fisher-Yates shuffle
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = pool[i];
      pool[i] = pool[j];
      pool[j] = tmp;
    }

    // Roll refreshable 「重选天赋」 with ~60% chance whenever player owns >= 1 replaceable talent
    const latestTalentId = this.getLatestOwnedTalentId(run);
    const hasReplaceableTalent =
      latestTalentId !== null &&
      RELICS.some((r) => r.id !== latestTalentId && (run.relicCounts[r.id] ?? 0) === 0);
    const includeTalentReroll = hasReplaceableTalent && Math.random() < 0.6;

    // Stock ONLY 3 or 4 random items per shop visit
    const stockCount = 3 + (Math.random() < 0.55 ? 1 : 0);
    const baseCount = includeTalentReroll ? Math.max(2, stockCount - 1) : stockCount;
    const items = pool.slice(0, baseCount).map((build) => build());

    if (includeTalentReroll && latestTalentId) {
      const latestTalentDef = RELICS.find((r) => r.id === latestTalentId);
      const latestTalentName = latestTalentDef?.name ?? latestTalentId;
      items.push({
        id: 'shop_supply_talent_reroll',
        shelf: 'supply',
        supplyKind: 'talent_reroll',
        name: '重选天赋',
        tag: '天赋重塑',
        icon: '✦',
        color: '#c77dff',
        price: run.shopTalentRerollCost ?? 8,
        desc: '替换最新获得的天赋，重新三选一',
        subText: `当前将替换「${latestTalentName}」`,
        sold: false,
      });
    }

    // Keep weapons neatly grouped first, supplies after
    items.sort((a, b) => (a.shelf === b.shelf ? 0 : a.shelf === 'weapon' ? -1 : 1));
    return items;
  }

  private selectNextUnsoldShopItem(preferredStart = 0): void {
    const items = this.ui.shopItems;
    if (items.length === 0) {
      this.ui.selectedIndex = 0;
      return;
    }
    for (let offset = 0; offset < items.length; offset++) {
      const idx = (preferredStart + offset) % items.length;
      if (!items[idx].sold) {
        this.ui.selectedIndex = idx;
        return;
      }
    }
    this.ui.selectedIndex = clamp(this.ui.selectedIndex, 0, items.length - 1);
  }

  private purchaseShopItem(index: number): void {
    if (!this.run) return;
    const run = this.run;
    const item = this.ui.shopItems[index];
    if (!item || item.sold || run.diamonds < item.price) {
      sfx.hurt();
      return;
    }

    if (item.shelf === 'supply' && item.supplyKind === 'talent_reroll') {
      const removedId = this.getLatestOwnedTalentId(run);
      if (!removedId) {
        sfx.hurt();
        this.ui.saveToastText = '当前没有可替换的天赋';
        this.ui.saveToastTimer = 2.0;
        return;
      }
      const eligible = RELICS.filter(
        (r) => r.id !== removedId && (run.relicCounts[r.id] ?? 0) === 0
      );
      if (eligible.length === 0) {
        sfx.hurt();
        this.ui.saveToastText = '已集齐全部天赋，无可替换项';
        this.ui.saveToastTimer = 2.0;
        return;
      }

      const pool = [...eligible];
      const choices: typeof RELICS = [];
      while (choices.length < 3 && pool.length > 0) {
        const pickIdx = Math.floor(Math.random() * pool.length);
        choices.push(pool[pickIdx]);
        pool.splice(pickIdx, 1);
      }

      run.diamonds -= item.price;
      item.sold = true;
      run.shopTalentRerollCost = (run.shopTalentRerollCost ?? 8) + 4;

      if (Array.isArray(run.relicOrder)) {
        for (let i = run.relicOrder.length - 1; i >= 0; i--) {
          if (run.relicOrder[i] === removedId) {
            run.relicOrder.splice(i, 1);
            break;
          }
        }
      }

      const nextCount = (run.relicCounts[removedId] ?? 1) - 1;
      if (nextCount <= 0) {
        delete run.relicCounts[removedId];
      } else {
        run.relicCounts[removedId] = nextCount;
      }

      this.recomputeRunModifiersFromRelics(run, removedId);

      const removedDef = RELICS.find((r) => r.id === removedId);
      const removedName = removedDef?.name ?? removedId;
      this.ui.rewardChoices = choices;
      this.ui.rewardTitle = '重选天赋';
      this.ui.rewardSubtitle = `替换「${removedName}」· 请挑选新天赋`;
      this.pendingAfterReward = 'RETURN_TO_SHOP';
      sfx.uiConfirm();
      this.setScreen('REWARD');
      return;
    }

    run.diamonds -= item.price;
    item.sold = true;

    if (item.shelf === 'weapon' && item.weapon) {
      if (run.weapons.length < 2) {
        run.weapons.push(item.weapon);
        run.activeWeaponIdx = run.weapons.length - 1;
      } else {
        const slot = clamp(run.activeWeaponIdx, 0, run.weapons.length - 1);
        const replacedWeapon = run.weapons[slot];
        run.weapons[slot] = item.weapon;
        run.activeWeaponIdx = slot;
        this.dropWeaponOutsidePoi(replacedWeapon, this.activePoi);
        const replacedDef = getWeaponDef(replacedWeapon.weaponId);
        const newDef = getWeaponDef(item.weapon.weaponId);
        if (this.level && this.player) {
          this.player.railChargeTimer = 0;
          this.player.cycloneActive = false;
          addFloatingText(
            this.level,
            this.player.x,
            this.player.y - 30,
            '旧武器留在商船外',
            '#ffeaa7',
            1.05
          );
        }
        this.ui.saveToastText = this.level
          ? `已换装，${replacedDef.name}留在商船外`
          : `已换装为 ${newDef.name}`;
        this.ui.saveToastTimer = 2.4;
      }
      if (!run.isTutorial) {
        this.ui.codexData = recordCodexWeapon(item.weapon.weaponId);
      }
      if (this.coopRole === 'host' && this.coopGuestRun) {
        syncHostEconomyAndTalentsToGuest(run, this.coopGuestRun);
      }
      sfx.weaponPickup();
      this.selectNextUnsoldShopItem(index + 1);
      return;
    }

    if (item.shelf === 'supply') {
      let healingDelta: { hpHeal?: number; fullShield?: boolean; mpRefill?: boolean } | undefined;
      switch (item.supplyKind) {
        case 'heal':
          run.hp = Math.min(run.maxHp, run.hp + 3);
          healingDelta = { hpHeal: 3 };
          break;
        case 'mp_refill':
          run.mp = run.maxMp;
          healingDelta = { mpRefill: true };
          break;
        case 'max_mp':
          run.maxMp += 30;
          run.mp = Math.min(run.maxMp, run.mp + 30);
          break;
      }
      if (this.coopRole === 'host' && this.coopGuestRun) {
        syncHostEconomyAndTalentsToGuest(run, this.coopGuestRun, healingDelta);
      }
      sfx.uiConfirm();
      this.selectNextUnsoldShopItem(index + 1);
    }
  }

  private rerollShop(): void {
    if (!this.run || this.run.diamonds < this.run.shopRerollCost) {
      sfx.hurt();
      return;
    }
    this.run.diamonds -= this.run.shopRerollCost;
    this.run.shopRerollCost += 3;
    if (this.coopRole === 'host' && this.coopGuestRun) {
      syncHostEconomyAndTalentsToGuest(this.run, this.coopGuestRun);
    }
    const nextItems = this.generateShopItems(this.run);
    this.ui.shopItems = nextItems;
    this.ui.selectedIndex = 0;
    if (this.activePoi && this.activePoi.kind === 'shop') {
      this.activePoi.shopItems = nextItems;
      this.activePoi.shopRerollCost = this.run.shopRerollCost;
    }
    sfx.uiConfirm();
  }

  private recomputeRunModifiersFromRelics(run: RunState, removedRelicId?: string): void {
    const prevHp = run.hp;
    const prevMaxHp = run.maxHp;
    const prevShield = run.shield;
    const prevMaxShield = run.maxShield;
    const prevMp = run.mp;
    const prevMaxMp = run.maxMp;
    const hadBlueShield = run.mods.blueShield;

    run.mods = createDefaultModifiers();

    // Remove blue_shield's +1 maxShield contribution before re-applying owned relics
    // so kept relics never double-stack maxShield and removing blue_shield cleanly reverts it.
    run.maxHp = prevMaxHp;
    run.maxShield = hadBlueShield ? Math.max(1, prevMaxShield - 1) : prevMaxShield;
    run.maxMp = prevMaxMp;

    for (const [relicId, rawCount] of Object.entries(run.relicCounts)) {
      const count = Math.max(0, Math.floor(rawCount));
      if (count <= 0) continue;
      const def = RELICS.find((r) => r.id === relicId);
      if (!def) continue;
      for (let i = 0; i < count; i++) {
        def.apply(run);
      }
    }

    run.hp = clamp(prevHp, 1, run.maxHp);
    run.shield = clamp(prevShield, 0, run.maxShield);
    run.mp = clamp(prevMp, 0, run.maxMp);
    if (removedRelicId === 'vampire_spice' && run.mods.vampireKills === 0) {
      run.vampireCounter = 0;
    }
    if (this.coopRole === 'host' && this.coopGuestRun) {
      syncHostEconomyAndTalentsToGuest(run, this.coopGuestRun);
    }
  }

  // ==========================================================================
  // Main Loop & Gameplay Update
  // ==========================================================================

  private readonly loop = (now: number): void => {
    const dt = Math.min(0.05, Math.max(0, (now - this.lastTime) / 1000));
    this.lastTime = now;
    this.elapsedTime += dt;

    this.lanSession.tick(Date.now());
    this.ui.lanPingMs = this.lanSession.pingMs;
    if (this.level && this.coopRole !== 'none') {
      this.level.coopPingMs = this.lanSession.pingMs;
    }

    if (this.ui.saveToastTimer > 0) {
      this.ui.saveToastTimer = Math.max(0, this.ui.saveToastTimer - dt);
      if (this.ui.saveToastTimer === 0) {
        this.ui.saveToastText = null;
      }
    }
    if ((this.ui.minimapToastTimer ?? 0) > 0) {
      this.ui.minimapToastTimer = Math.max(0, (this.ui.minimapToastTimer ?? 0) - dt);
      if (this.ui.minimapToastTimer === 0) {
        this.ui.minimapToastText = null;
      }
    }

    if (this.screen === 'PLAYING') {
      // Pause solo simulation while inspecting the fullscreen star map
      if (!this.ui.minimapExpanded || this.coopRole !== 'none') {
        this.updatePlaying(dt);
      }
    } else if (this.coopRole === 'host' && this.lanSession.status === 'connected') {
      this.lanSnapAccum += dt;
      if (this.lanSnapAccum >= 0.2) {
        this.lanSnapAccum = 0;
        this.sendHostSnapshotNow();
      }
    }

    this.render();
    this.rafId = requestAnimationFrame(this.loop);
  };

  private updatePlaying(dt: number): void {
    if (this.coopRole === 'guest') {
      this.updatePlayingAsCoopGuest(dt);
      return;
    }

    const level = this.level;
    const player = this.player;
    const run = this.run;
    if (!level || !player || !run) return;

    const isCoopHost = Boolean(
      this.coopRole === 'host' && this.coopGuestPlayer && this.coopGuestRun
    );
    const coopGuestPair =
      isCoopHost && this.coopGuestPlayer && this.coopGuestRun
        ? { player: this.coopGuestPlayer, run: this.coopGuestRun }
        : null;

    if (!run.isTutorial) {
      run.runElapsedSec = (run.runElapsedSec ?? 0) + dt;
    }

    if (this.devGodMode) {
      run.hp = run.maxHp;
      run.shield = run.maxShield;
      run.shieldRegenDelay = 0;
    }
    if (this.devInfiniteMp) {
      run.mp = run.maxMp;
    }

    if (level.shakeTime > 0) {
      level.shakeTime = Math.max(0, level.shakeTime - dt);
      if (level.shakeTime === 0) {
        level.shakeIntensity = 0;
      }
    }

    if (level.stageBannerTimer > 0) {
      level.stageBannerTimer = Math.max(0, level.stageBannerTimer - dt);
    }

    if (level.eventBannerTimer && level.eventBannerTimer > 0) {
      level.eventBannerTimer = Math.max(0, level.eventBannerTimer - dt);
      if (level.eventBannerTimer <= 0) {
        level.eventBannerText = null;
        level.eventBannerSub = null;
      }
    }

    // Hitstop freeze frame (keeps inputs buffered cleanly)
    if (level.hitstopTimer > 0) {
      level.hitstopTimer = Math.max(0, level.hitstopTimer - dt);
      this.updateCamera(level, player, dt);
      return;
    }

    if (level.chronoTimer > 0) {
      level.chronoTimer = Math.max(0, level.chronoTimer - dt);
    }
    const worldScale = level.chronoTimer > 0 ? 0.25 : 1;
    level.timeElapsed += dt * worldScale;

    const left = this.keys.has('KeyA') || this.keys.has('ArrowLeft');
    const right = this.keys.has('KeyD') || this.keys.has('ArrowRight');
    const moveDir =
      this.touchMoveDir !== 0
        ? this.touchMoveDir
        : (right ? 1 : 0) - (left ? 1 : 0);

    const moveInput: MovementInput = {
      moveDir,
      jumpJustPressed: this.jumpJustPressed,
      jumpHeld: this.isJumpDown() || this.touchJumpHeld,
      jumpJustReleased: this.jumpJustReleased,
      dashJustPressed: this.dashJustPressed,
    };

    const wantTactical = this.tacticalJustPressed;
    const wantSwap = this.swapWeaponJustPressed;
    const wantPickup = this.pickupJustPressed;
    const wantSelectWeaponSlot = this.pendingSelectWeaponSlot;
    this.clearTransientInputs();

    // 1. Update dynamic planets (rotating, orbiting moons, crumble, molten, phase)
    updatePlanets(level, player, dt, worldScale);

    // 2. Dual-weapon swap & In-map POI interaction / ground weapon pickup (skip if Host is downed)
    if (!player.downed) {
      if (wantSwap) {
        swapActiveWeapon(level, player, run);
      }
      if (wantPickup) {
        if (level.nearbyMonsterFeed) {
          confirmFeedMonster(level, player);
        } else {
          const poi = level.nearbyPoi;
          if (poi && poi.kind === 'shop') {
            this.openPoiShop(poi, run);
            return;
          }
          if (poi && poi.kind === 'sacrifice' && !poi.used) {
            this.openPoiSacrifice(poi, run);
            return;
          }
          if (poi && poi.kind === 'forge') {
            this.openPoiForge(poi);
            return;
          }
          if (poi && poi.kind === 'bounty' && !poi.used) {
            if (startBountyTrial(level, poi.id)) {
              sfx.uiConfirm();
            }
            return;
          }
          if (poi && poi.kind === 'vault' && !poi.used) {
            addFloatingText(
              level,
              poi.x,
              poi.y - 34,
              '需打碎伴星供能晶柱破盾!',
              '#5cf2ff',
              1.15
            );
            sfx.uiMove();
            return;
          }
          if (level.nearbyPortal) {
            useNearbyPortal(level, player);
          } else if (pickupOrSwapDroppedWeapon(level, player, run)) {
            const equipped = run.weapons[run.activeWeaponIdx] ?? run.weapons[0];
            if (equipped && !run.isTutorial) {
              this.ui.codexData = recordCodexWeapon(equipped.weaponId);
            }
          }
        }
      }

      // 3. Character Active Tactical Skill (Mouse Right or K/X)
      if (wantTactical) {
        triggerTacticalSkill(level, player, run);
      }

      // 4. 360° Planetary Gravity Physics + Orbit Flow Hooks
      const hooks: PhysicsHooks = {
        onAegisPop: () => triggerAegisEmp(level, player, run),
        onShieldBreak: () => triggerChronoFold(level, player, run),
        onJump: () => handlePlayerJump(level, player, run),
        onLandNewPlanet: (planet, peakAltitude) =>
          handlePlayerLandNewPlanet(level, player, run, planet, peakAltitude),
        onMeteorSlam: (peakAltitude) => handleMeteorSlam(level, player, run, peakAltitude),
      };
      updatePlayerPhysics(level, player, run, moveInput, dt, hooks);
    } else {
      anchorDownedPlayer(level, player, dt);
    }

    // 5. Enemies, Bosses, Pickups, Summons, Shield/MP Regen, Monster Feeding & VFX
    updateCombatAndWorld(level, player, run, dt, worldScale, coopGuestPair);

    // 6. Auto-Lock Weapon Fire (Mouse Left, J/Z, or Virtual Touch Fire — passed every frame)
    if (!player.downed) {
      let weaponChanged = false;
      if (wantSelectWeaponSlot !== null) {
        weaponChanged = selectActiveWeapon(level, player, run, wantSelectWeaponSlot) || weaponChanged;
      }
      if (
        this.touchFireHeld &&
        this.touchFireWeaponSlot !== null &&
        this.touchFireWeaponSlot < run.weapons.length &&
        run.activeWeaponIdx !== this.touchFireWeaponSlot
      ) {
        weaponChanged =
          selectActiveWeapon(level, player, run, this.touchFireWeaponSlot) || weaponChanged;
      }
      if (weaponChanged) {
        level.lockTarget = findLockTarget(level, player, run);
      }

      const holdingFire =
        this.mouseLeftDown ||
        this.keys.has('KeyJ') ||
        this.keys.has('KeyZ') ||
        this.touchFireHeld;
      fireWeapon(level, player, run, dt, holdingFire);
    }

    // 6b. 2P Co-op Guest authoritative simulation, shared economy & downed/revive check
    let bothCoopDowned = false;
    if (coopGuestPair) {
      updateCoopGuestOnHost(
        level,
        player,
        run,
        coopGuestPair.player,
        coopGuestPair.run,
        this.coopGuestInput,
        dt,
        {
          onStageFeed: () => {
            if (!level.monster.fed && level.monster.vulnerable) {
              level.nearbyMonsterFeed = true;
              confirmFeedMonster(level, coopGuestPair.player);
            }
          },
        }
      );
      this.coopGuestInput.jumpPressed = false;
      this.coopGuestInput.dashPressed = false;
      this.coopGuestInput.skillPressed = false;
      this.coopGuestInput.swapPressed = false;
      this.coopGuestInput.interactPressed = false;

      coopGuestPair.run.diamonds = run.diamonds;
      const reviveStatus = updateCoopDownedAndRevive(
        level,
        player,
        run,
        coopGuestPair.player,
        coopGuestPair.run,
        dt
      );
      bothCoopDowned = reviveStatus.bothDowned;
      level.coopPartner = buildCoopPartnerView(2, coopGuestPair.player, coopGuestPair.run);
      level.coopWaitingBanner = null;
      level.coopPingMs = this.lanSession.pingMs;
    }

    // Track Codex enemy & boss kills once per entity instance
    if (!run.isTutorial) {
      for (const e of level.enemies) {
        if (e.dead && !this.codexRecordedEnemies.has(e)) {
          this.codexRecordedEnemies.add(e);
          this.ui.codexData = recordCodexEnemyKill(e.kind);
        }
      }
      if (
        level.monster.isBoss &&
        level.monster.fed &&
        level.monster.bossId &&
        !this.codexRecordedBosses.has(level.monster)
      ) {
        this.codexRecordedBosses.add(level.monster);
        this.ui.codexData = recordCodexBossKill(level.monster.bossId);
      }
    }

    // Re-enforce dev cheats after combat & weapon fire so lethal hits never kill & MP stays full
    if (this.devGodMode) {
      run.hp = run.maxHp;
      run.shield = run.maxShield;
      run.shieldRegenDelay = 0;
    }
    if (this.devInfiniteMp) {
      run.mp = run.maxMp;
    }

    // Tutorial safety net: newcomers can never die during interactive tutorial
    if (run.isTutorial && run.hp <= 1) {
      const needsProtection = run.hp < 1 || run.shield < run.maxShield;
      run.hp = 1;
      if (needsProtection) {
        run.shield = run.maxShield;
        run.shieldRegenDelay = 0;
        run.shieldRegenAccum = 0;
        addFloatingText(level, player.x, player.y - 34, '护盾保护', '#74f2ff', 1.15);
      }
    }

    // 7. Smooth camera tracking
    this.updateCamera(level, player, dt);

    // 8. Check defeat (2P Co-op only loses when BOTH players are downed!)
    const isDefeated = coopGuestPair ? bothCoopDowned : run.hp <= 0;
    if (isDefeated) {
      this.saveBestRecord(run);
      this.setScreen('GAME_OVER');
      return;
    }

    // 9. Settle stage after monster chomp countdown
    if (level.monster.fed) {
      level.stageCompleteTimer -= dt;
      if (level.stageCompleteTimer <= 0) {
        this.completeStage(level, run);
        return;
      }
    }

    // 10. Broadcast authoritative 20Hz world snapshot to Guest
    if (coopGuestPair && this.lanSession.status === 'connected') {
      this.lanSnapAccum += dt;
      if (this.lanSnapAccum >= 0.05) {
        this.lanSnapAccum = 0;
        this.sendHostSnapshotNow();
      }
    }
  }

  private computeTargetZoom(level: LevelState, player: PlayerState): number {
    const baseScale = Math.min(this.width / 1120, this.height / 680);
    // Smoothly widen cosmic field-of-view on compact landscape mobile screens (height < 520)
    // while keeping characters, bullets, and springs crisp and legible.
    const compactFactor = clamp((520 - this.height) / 180, 0, 1);
    const minScale = lerp(0.74, 0.66, compactFactor);
    const viewportScale = clamp(baseScale, minScale, 1.0);
    let zoom = level.nodeKind === 'boss' ? 0.84 : 1.0;
    if (!player.grounded && !player.eaten) {
      zoom -= 0.06;
    }
    if (level.monster.fed) {
      zoom += 0.08;
    }
    return zoom * viewportScale;
  }

  private updateCamera(level: LevelState, player: PlayerState, dt: number): void {
    let targetX = player.x + clamp(player.vx * 0.22, -95, 95);
    let targetY = player.y + clamp(player.vy * 0.22, -95, 95);

    if (level.monster.fed) {
      targetX = level.monster.x;
      targetY = level.monster.y;
    } else if (level.nodeKind === 'boss') {
      targetX = lerp(targetX, 0, 0.2);
      targetY = lerp(targetY, 0, 0.2);
    }

    const targetZoom = this.computeTargetZoom(level, player);
    const posT = 1 - Math.exp(-6.5 * dt);
    const zoomT = 1 - Math.exp(-3.6 * dt);

    this.camera.x = lerp(this.camera.x, targetX, posT);
    this.camera.y = lerp(this.camera.y, targetY, posT);
    this.camera.zoom = lerp(this.camera.zoom, targetZoom, zoomT);
  }

  // ==========================================================================
  // Linear 5-Stage Settlement & 3+1 Sector Progression
  // ==========================================================================

  private completeStage(level: LevelState, run: RunState): void {
    if (level.isTutorial || run.isTutorial) {
      markTutorialCompleted();
      this.ui.tutorialCompleted = true;
      this.level = null;
      this.player = null;
      this.run = null;
      this.activePoi = null;
      this.pendingStageCarryStyleEnergy = 0;
      this.lastStageAttempt = null;
      this.ui.lastStageSummary = null;
      this.setScreen('TUTORIAL_DONE');
      return;
    }

    const clearBonus = level.nodeKind === 'boss' ? 4 : 1;
    run.diamonds += clearBonus;
    run.stagesCleared += 1;

    // Flush any remaining Codex enemy/boss kills & check Boss No-Hit achievement
    for (const e of level.enemies) {
      if (e.dead && !this.codexRecordedEnemies.has(e)) {
        this.codexRecordedEnemies.add(e);
        this.ui.codexData = recordCodexEnemyKill(e.kind);
      }
    }
    let bossNoHitNotice: string | undefined;
    if (level.monster.isBoss) {
      if (level.monster.bossId && !this.codexRecordedBosses.has(level.monster)) {
        this.codexRecordedBosses.add(level.monster);
        this.ui.codexData = recordCodexBossKill(level.monster.bossId);
      }
      if (!run.bossDamagedThisStage) {
        const achRes = recordCodexAchievement('boss_no_hit');
        this.ui.codexData = achRes.data;
        if (achRes.newlyUnlocked) {
          bossNoHitNotice = '🏆 解锁成就：无瑕猎星!';
          this.ui.saveToastText = bossNoHitNotice;
          this.ui.saveToastTimer = 3.6;
        }
      }
    }

    // Strictly preserve HP & MP across stages; only refill Shield on stage transition
    // In 2P Co-op, automatically revive any downed teammate at 50% HP + full shield!
    if (this.coopRole === 'host' && run.hp <= 0) {
      run.hp = Math.max(2, Math.ceil(run.maxHp * 0.5));
    }
    run.shield = run.maxShield;
    run.shieldRegenDelay = 0;
    run.shieldRegenAccum = 0;
    if (this.coopRole === 'host' && this.coopGuestRun) {
      if (this.coopGuestRun.hp <= 0) {
        this.coopGuestRun.hp = Math.max(2, Math.ceil(this.coopGuestRun.maxHp * 0.5));
      }
      if (this.coopGuestPlayer) {
        this.coopGuestPlayer.downed = false;
        this.coopGuestPlayer.reviveProgress = 0;
      }
      syncHostEconomyAndTalentsToGuest(run, this.coopGuestRun, { fullShield: true });
    }

    this.ui.lastStageSummary = {
      diamondsEarned: level.diamondsCollected + clearBonus,
      kills: level.killsInStage,
    };

    const clearedSector = level.sectorIndex;
    const clearedStage = level.stageIndex;
    const clearedCode = formatStageCode(clearedSector, clearedStage);

    const prevEnergy = this.player?.styleEnergy ?? 0;
    this.pendingStageCarryStyleEnergy = prevEnergy;

    this.saveBestRecord(run);
    this.level = null;
    this.player = null;
    this.activePoi = null;

    if (level.nodeKind === 'boss' || isBossStage(clearedStage)) {
      // Sector 2 Boss (3-5) -> Main Victory vs Void Abyss Choice!
      if (run.sectorIndex === 2) {
        this.autoSaveCurrentRun();
        this.setScreen('SECTOR3_CHOICE');
        return;
      }
      // Sector 3 Boss (4-5: 「噬星古神」) -> True Ending Victory!
      if (run.sectorIndex >= 3) {
        this.pendingStageCarryStyleEnergy = 0;
        this.ui.trueVictory = true;
        run.difficulty = run.difficulty ?? 'normal';
        run.mapComplexity = run.mapComplexity ?? 'normal';
        run.maxStyleRank = run.maxStyleRank ?? 'NONE';
        run.styleSTimeSec = Math.round(run.styleSTimeSec ?? 0);
        recordClearRun(run, 'abyss');
        this.ui.clearHistory = loadClearHistory();
        this.recordVictoryCodexAndToast(run, true, bossNoHitNotice);
        if (run.saveSlotIndex !== undefined) {
          deleteSaveSlot(run.saveSlotIndex);
          this.ui.saveSlots = loadAllSaveSlots();
          this.ui.activeSaveSlot = pickDefaultSlotForNewRun(this.ui.saveSlots);
        }
        this.setScreen('VICTORY');
        return;
      }

      // Sector 0 or 1 Boss -> Strictly preserve HP & MP, refill shield only, advance to next sector stage 0 + Boss Talent milestone!
      run.shield = run.maxShield;
      run.shieldRegenDelay = 0;
      run.shieldRegenAccum = 0;
      run.sectorIndex += 1;
      run.stageIndex = 0;
      this.saveBestRecord(run);
      this.autoSaveCurrentRun();

      const choices = rollRelicChoices(run, 3);
      if (choices.length > 0) {
        this.ui.rewardChoices = choices;
        this.ui.rewardTitle = '星穹赐福';
        this.ui.rewardSubtitle = `第 ${clearedCode} 关 Boss 已破 · 下一片星域在前方`;
        this.pendingAfterReward = 'NEXT_STAGE';
        this.setScreen('REWARD');
      } else {
        this.startStage(run.sectorIndex, 0);
      }
      return;
    }

    // Non-boss linear stage (X-1 .. X-4)
    const wasMilestone = isTalentMilestoneStage(clearedStage);
    run.stageIndex = Math.min(STAGES_PER_SECTOR - 1, clearedStage + 1);
    this.autoSaveCurrentRun();

    if (wasMilestone) {
      const choices = rollRelicChoices(run, 3);
      if (choices.length > 0) {
        this.ui.rewardChoices = choices;
        this.ui.rewardTitle = '星穹赐福';
        this.ui.rewardSubtitle = '选一项带走';
        this.pendingAfterReward = 'NEXT_STAGE';
        this.setScreen('REWARD');
        return;
      }
    }

    // Seamlessly advance straight into the next linear stage!
    this.startStage(run.sectorIndex, run.stageIndex);
  }

  private loadBestRecord(): BestRecord {
    try {
      const raw =
        window.localStorage.getItem(STORAGE_KEY_V2) ??
        window.localStorage.getItem(STORAGE_KEY_V1);
      if (!raw) return { bestSector: 0, bestStages: 0 };
      const parsed = JSON.parse(raw) as Partial<BestRecord>;
      return {
        bestSector: typeof parsed.bestSector === 'number' ? parsed.bestSector : 0,
        bestStages: typeof parsed.bestStages === 'number' ? parsed.bestStages : 0,
      };
    } catch {
      return { bestSector: 0, bestStages: 0 };
    }
  }

  private saveBestRecord(run: RunState): void {
    if (run.isTutorial) return;
    const sectorReached = run.sectorIndex + 1;
    let changed = false;
    if (sectorReached > this.ui.bestSector) {
      this.ui.bestSector = sectorReached;
      changed = true;
    }
    if (run.stagesCleared > this.ui.bestStages) {
      this.ui.bestStages = run.stagesCleared;
      changed = true;
    }
    if (!changed) return;

    try {
      const payload: BestRecord = {
        bestSector: this.ui.bestSector,
        bestStages: this.ui.bestStages,
      };
      window.localStorage.setItem(STORAGE_KEY_V2, JSON.stringify(payload));
    } catch {
      // Ignore storage quota / privacy mode errors
    }
  }

  private render(): void {
    this.ui.isTouchUi = this.touchControlsEnabled || Boolean(this.touchModeChecker?.());
    if (this.weaponSlotOrderGetter) {
      this.ui.weaponSlotsSwapped = Boolean(this.weaponSlotOrderGetter());
    }

    const ctx = this.ctx;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, this.width, this.height);

    const showWorldBehind =
      this.screen === 'PLAYING' ||
      this.screen === 'PAUSED' ||
      this.screen === 'SHOP' ||
      this.screen === 'FORGE' ||
      this.screen === 'SACRIFICE';

    if (showWorldBehind && this.level && this.player && this.run) {
      renderWorld(
        ctx,
        this.width,
        this.height,
        this.level,
        this.player,
        this.run,
        this.camera,
        this.ui.isTouchUi
      );
      if (this.screen === 'PLAYING' || this.screen === 'PAUSED') {
        this.hudClickRects.length = 0;
        renderHud(
          ctx,
          this.width,
          this.height,
          this.level,
          this.player,
          this.run,
          this.ui.muted,
          this.hudClickRects,
          this.ui.isTouchUi,
          this.screen === 'PLAYING' && Boolean(this.ui.minimapExpanded),
          {
            zoom: this.ui.minimapZoom ?? 2.5,
            focusX: this.ui.minimapFocusX ?? null,
            focusY: this.ui.minimapFocusY ?? null,
            selectedCpId: this.ui.minimapSelectedCpId ?? null,
            toastText: this.ui.minimapToastText ?? null,
            hoveredId: this.minimapHoveredId,
          }
        );
      } else {
        this.hudClickRects.length = 0;
      }
      if (this.screen !== 'PLAYING') {
        renderMenuScreen(
          ctx,
          this.width,
          this.height,
          this.screen,
          this.run,
          this.ui,
          this.elapsedTime
        );
      }
    } else {
      this.hudClickRects.length = 0;
      renderMenuScreen(
        ctx,
        this.width,
        this.height,
        this.screen,
        this.run,
        this.ui,
        this.elapsedTime
      );
    }
  }

  // ==========================================================================
  // Developer Cheat API
  // ==========================================================================

  private ensureDevRun(): RunState {
    if (!this.run) {
      this.startNewRun(CHARACTERS[0].id);
    }
    return this.run!;
  }

  public devGetSnapshot(): {
    screen: GameScreen;
    run: RunState | null;
    hasLevel: boolean;
    godMode: boolean;
    infiniteMp: boolean;
  } {
    return {
      screen: this.screen,
      run: this.run,
      hasLevel: Boolean(this.level),
      godMode: this.devGodMode,
      infiniteMp: this.devInfiniteMp,
    };
  }

  public devSetCheats(patch: { godMode?: boolean; infiniteMp?: boolean }): void {
    if (typeof patch.godMode === 'boolean') {
      this.devGodMode = patch.godMode;
      if (this.devGodMode && this.run) {
        this.run.hp = this.run.maxHp;
        this.run.shield = this.run.maxShield;
        this.run.shieldRegenDelay = 0;
      }
    }
    if (typeof patch.infiniteMp === 'boolean') {
      this.devInfiniteMp = patch.infiniteMp;
      if (this.devInfiniteMp && this.run) {
        this.run.mp = this.run.maxMp;
      }
    }
  }

  public devSetVitals(patch: {
    hp?: number;
    maxHp?: number;
    shield?: number;
    maxShield?: number;
    mp?: number;
    maxMp?: number;
    diamonds?: number;
  }): void {
    const run = this.ensureDevRun();
    if (typeof patch.maxHp === 'number' && Number.isFinite(patch.maxHp)) {
      run.maxHp = Math.max(1, Math.round(patch.maxHp));
    }
    if (typeof patch.maxShield === 'number' && Number.isFinite(patch.maxShield)) {
      run.maxShield = Math.max(0, Math.round(patch.maxShield));
    }
    if (typeof patch.maxMp === 'number' && Number.isFinite(patch.maxMp)) {
      run.maxMp = Math.max(0, Math.round(patch.maxMp));
    }
    if (typeof patch.hp === 'number' && Number.isFinite(patch.hp)) {
      run.hp = Math.max(0, Math.round(patch.hp));
    }
    if (typeof patch.shield === 'number' && Number.isFinite(patch.shield)) {
      run.shield = Math.max(0, Math.round(patch.shield));
    }
    if (typeof patch.mp === 'number' && Number.isFinite(patch.mp)) {
      run.mp = Math.max(0, Math.round(patch.mp));
    }
    if (typeof patch.diamonds === 'number' && Number.isFinite(patch.diamonds)) {
      run.diamonds = Math.max(0, Math.round(patch.diamonds));
    }

    run.hp = clamp(run.hp, 0, run.maxHp);
    run.shield = clamp(run.shield, 0, run.maxShield);
    run.mp = clamp(run.mp, 0, run.maxMp);
    sfx.uiConfirm();
  }

  public devRefillAll(): void {
    const run = this.ensureDevRun();
    run.hp = run.maxHp;
    run.shield = run.maxShield;
    run.shieldRegenDelay = 0;
    run.shieldRegenAccum = 0;
    run.mp = run.maxMp;
    if (this.player) {
      this.player.tacticalCooldown = 0;
      this.player.dashCooldown = 0;
      this.player.fireCooldown = 0;
      this.player.chillTimer = 0;
    }
    if (this.level && this.player) {
      addFloatingText(this.level, this.player.x, this.player.y - 28, '状态全满!', '#55efc4', 1.1);
    }
    sfx.uiConfirm();
  }

  public devSetWeapon(
    slotIndex: 0 | 1,
    weaponId: WeaponId,
    mods?: StarCoreModId[]
  ): void;
  public devSetWeapon(
    slotIndex: 0 | 1,
    weaponId: WeaponId,
    _legacyRarity: WeaponRarity | undefined,
    mods?: StarCoreModId[]
  ): void;
  public devSetWeapon(
    slotIndex: 0 | 1,
    weaponId: WeaponId,
    rarityOrMods?: WeaponRarity | StarCoreModId[],
    maybeMods?: StarCoreModId[]
  ): void {
    const run = this.ensureDevRun();
    const mods = Array.isArray(rarityOrMods) ? rarityOrMods : (maybeMods ?? []);
    const inst = createWeaponInstance(run.nextWeaponUid++, weaponId, mods.slice(0, 2));
    if (slotIndex === 1 && run.weapons.length < 2) {
      run.weapons.push(inst);
    } else {
      run.weapons[slotIndex] = inst;
    }
    run.activeWeaponIdx = Math.min(slotIndex, run.weapons.length - 1);

    if (this.player) {
      this.player.railChargeTimer = 0;
      this.player.cycloneActive = false;
      this.player.fireCooldown = 0;
    }
    if (this.level && this.player) {
      const def = getWeaponDef(weaponId);
      const rar = RARITY_META[inst.rarity];
      addFloatingText(
        this.level,
        this.player.x,
        this.player.y - 28,
        `装备: [${rar.label}] ${def.name}`,
        rar.color,
        1.1
      );
    }
    sfx.weaponPickup();
  }

  public devDropWeaponAtPlayer(
    weaponId: WeaponId,
    mods?: StarCoreModId[]
  ): void;
  public devDropWeaponAtPlayer(
    weaponId: WeaponId,
    _legacyRarity: WeaponRarity | undefined,
    mods?: StarCoreModId[]
  ): void;
  public devDropWeaponAtPlayer(
    weaponId: WeaponId,
    rarityOrMods?: WeaponRarity | StarCoreModId[],
    maybeMods?: StarCoreModId[]
  ): void {
    if (this.screen !== 'PLAYING' || !this.level || !this.player || !this.run) return;
    const mods = Array.isArray(rarityOrMods) ? rarityOrMods : (maybeMods ?? []);
    const inst = createWeaponInstance(this.run.nextWeaponUid++, weaponId, mods.slice(0, 2));
    this.spawnDroppedWeaponInstanceAtPlayer(inst);
    sfx.weaponPickup();
  }

  public devSwitchCharacter(charId: CharacterId): void {
    const run = this.ensureDevRun();
    const char = getCharacter(charId);
    run.characterId = char.id;
    if (this.player) {
      this.player.tacticalMaxCooldown = char.tacticalSkillCooldown * run.mods.cooldownMult;
      this.player.tacticalCooldown = Math.min(
        this.player.tacticalCooldown,
        this.player.tacticalMaxCooldown
      );
    }
    if (this.level && this.player) {
      addFloatingText(
        this.level,
        this.player.x,
        this.player.y - 28,
        `角色: ${char.name}`,
        char.accentColor,
        1.1
      );
    }
    sfx.uiConfirm();
  }

  public devJumpToStage(
    sectorIndex: number,
    stageIndex: number,
    forcedBossId?: BossId
  ): void {
    const run = this.ensureDevRun();
    const clampedSector = clamp(Math.round(sectorIndex), 0, 3);
    const clampedStage = clamp(Math.round(stageIndex), 0, STAGES_PER_SECTOR - 1);
    this.keys.clear();
    this.mouseLeftDown = false;
    this.clearTransientInputs();
    run.hp = Math.max(1, run.hp);

    const seed = (Date.now() ^ (clampedSector * 997 + clampedStage * 313)) >>> 0;
    this.pendingStageCarryStyleEnergy = 0;
    this.startStage(clampedSector, clampedStage, seed, forcedBossId, false);
    sfx.uiConfirm();
  }

  public devClearEnemiesOrBreakBoss(): void {
    if (!this.level || !this.run) return;
    const level = this.level;
    const run = this.run;

    for (const enemy of level.enemies) {
      if (enemy.dead) continue;
      enemy.hp = 0;
      enemy.shieldHp = 0;
      enemy.dead = true;
      level.killsInStage += 1;
      run.totalKills += 1;
      spawnParticles(level, enemy.x, enemy.y, 10, '#ff6b81', 45, 165, 3, 6, 'diamond');
    }

    for (const proj of level.projectiles) {
      if (!proj.fromPlayer) proj.dead = true;
    }
    for (const beam of level.beams) {
      beam.dead = true;
    }
    for (const wave of level.surfaceWaves) {
      if (!wave.fromPlayer) wave.dead = true;
    }
    for (const bh of level.blackHoles) {
      if (!bh.fromPlayer) bh.dead = true;
    }

    if (level.monster.isBoss) {
      for (const core of level.monster.cores) {
        if (core.dead) continue;
        core.hp = 0;
        core.dead = true;
        spawnParticles(level, core.x, core.y, 14, '#5cf2ff', 50, 180, 4, 8, 'diamond');
      }
      level.monster.bossHp = 0;
      level.monster.vulnerable = true;
      addFloatingText(
        level,
        level.monster.x,
        level.monster.y - 46,
        'BOSS 护盾已破 · 可投喂!',
        '#ffd166',
        1.2
      );
    } else if (this.player) {
      addFloatingText(level, this.player.x, this.player.y - 30, '已清空全场敌人!', '#ffd166', 1.1);
    }
    sfx.uiConfirm();
  }

  public devOpenRelicReward(): void {
    const run = this.ensureDevRun();
    this.ui.rewardChoices = rollRelicChoices(run, 3);
    this.ui.rewardTitle = '星穹赐福 [DEV]';
    this.ui.rewardSubtitle = '选一项带走';
    this.pendingAfterReward = this.level && this.player ? 'RESUME_PLAYING' : 'NEXT_STAGE';
    sfx.uiConfirm();
    this.setScreen('REWARD');
  }

  public devOpenReward(): void {
    this.devOpenRelicReward();
  }

  public devTeleportToPoi(): string | null {
    if (!this.level || !this.player || this.level.pois.length === 0) return null;
    const total = this.level.pois.length;
    const idx = this.devPoiCycleIndex % total;
    this.devPoiCycleIndex += 1;
    const poi = this.level.pois[idx];
    if (!poi) return null;

    const host = findPlanetById(this.level, poi.planetId);
    if (!host) return null;

    const pt = pointOnPlanetAtAngle(host, poi.angle, 14);
    this.player.x = pt.x;
    this.player.y = pt.y;
    this.player.nx = pt.nx;
    this.player.ny = pt.ny;
    this.player.vx = 0;
    this.player.vy = 0;
    this.player.grounded = true;
    this.player.planetId = host.id;
    this.player.gravityPlanetId = host.id;
    this.player.lastSafePlanetId = host.id;
    this.player.lastSafeAngle = poi.angle;
    this.level.nearbyPoi = poi;
    this.camera.x = pt.x;
    this.camera.y = pt.y;

    const kindTag =
      poi.kind === 'shop'
        ? '商店'
        : poi.kind === 'forge'
          ? '星穹锻造炉'
          : poi.kind === 'bounty'
            ? poi.used
              ? '悬赏试炼(已开启)'
              : '悬赏试炼'
            : poi.kind === 'vault'
              ? poi.used
                ? '护盾密库(已破盾)'
                : '护盾密库'
              : poi.kind === 'sacrifice'
                ? poi.used
                  ? '献祭坛(已献祭)'
                  : '献祭坛'
                : poi.used
                  ? '精英据点(已清剿)'
                  : '精英据点';
    const labelWithMeta =
      total > 1 ? `${poi.label} [${kindTag} ${idx + 1}/${total}]` : `${poi.label} [${kindTag}]`;
    const color =
      poi.kind === 'shop'
        ? '#55efc4'
        : poi.kind === 'forge'
          ? '#ff9f43'
          : poi.kind === 'bounty'
            ? '#ffd166'
            : poi.kind === 'vault'
              ? '#5cf2ff'
              : poi.kind === 'sacrifice'
                ? '#ff6b81'
                : '#ffd166';

    spawnParticles(this.level, pt.x, pt.y, 14, color, 40, 140, 3, 6, 'diamond');
    addFloatingText(this.level, pt.x, pt.y - 30, `传送至: ${poi.label}`, color, 1.1);
    sfx.uiConfirm();
    return labelWithMeta;
  }

  // ==========================================================================
  // 2P Direct-LAN Co-op Lobby, Authoritative Host & Guest Runtime
  // ==========================================================================

  private isHeroChromaticUnlocked(hero: CharacterId): boolean {
    return Boolean(
      this.ui.chromaticEnabled && this.ui.codexData?.unlockedChromaticChars?.includes(hero)
    );
  }

  private buildLanHostMeta(): LanHostMeta {
    const hostHero = this.ui.lanHostHero ?? 'flare';
    const hostName = getCharacter(hostHero).name;
    if (!this.ui.lanRoomCode) {
      this.ui.lanRoomCode = generateRoomCode();
    }
    return {
      roomCode: this.ui.lanRoomCode,
      roomName: `${hostName}的星舰房间`,
      hostHero,
      difficulty: this.ui.selectedDifficulty,
      mapComplexity: this.ui.selectedMapComplexity,
      port: LAN_DEFAULT_PORT,
    };
  }

  private getWaitingTextForScreen(screen: GameScreen): string | null {
    switch (screen) {
      case 'REWARD':
        return '房主正在选择天赋...';
      case 'SHOP':
        return '房主正在商店选购...';
      case 'FORGE':
        return '房主正在使用锻造炉...';
      case 'SACRIFICE':
        return '房主正在祭坛抉择...';
      case 'SECTOR3_CHOICE':
        return '房主正在抉择星域终局...';
      case 'PAUSED':
        return '房主已暂停...';
      default:
        return null;
    }
  }

  private closeCoopSession(): void {
    this.lanSession.close();
    this.coopRole = 'none';
    this.coopGuestRun = null;
    this.coopGuestPlayer = null;
    this.coopGuestInput = createEmptyGuestInput(0);
    this.coopGuestChromatic = false;
    this.coopHostPartnerView = null;
    this.coopLatestSnap = null;
    this.coopSnapshotLevel = null;
    this.coopSnapshotHostPlayer = null;
    this.lanSnapAccum = 0;
    this.lanInputAccum = 0;
    this.lanInputSeq = 0;
    this.lanLastSentMoveDir = 0;
    this.lanLastSentFiring = false;
    this.ui.lanRole = 'none';
    this.ui.lanStatus = 'idle';
    this.ui.lanGuestConnected = false;
    this.ui.lanGuestReady = false;
    this.ui.lanPingMs = 0;
    this.ui.lanErrorText = null;
    this.ui.lanWaitingHostText = null;
    this.ui.lanDiscoveredRooms = [];
  }

  private openLanLobby(): void {
    this.ui.lanIsApk = this.lanSession.isApk;
    this.ui.lanLocalIp = this.lanSession.getLocalIp();
    this.ui.lanErrorText = null;
    this.ui.lanWaitingHostText = null;
    if (!this.ui.lanRoomCode) {
      this.ui.lanRoomCode = generateRoomCode();
    }
    const tab = this.ui.lanTab ?? 'host';
    this.ui.lanTab = tab;
    this.setScreen('LAN_LOBBY');

    if (tab === 'host') {
      this.ui.lanRole = 'host';
      this.lanSession.startHost(this.buildLanHostMeta());
      this.ui.lanStatus = this.lanSession.status;
      this.ui.lanLocalIp = this.lanSession.localIp || this.lanSession.getLocalIp();
    } else {
      this.ui.lanRole = 'guest';
      this.lanSession.startScan();
      this.ui.lanStatus = 'scanning';
      this.ui.lanDiscoveredRooms = this.lanSession.getDiscoveredRooms();
    }
  }

  private cycleHeroId(current: CharacterId, delta: number): CharacterId {
    const idx = CHARACTERS.findIndex((c) => c.id === current);
    const cur = idx >= 0 ? idx : 0;
    const next = (cur + delta + CHARACTERS.length) % CHARACTERS.length;
    return CHARACTERS[next].id;
  }

  private handleLanLobbyClick(id: string): void {
    if (id === 'lan:back') {
      sfx.uiMove();
      this.closeCoopSession();
      this.setScreen('TITLE');
      return;
    }

    if (id === 'lan:disconnect') {
      sfx.uiMove();
      const prevTab = this.ui.lanTab ?? 'host';
      this.closeCoopSession();
      this.ui.lanTab = prevTab;
      if (prevTab === 'host') {
        this.ui.lanRoomCode = generateRoomCode();
        this.lanSession.startHost(this.buildLanHostMeta());
        this.ui.lanRole = 'host';
        this.ui.lanStatus = this.lanSession.status;
        this.ui.lanLocalIp = this.lanSession.localIp || this.lanSession.getLocalIp();
      } else {
        this.lanSession.startScan();
        this.ui.lanRole = 'guest';
        this.ui.lanStatus = 'scanning';
      }
      return;
    }

    if (id === 'lan:tab:host') {
      if (this.ui.lanTab === 'host' && this.lanSession.status === 'hosting') return;
      sfx.uiMove();
      if (this.lanSession.status !== 'idle') {
        this.closeCoopSession();
      }
      this.ui.lanTab = 'host';
      this.ui.lanRole = 'host';
      this.ui.lanLocalIp = this.lanSession.getLocalIp();
      this.ui.lanRoomCode = generateRoomCode();
      this.lanSession.startHost(this.buildLanHostMeta());
      this.ui.lanStatus = this.lanSession.status;
      this.ui.lanLocalIp = this.lanSession.localIp || this.lanSession.getLocalIp();
      return;
    }

    if (id === 'lan:tab:join') {
      if (this.ui.lanTab === 'join' && this.lanSession.status === 'scanning') return;
      sfx.uiMove();
      if (this.lanSession.status !== 'idle') {
        this.closeCoopSession();
      }
      this.ui.lanTab = 'join';
      this.ui.lanRole = 'guest';
      this.lanSession.startScan();
      this.ui.lanStatus = 'scanning';
      this.ui.lanDiscoveredRooms = this.lanSession.getDiscoveredRooms();
      return;
    }

    if (id === 'lan:host:start_room') {
      sfx.uiConfirm();
      this.ui.lanErrorText = null;
      this.ui.lanLocalIp = this.lanSession.getLocalIp();
      this.ui.lanRoomCode = generateRoomCode();
      if (this.lanSession.status !== 'connected') {
        this.lanSession.startHost(this.buildLanHostMeta());
        this.ui.lanStatus = this.lanSession.status;
        this.ui.lanLocalIp = this.lanSession.localIp || this.lanSession.getLocalIp();
      } else {
        this.lanSession.updateHostMeta(this.buildLanHostMeta());
        this.broadcastLobbyState();
      }
      return;
    }

    if (id === 'lan:host:hero_prev' || id === 'lan:host:hero_next') {
      const delta = id === 'lan:host:hero_prev' ? -1 : 1;
      this.ui.lanHostHero = this.cycleHeroId(this.ui.lanHostHero ?? 'flare', delta);
      sfx.uiMove();
      this.lanSession.updateHostMeta(this.buildLanHostMeta());
      this.broadcastLobbyState();
      return;
    }

    if (id === 'lan:host:launch') {
      if (this.lanSession.status !== 'connected' || !this.ui.lanGuestConnected) {
        sfx.hurt();
        this.ui.lanErrorText = '请等待队友连接后再一起出发';
        return;
      }
      sfx.uiConfirm();
      this.startCoopHostRun();
      return;
    }

    if (id === 'lan:join:scan') {
      sfx.uiMove();
      this.ui.lanErrorText = null;
      this.lanSession.startScan();
      this.ui.lanStatus = 'scanning';
      this.ui.lanDiscoveredRooms = this.lanSession.getDiscoveredRooms();
      return;
    }

    if (id.startsWith('lan:join:room:')) {
      const idx = Number(id.slice('lan:join:room:'.length));
      const rooms = this.ui.lanDiscoveredRooms ?? [];
      const room = Number.isInteger(idx) ? rooms[idx] : undefined;
      if (!room) {
        sfx.hurt();
        return;
      }
      sfx.uiConfirm();
      this.ui.lanErrorText = null;
      this.ui.lanManualIp = room.hostIp;
      this.ui.lanStatus = 'connecting';
      this.ui.lanRole = 'guest';
      this.lanSession.connect(room.hostIp, room.port || LAN_DEFAULT_PORT);
      return;
    }

    if (id === 'lan:join:manual_ip') {
      const entered = window.prompt(
        '请输入房主手机显示的局域网 IP（例如 192.168.43.1）',
        this.ui.lanManualIp || '192.168.'
      );
      if (!entered || !entered.trim()) return;
      const trimmed = entered.trim();
      let ip = trimmed;
      let port = LAN_DEFAULT_PORT;
      const colonIdx = trimmed.lastIndexOf(':');
      if (colonIdx > 0) {
        const parsedPort = Number(trimmed.slice(colonIdx + 1));
        if (Number.isInteger(parsedPort) && parsedPort > 0 && parsedPort < 65536) {
          ip = trimmed.slice(0, colonIdx).trim();
          port = parsedPort;
        }
      }
      if (!ip) return;
      sfx.uiConfirm();
      this.ui.lanManualIp = ip;
      this.ui.lanErrorText = null;
      this.ui.lanStatus = 'connecting';
      this.ui.lanRole = 'guest';
      this.lanSession.connect(ip, port);
      return;
    }

    if (id === 'lan:join:hero_prev' || id === 'lan:join:hero_next') {
      const delta = id === 'lan:join:hero_prev' ? -1 : 1;
      this.ui.lanGuestHero = this.cycleHeroId(this.ui.lanGuestHero ?? 'zephyr', delta);
      sfx.uiMove();
      this.sendGuestHeroState();
      return;
    }

    if (id === 'lan:join:ready') {
      this.ui.lanGuestReady = !this.ui.lanGuestReady;
      sfx.uiConfirm();
      this.sendGuestHeroState();
      return;
    }
  }

  private broadcastLobbyState(): void {
    if (this.lanSession.status !== 'connected' || this.lanSession.role !== 'host') return;
    const hostHero = this.ui.lanHostHero ?? 'flare';
    this.lanSession.send({
      t: 'lobby_state',
      hostHero,
      hostChromatic: this.isHeroChromaticUnlocked(hostHero),
      guestHero: this.ui.lanGuestHero ?? 'zephyr',
      guestReady: Boolean(this.ui.lanGuestReady),
      difficulty: this.ui.selectedDifficulty,
      mapComplexity: this.ui.selectedMapComplexity,
      mutatorsEnabled: Boolean(this.ui.mutatorsEnabled),
      activeMutators: this.ui.mutatorsEnabled ? [...(this.ui.activeMutators ?? [])] : [],
      roomCode: this.ui.lanRoomCode ?? '',
    });
  }

  private sendGuestHeroState(): void {
    if (this.lanSession.status !== 'connected' || this.lanSession.role !== 'guest') return;
    const hero = this.ui.lanGuestHero ?? 'zephyr';
    this.lanSession.send({
      t: 'guest_hero',
      hero,
      chromatic: this.isHeroChromaticUnlocked(hero),
      ready: Boolean(this.ui.lanGuestReady),
    });
  }

  private handleLanEvent(ev: LanCoopEvent): void {
    switch (ev.type) {
      case 'host_started': {
        this.ui.lanLocalIp = ev.ip || this.lanSession.getLocalIp();
        this.ui.lanRoomCode = ev.roomCode || this.ui.lanRoomCode;
        this.ui.lanStatus = 'hosting';
        this.ui.lanRole = 'host';
        this.ui.lanErrorText = null;
        break;
      }

      case 'rooms_updated': {
        this.ui.lanDiscoveredRooms = ev.rooms;
        break;
      }

      case 'peer_connected': {
        this.ui.lanStatus = 'connected';
        this.ui.lanGuestConnected = true;
        this.ui.lanErrorText = null;
        this.ui.lanRole = this.lanSession.role;
        sfx.flavor();
        if (this.lanSession.role === 'host') {
          this.ui.lanGuestReady = false;
          const hostHero = this.ui.lanHostHero ?? 'flare';
          this.lanSession.send({
            t: 'hello',
            role: 'host',
            hero: hostHero,
            chromatic: this.isHeroChromaticUnlocked(hostHero),
          });
          this.broadcastLobbyState();
        } else if (this.lanSession.role === 'guest') {
          const guestHero = this.ui.lanGuestHero ?? 'zephyr';
          this.lanSession.send({
            t: 'hello',
            role: 'guest',
            hero: guestHero,
            chromatic: this.isHeroChromaticUnlocked(guestHero),
          });
          this.sendGuestHeroState();
        }
        break;
      }

      case 'peer_disconnected': {
        this.ui.lanGuestConnected = false;
        this.ui.lanGuestReady = false;
        this.ui.lanPingMs = 0;
        this.ui.lanWaitingHostText = null;

        if (this.coopRole === 'host') {
          // Host continues seamlessly as a solo run
          this.coopRole = 'none';
          this.coopGuestRun = null;
          this.coopGuestPlayer = null;
          this.coopSnapshotLevel = null;
          this.coopSnapshotHostPlayer = null;
          if (this.level) {
            this.level.coopPartner = null;
            this.level.coopWaitingBanner = null;
            this.level.coopPingMs = undefined;
          }
          if (this.player?.downed && this.run) {
            this.player.downed = false;
            this.player.reviveProgress = 0;
            this.run.hp = Math.max(1, this.run.hp);
            this.run.shield = this.run.maxShield;
          }
          this.lanSession.close();
          this.ui.lanRole = 'none';
          this.ui.lanStatus = 'idle';
          this.ui.saveToastText = '队友已断开连接，切换为单人继续';
          this.ui.saveToastTimer = 3.6;
        } else if (this.coopRole === 'guest') {
          // Guest cleanly returns to LAN_LOBBY with clear error notice
          this.coopRole = 'none';
          this.coopHostPartnerView = null;
          this.coopLatestSnap = null;
          this.run = null;
          this.level = null;
          this.player = null;
          this.lanSession.close();
          this.ui.lanRole = 'none';
          this.ui.lanTab = 'join';
          this.ui.lanStatus = 'error';
          this.ui.lanErrorText =
            ev.reason === 'timeout'
              ? '与房主连接超时已断开，请重新加入'
              : '房主已断开连接，请重新加入房间';
          this.setScreen('LAN_LOBBY');
        } else if (this.screen === 'LAN_LOBBY') {
          this.ui.lanStatus = 'idle';
          this.ui.lanErrorText =
            ev.reason === 'timeout' ? '连接超时，请检查同一 Wi-Fi/热点后重试' : '对方已断开连接';
          if (this.ui.lanTab === 'host') {
            this.lanSession.startHost(this.buildLanHostMeta());
            this.ui.lanStatus = this.lanSession.status;
          }
        }
        break;
      }

      case 'error': {
        this.ui.lanStatus = 'error';
        this.ui.lanErrorText = ev.message;
        break;
      }
    }
  }

  private handleLanMessage(msg: LanWireMessage): void {
    switch (msg.t) {
      case 'hello': {
        if (this.lanSession.role === 'host' && msg.role === 'guest') {
          this.ui.lanGuestHero = msg.hero;
          this.coopGuestChromatic = Boolean(msg.chromatic);
          this.ui.lanGuestConnected = true;
          this.broadcastLobbyState();
        } else if (this.lanSession.role === 'guest' && msg.role === 'host') {
          this.ui.lanHostHero = msg.hero;
        }
        break;
      }

      case 'lobby_state': {
        if (this.lanSession.role === 'guest') {
          this.ui.lanHostHero = msg.hostHero;
          this.ui.lanGuestHero = msg.guestHero;
          this.ui.lanGuestReady = msg.guestReady;
          this.ui.selectedDifficulty = msg.difficulty;
          this.ui.selectedMapComplexity = msg.mapComplexity;
          this.ui.mutatorsEnabled = msg.mutatorsEnabled;
          this.ui.activeMutators = [...msg.activeMutators];
          this.ui.lanRoomCode = msg.roomCode;
        }
        break;
      }

      case 'guest_hero': {
        if (this.lanSession.role === 'host') {
          this.ui.lanGuestHero = msg.hero;
          this.coopGuestChromatic = Boolean(msg.chromatic);
          this.ui.lanGuestReady = msg.ready;
          this.broadcastLobbyState();
        }
        break;
      }

      case 'start_run': {
        if (this.lanSession.role === 'guest') {
          this.startCoopGuestRun(msg);
        }
        break;
      }

      case 'stage_init': {
        if (this.lanSession.role === 'guest') {
          this.applyCoopGuestStageInit(msg);
        }
        break;
      }

      case 'input': {
        if (this.coopRole === 'host') {
          const incoming = msg.input;
          if (incoming.seq >= this.coopGuestInput.seq || incoming.seq === 0) {
            this.coopGuestInput = {
              seq: incoming.seq,
              moveDir: clamp(incoming.moveDir, -1, 1),
              aimX: incoming.aimX,
              aimY: incoming.aimY,
              aimIsDir: incoming.aimIsDir,
              aimActive: incoming.aimActive,
              firing: incoming.firing,
              jumpPressed: this.coopGuestInput.jumpPressed || incoming.jumpPressed,
              jumpHeld: incoming.jumpHeld,
              dashPressed: this.coopGuestInput.dashPressed || incoming.dashPressed,
              skillPressed: this.coopGuestInput.skillPressed || incoming.skillPressed,
              swapPressed: this.coopGuestInput.swapPressed || incoming.swapPressed,
              interactPressed: this.coopGuestInput.interactPressed || incoming.interactPressed,
            };
          }
        }
        break;
      }

      case 'snap': {
        if (this.coopRole === 'guest') {
          const snap = msg.snap;
          this.coopLatestSnap = snap;
          this.ui.lanWaitingHostText = snap.waitingText;
          if (this.level) {
            this.level.coopWaitingBanner = snap.waitingText;
          }

          if (snap.screen === 'VICTORY') {
            if (this.run) {
              this.run.diamonds = snap.diamonds;
              this.run.totalKills = snap.totalKills;
              this.ui.trueVictory = this.run.sectorIndex >= 3;
            }
            if (this.screen !== 'VICTORY') {
              this.setScreen('VICTORY');
            }
          } else if (snap.screen === 'GAME_OVER') {
            if (this.run) {
              this.run.diamonds = snap.diamonds;
              this.run.totalKills = snap.totalKills;
            }
            if (this.screen !== 'GAME_OVER') {
              this.setScreen('GAME_OVER');
            }
          } else if (
            (this.screen === 'VICTORY' || this.screen === 'GAME_OVER') &&
            snap.screen === 'PLAYING' &&
            this.level &&
            this.player
          ) {
            this.setScreen('PLAYING');
          }
        }
        break;
      }

      case 'leave':
      case 'ping':
      case 'pong':
        break;
    }
  }

  private sendHostSnapshotNow(): void {
    if (this.coopRole !== 'host' || this.lanSession.status !== 'connected') return;
    const snapLevel = this.level ?? this.coopSnapshotLevel;
    const snapHostPlayer = this.player ?? this.coopSnapshotHostPlayer;
    if (!snapLevel || !snapHostPlayer || !this.run || !this.coopGuestPlayer || !this.coopGuestRun) {
      return;
    }
    const waitingText = this.getWaitingTextForScreen(this.screen);
    const snap = serializeWorldSnapshot(
      snapLevel,
      snapHostPlayer,
      this.run,
      this.coopGuestPlayer,
      this.coopGuestRun,
      this.screen,
      waitingText
    );
    this.lanSession.send({ t: 'snap', snap });
  }

  private createCoopBaseRun(
    characterId: CharacterId,
    difficulty: GameDifficulty,
    mapComplexity: MapComplexity,
    activeMutators: MutatorId[],
    chromaticSkin: boolean
  ): RunState {
    const char = getCharacter(characterId);
    const starterWeapon = createWeaponInstance(1, char.weaponId);
    const effectiveStats = getEffectiveCharacterStats(char, difficulty);
    const baseMods = createDefaultModifiers();
    baseMods.damageMult = effectiveStats.damageMult;
    baseMods.cooldownMult = effectiveStats.cooldownMult;
    baseMods.shieldRegenSpeedMult = effectiveStats.shieldRegenSpeedMult;
    const maxShield = activeMutators.includes('glass_cannon')
      ? Math.max(1, effectiveStats.maxShield - 2)
      : effectiveStats.maxShield;

    return {
      characterId: char.id,
      sectorIndex: 0,
      stageIndex: 0,
      stagesPerSector: STAGES_PER_SECTOR,
      mainSectors: 3,
      inVoidAbyss: false,
      hp: effectiveStats.maxHp,
      maxHp: effectiveStats.maxHp,
      shield: maxShield,
      maxShield,
      shieldRegenDelay: 0,
      shieldRegenAccum: 0,
      mp: effectiveStats.maxMp,
      maxMp: effectiveStats.maxMp,
      diamonds: 4,
      totalKills: 0,
      vampireCounter: 0,
      stagesCleared: 0,
      weapons: [starterWeapon],
      activeWeaponIdx: 0,
      nextWeaponUid: 2,
      relicCounts: {},
      relicOrder: [],
      mods: baseMods,
      shopRerollCost: 4,
      shopTalentRerollCost: 8,
      forgeGachaCount: 0,
      activeMutators: [...activeMutators],
      chromaticSkin,
      bossDamagedThisStage: false,
      usedNonMeleeThisRun: false,
      fusedWeaponThisRun: false,
      maxStyleRank: 'NONE',
      styleSTimeSec: 0,
      difficulty,
      mapComplexity,
      isTutorial: false,
      saveSlotIndex: undefined,
      runElapsedSec: 0,
    };
  }

  private startCoopHostRun(): void {
    const hostHero = this.ui.lanHostHero ?? 'flare';
    const guestHero = this.ui.lanGuestHero ?? 'zephyr';
    const hostChromatic = this.isHeroChromaticUnlocked(hostHero);
    const difficulty = this.ui.selectedDifficulty;
    const mapComplexity = this.ui.selectedMapComplexity;
    const activeMutators = this.ui.mutatorsEnabled ? [...(this.ui.activeMutators ?? [])] : [];

    this.coopRole = 'host';
    this.ui.lanRole = 'host';
    this.runSeed = Math.floor(Math.random() * 1_000_000_000) + 1;
    const stageSeed = getStageSeed(this.runSeed, 0, 0);

    this.run = this.createCoopBaseRun(
      hostHero,
      difficulty,
      mapComplexity,
      activeMutators,
      hostChromatic
    );
    this.coopGuestRun = createCoopGuestRun(this.run, guestHero, this.coopGuestChromatic);
    this.coopGuestInput = createEmptyGuestInput(0);
    this.lanSnapAccum = 0;

    this.level = null;
    this.player = null;
    this.activePoi = null;
    this.pendingAfterReward = 'NEXT_STAGE';
    this.pendingStageCarryStyleEnergy = 0;
    this.ui.lastStageSummary = null;
    this.ui.rewardChoices = [];
    this.ui.rewardTitle = undefined;
    this.ui.rewardSubtitle = undefined;
    this.ui.rewardFocusedIndex = null;
    this.ui.shopItems = [];
    this.ui.shopContext = 'poi';
    this.ui.sacrificeChoices = [];
    this.ui.forgeFeedback = null;
    this.ui.trueVictory = false;

    this.lanSession.send({
      t: 'start_run',
      runSeed: this.runSeed,
      stageSeed,
      hostHero,
      hostChromatic,
      guestHero,
      guestChromatic: this.coopGuestChromatic,
      difficulty,
      mapComplexity,
      activeMutators,
    });

    this.startStage(0, 0, stageSeed, undefined, false, false);
    this.sendHostSnapshotNow();
  }

  private startCoopGuestRun(msg: Extract<LanWireMessage, { t: 'start_run' }>): void {
    this.coopRole = 'guest';
    this.ui.lanRole = 'guest';
    this.runSeed = msg.runSeed;
    this.lanInputAccum = 0;
    this.lanInputSeq = 0;
    this.lanLastSentMoveDir = 0;
    this.lanLastSentFiring = false;
    this.coopLatestSnap = null;

    const hostRunStub = this.createCoopBaseRun(
      msg.hostHero,
      msg.difficulty,
      msg.mapComplexity,
      msg.activeMutators,
      Boolean(msg.hostChromatic)
    );
    const guestRun = createCoopGuestRun(hostRunStub, msg.guestHero, Boolean(msg.guestChromatic));

    const level = generateLevel(0, 0, msg.stageSeed, guestRun);
    scaleLevelForCoop2P(level);
    const hostPlayer = createInitialPlayer(level, hostRunStub);
    const guestPlayer = spawnCoopGuestPlayer(level, guestRun);
    this.coopHostPartnerView = buildCoopPartnerView(1, hostPlayer, hostRunStub);
    level.coopPartner = this.coopHostPartnerView;
    level.coopWaitingBanner = null;
    level.coopPingMs = this.lanSession.pingMs;

    this.run = guestRun;
    this.level = level;
    this.player = guestPlayer;
    this.activePoi = null;
    this.ui.trueVictory = false;
    this.ui.lanWaitingHostText = null;
    this.camera.x = guestPlayer.x;
    this.camera.y = guestPlayer.y;
    this.camera.zoom = this.computeTargetZoom(level, guestPlayer);
    this.setScreen('PLAYING');
  }

  private applyCoopGuestStageInit(msg: Extract<LanWireMessage, { t: 'stage_init' }>): void {
    const difficulty = this.run?.difficulty ?? this.ui.selectedDifficulty;
    const mapComplexity = this.run?.mapComplexity ?? this.ui.selectedMapComplexity;
    const activeMutators = this.run?.activeMutators ?? [];

    if (!this.run) {
      const hostStub = this.createCoopBaseRun(
        msg.hostHero,
        difficulty,
        mapComplexity,
        activeMutators,
        false
      );
      this.run = createCoopGuestRun(hostStub, msg.guestHero, false);
    }

    const guestRun = this.run;
    guestRun.characterId = msg.guestHero;
    guestRun.sectorIndex = msg.sectorIndex;
    guestRun.stageIndex = msg.stageIndex;
    guestRun.inVoidAbyss = msg.sectorIndex >= 3;
    guestRun.diamonds = msg.diamonds;
    guestRun.relicCounts = { ...msg.relicCounts };
    this.recomputeRunModifiersFromRelics(guestRun);
    guestRun.maxHp = msg.guestMaxHp;
    guestRun.hp = msg.guestHp;
    guestRun.maxShield = msg.guestMaxShield;
    guestRun.shield = msg.guestShield;
    guestRun.weapons =
      msg.guestWeapons.length > 0
        ? msg.guestWeapons.map((w) => ({ ...w, mods: [...w.mods] }))
        : guestRun.weapons;
    guestRun.activeWeaponIdx = clamp(
      msg.guestActiveWeaponIdx,
      0,
      Math.max(0, guestRun.weapons.length - 1)
    );

    const hostRunStub = this.createCoopBaseRun(
      msg.hostHero,
      difficulty,
      mapComplexity,
      activeMutators,
      Boolean(this.coopHostPartnerView?.chromaticSkin)
    );
    hostRunStub.hp = msg.hostHp;
    hostRunStub.maxHp = msg.hostMaxHp;
    hostRunStub.shield = msg.hostShield;
    hostRunStub.maxShield = msg.hostMaxShield;
    hostRunStub.diamonds = msg.diamonds;
    hostRunStub.relicCounts = { ...msg.relicCounts };

    const level = generateLevel(
      msg.sectorIndex,
      msg.stageIndex,
      msg.seed,
      guestRun,
      msg.forcedBossId
    );
    scaleLevelForCoop2P(level);
    const hostPlayer = createInitialPlayer(level, hostRunStub);
    const guestPlayer = spawnCoopGuestPlayer(level, guestRun);
    this.coopHostPartnerView = buildCoopPartnerView(1, hostPlayer, hostRunStub);
    level.coopPartner = this.coopHostPartnerView;
    level.coopWaitingBanner = null;
    level.coopPingMs = this.lanSession.pingMs;

    this.level = level;
    this.player = guestPlayer;
    this.coopLatestSnap = null;
    this.ui.lanWaitingHostText = null;
    this.camera.x = guestPlayer.x;
    this.camera.y = guestPlayer.y;
    this.camera.zoom = this.computeTargetZoom(level, guestPlayer);
    this.setScreen('PLAYING');
  }

  private updateGuestLocalProximityPrompts(level: LevelState, player: PlayerState): void {
    // Dropped weapon prompt
    let closestDrop: DroppedWeapon | null = null;
    let closestDropDist = 58;
    for (const dw of level.droppedWeapons) {
      dw.bobPhase += 0.05;
      const d = Math.hypot(player.x - dw.x, player.y - dw.y);
      if (d <= closestDropDist) {
        closestDropDist = d;
        closestDrop = dw;
      }
    }
    level.nearbyWeapon = player.eaten || player.downed ? null : closestDrop;

    // POI prompt
    let closestPoi: StagePoi | null = null;
    let closestPoiDist = 68;
    for (const poi of level.pois) {
      if (
        poi.kind === 'shop' ||
        poi.kind === 'forge' ||
        (poi.kind === 'sacrifice' && !poi.used) ||
        (poi.kind === 'bounty' && !poi.used) ||
        (poi.kind === 'vault' && !poi.used)
      ) {
        const d = Math.hypot(player.x - poi.x, player.y - poi.y);
        if (d < closestPoiDist) {
          closestPoiDist = d;
          closestPoi = poi;
        }
      }
    }
    level.nearbyPoi = player.eaten || player.downed ? null : closestPoi;

    // Wormhole portal prompt
    let closestPortal: WormholePortal | null = null;
    let closestPortalDist = Infinity;
    if (!player.eaten && !player.downed && player.portalCooldown <= 0) {
      for (const portal of level.portals) {
        const d = Math.hypot(player.x - portal.x, player.y - portal.y);
        if (d <= portal.radius + player.radius + 26 && d < closestPortalDist) {
          closestPortalDist = d;
          closestPortal = portal;
        }
      }
    }
    level.nearbyPortal = closestPortal;

    // Monster feed prompt
    const m = level.monster;
    const feedRadius =
      m.isBoss && m.bossFreeFloat
        ? Math.max(m.radius + 66, m.radius + player.radius + 54)
        : m.radius + 66;
    level.nearbyMonsterFeed =
      !m.fed &&
      m.vulnerable &&
      !player.eaten &&
      !player.downed &&
      Math.hypot(player.x - m.x, player.y - m.y) < feedRadius;
  }

  private updatePlayingAsCoopGuest(dt: number): void {
    const level = this.level;
    const player = this.player;
    const run = this.run;
    if (!level || !player || !run || !this.coopHostPartnerView) return;

    // 1. Read Guest's own keyboard / multi-touch controls
    const left = this.keys.has('KeyA') || this.keys.has('ArrowLeft');
    const right = this.keys.has('KeyD') || this.keys.has('ArrowRight');
    const moveDir =
      this.touchMoveDir !== 0 ? this.touchMoveDir : (right ? 1 : 0) - (left ? 1 : 0);

    const jumpPressed = this.jumpJustPressed;
    const jumpHeld = this.isJumpDown() || this.touchJumpHeld;
    const dashPressed = this.dashJustPressed;
    const skillPressed = this.tacticalJustPressed;
    let swapPressed = this.swapWeaponJustPressed;
    const interactPressed = this.pickupJustPressed;
    const wantSelectSlot = this.pendingSelectWeaponSlot;
    if (
      wantSelectSlot !== null &&
      wantSelectSlot < run.weapons.length &&
      wantSelectSlot !== run.activeWeaponIdx
    ) {
      swapPressed = true;
    }
    if (
      this.touchFireHeld &&
      this.touchFireWeaponSlot !== null &&
      this.touchFireWeaponSlot < run.weapons.length &&
      run.activeWeaponIdx !== this.touchFireWeaponSlot
    ) {
      swapPressed = true;
    }
    const firing =
      this.mouseLeftDown ||
      this.keys.has('KeyJ') ||
      this.keys.has('KeyZ') ||
      this.touchFireHeld;
    this.clearTransientInputs();

    const hasUrgent =
      jumpPressed ||
      dashPressed ||
      skillPressed ||
      swapPressed ||
      interactPressed ||
      moveDir !== this.lanLastSentMoveDir ||
      firing !== this.lanLastSentFiring;

    // 2. Send Guest input to Host at 30Hz (and immediately on urgent actions)
    this.lanInputAccum += dt;
    if (this.lanSession.status === 'connected' && (hasUrgent || this.lanInputAccum >= 1 / 30)) {
      this.lanInputAccum = 0;
      this.lanLastSentMoveDir = moveDir;
      this.lanLastSentFiring = firing;
      const input: CoopGuestInput = {
        seq: ++this.lanInputSeq,
        moveDir,
        aimX: 0,
        aimY: 0,
        aimIsDir: false,
        aimActive: false,
        firing,
        jumpPressed,
        jumpHeld,
        dashPressed,
        skillPressed,
        swapPressed,
        interactPressed,
      };
      this.lanSession.send({ t: 'input', input });
    }

    // 3. Apply latest authoritative Host snapshot with smooth interpolation
    if (this.coopLatestSnap) {
      applyWorldSnapshotToGuest(
        level,
        player,
        run,
        this.coopHostPartnerView,
        this.coopLatestSnap,
        dt
      );
      level.coopPartner = this.coopHostPartnerView;
    }
    level.coopPingMs = this.lanSession.pingMs;
    level.lockTarget = player.downed ? null : findLockTarget(level, player, run);
    this.updateGuestLocalProximityPrompts(level, player);

    // 4. Tick local banners, shake & transient VFX on Guest
    if (level.shakeTime > 0) {
      level.shakeTime = Math.max(0, level.shakeTime - dt);
      if (level.shakeTime === 0) level.shakeIntensity = 0;
    }
    if (level.stageBannerTimer > 0) {
      level.stageBannerTimer = Math.max(0, level.stageBannerTimer - dt);
    }
    if (level.eventBannerTimer && level.eventBannerTimer > 0) {
      level.eventBannerTimer = Math.max(0, level.eventBannerTimer - dt);
      if (level.eventBannerTimer <= 0) {
        level.eventBannerText = null;
        level.eventBannerSub = null;
      }
    }
    for (let i = level.particles.length - 1; i >= 0; i--) {
      const pt = level.particles[i];
      pt.life -= dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vx *= Math.pow(0.18, dt);
      pt.vy *= Math.pow(0.18, dt);
      pt.rotation += pt.vRot * dt;
      if (pt.life <= 0) level.particles.splice(i, 1);
    }
    for (let i = level.floatingTexts.length - 1; i >= 0; i--) {
      const ft = level.floatingTexts[i];
      ft.life -= dt;
      ft.y += ft.vy * dt;
      if (ft.life <= 0) level.floatingTexts.splice(i, 1);
    }
    for (let i = level.slashes.length - 1; i >= 0; i--) {
      const s = level.slashes[i];
      s.timer -= dt;
      if (s.timer <= 0) level.slashes.splice(i, 1);
    }
    for (let i = level.laserRays.length - 1; i >= 0; i--) {
      level.laserRays[i].timer -= dt;
      if (level.laserRays[i].timer <= 0) level.laserRays.splice(i, 1);
    }
    for (let i = level.meleeSwings.length - 1; i >= 0; i--) {
      level.meleeSwings[i].timer -= dt;
      if (level.meleeSwings[i].timer <= 0) level.meleeSwings.splice(i, 1);
    }
    for (let i = level.lightnings.length - 1; i >= 0; i--) {
      level.lightnings[i].timer -= dt;
      if (level.lightnings[i].timer <= 0) level.lightnings.splice(i, 1);
    }

    // 5. Independent camera tracking Guest (true 自由分兵!)
    this.updateCamera(level, player, dt);
  }

  // ==========================================================================
  // Virtual Multi-Touch Input API
  // ==========================================================================

  public setTouchControlsActive(active: boolean): void {
    this.touchControlsEnabled = active;
    if (!active) {
      this.clearTouchHeldInputs();
    }
  }

  public setTouchMoveDir(dir: -1 | 0 | 1): void {
    if (dir !== 0) {
      sfx.unlock();
    }
    this.touchMoveDir = dir;
  }

  public setTouchJump(down: boolean): void {
    if (down) {
      sfx.unlock();
      if (!this.touchJumpHeld) {
        this.touchJumpHeld = true;
        this.jumpJustPressed = true;
      }
    } else if (this.touchJumpHeld) {
      this.touchJumpHeld = false;
      this.jumpJustReleased = true;
    }
  }

  public setTouchFire(down: boolean): void {
    if (down) {
      sfx.unlock();
    } else {
      this.touchFireWeaponSlot = null;
    }
    this.touchFireHeld = down;
  }

  public setTouchWeaponFire(slot: 0 | 1, down: boolean): void {
    if (down) {
      sfx.unlock();
      if (!this.run || slot >= this.run.weapons.length) {
        return;
      }
      this.touchFireWeaponSlot = slot;
      this.touchFireHeld = true;
      this.pendingSelectWeaponSlot = slot;
    } else if (this.touchFireWeaponSlot === slot) {
      this.touchFireHeld = false;
      this.touchFireWeaponSlot = null;
    }
  }

  public triggerTouchDash(): void {
    sfx.unlock();
    if (this.screen === 'PLAYING') {
      this.dashJustPressed = true;
    }
  }

  public triggerTouchSkill(): void {
    sfx.unlock();
    this.tacticalJustPressed = true;
  }

  public triggerTouchSwap(): void {
    sfx.unlock();
    this.swapWeaponJustPressed = true;
  }

  public triggerTouchPickup(): void {
    sfx.unlock();
    this.pickupJustPressed = true;
  }

  public triggerTouchPause(): void {
    sfx.unlock();
    if (this.screen === 'PLAYING') {
      this.mouseLeftDown = false;
      this.clearTouchHeldInputs();
      this.clearTransientInputs();
      sfx.uiMove();
      this.setScreen('PAUSED');
    } else if (this.screen === 'PAUSED') {
      sfx.uiMove();
      this.setScreen('PLAYING');
    }
  }

  public getTouchHudState(): {
    screen: GameScreen;
    visible: boolean;
    inPlaying: boolean;
    tacticalCd: number;
    tacticalMaxCd: number;
    dashCooldown: number;
    dashMaxCooldown: number;
    hasTwoWeapons: boolean;
    hasSecondWeapon: boolean;
    activeWeaponIdx: number;
    activeWeaponId: WeaponId | null;
    otherWeaponId: WeaponId | null;
    otherWeaponRarity: WeaponRarity | null;
    weapon0Id: WeaponId | null;
    weapon0Rarity: WeaponRarity | null;
    weapon1Id: WeaponId | null;
    weapon1Rarity: WeaponRarity | null;
    hasNearbyWeapon: boolean;
    hasNearbyInteractable: boolean;
    interactLabel: string;
    interactKind: 'feed' | 'shop' | 'sacrifice' | 'portal' | 'pickup';
    accentColor: string;
  } {
    const poi = this.level?.nearbyPoi ?? null;
    const hasInteractivePoi = Boolean(
      poi &&
        (poi.kind === 'shop' ||
          poi.kind === 'forge' ||
          (poi.kind === 'sacrifice' && !poi.used) ||
          (poi.kind === 'bounty' && !poi.used) ||
          (poi.kind === 'vault' && !poi.used))
    );
    const hasMonsterFeed = Boolean(this.level?.nearbyMonsterFeed);
    const hasPortal = Boolean(this.level?.nearbyPortal);
    const hasNearby = Boolean(
      this.level && (hasMonsterFeed || hasInteractivePoi || hasPortal || this.level.nearbyWeapon)
    );
    const interactLabel = hasMonsterFeed
      ? '喂食'
      : poi?.kind === 'shop'
        ? '商店'
        : poi?.kind === 'forge'
          ? poi.forgeMode === 'fuse'
            ? '融合'
            : poi.forgeMode === 'dismantle'
              ? '拆解'
              : '重铸'
          : poi?.kind === 'sacrifice' && !poi.used
            ? '献祭'
            : poi?.kind === 'bounty' && !poi.used
              ? '悬赏'
              : poi?.kind === 'vault' && !poi.used
                ? '密库'
                : hasPortal
                  ? '传送'
                  : '拾取';
    const hasSecondWeapon = Boolean(this.run && this.run.weapons.length >= 2);
    const otherIdx =
      this.run && this.run.weapons.length >= 2
        ? (this.run.activeWeaponIdx + 1) % this.run.weapons.length
        : -1;
    const otherWeapon = otherIdx >= 0 && this.run ? this.run.weapons[otherIdx] : null;
    const activeWeapon = this.run
      ? (this.run.weapons[this.run.activeWeaponIdx] ?? this.run.weapons[0] ?? null)
      : null;
    const interactKind: 'feed' | 'shop' | 'sacrifice' | 'portal' | 'pickup' = hasMonsterFeed
      ? 'feed'
      : poi?.kind === 'shop' || poi?.kind === 'forge'
        ? 'shop'
        : (poi?.kind === 'sacrifice' || poi?.kind === 'bounty') && !poi.used
          ? 'sacrifice'
          : hasPortal
            ? 'portal'
            : 'pickup';
    const activePlay =
      this.screen === 'PLAYING' && !this.isLayoutEditorOpen && !this.ui.minimapExpanded;
    return {
      screen: this.screen,
      visible: activePlay,
      inPlaying: activePlay,
      tacticalCd: this.player?.tacticalCooldown ?? 0,
      tacticalMaxCd: this.player?.tacticalMaxCooldown ?? 1,
      dashCooldown: this.player?.dashCooldown ?? 0,
      dashMaxCooldown: this.player?.dashMaxCooldown ?? 1.1,
      hasTwoWeapons: hasSecondWeapon,
      hasSecondWeapon,
      activeWeaponIdx: this.run?.activeWeaponIdx ?? 0,
      activeWeaponId: activeWeapon?.weaponId ?? null,
      otherWeaponId: otherWeapon?.weaponId ?? null,
      otherWeaponRarity: otherWeapon?.rarity ?? null,
      weapon0Id: this.run?.weapons[0]?.weaponId ?? null,
      weapon0Rarity: this.run?.weapons[0]?.rarity ?? null,
      weapon1Id: this.run?.weapons[1]?.weaponId ?? null,
      weapon1Rarity: this.run?.weapons[1]?.rarity ?? null,
      hasNearbyWeapon: hasNearby,
      hasNearbyInteractable: hasNearby,
      interactLabel,
      interactKind,
      accentColor: this.run
        ? getCharacter(this.run.characterId).accentColor
        : '#5cf2ff',
    };
  }
}
