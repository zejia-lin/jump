import { sfx } from './audio';
import {
  findLockTarget,
  fireWeapon,
  handlePlayerJump,
  handlePlayerLandNewPlanet,
  pickupOrSwapDroppedWeapon,
  swapActiveWeapon,
  triggerAegisEmp,
  triggerChronoFold,
  triggerTacticalSkill,
  updateCombatAndWorld,
} from './combat';
import { CHARACTERS, getCharacter } from './data/characters';
import {
  createDefaultModifiers,
  getRelicById,
  rollRelicChoices,
} from './data/relics';
import {
  ALL_STAR_CORE_MOD_IDS,
  getWeaponDef,
  getWeaponSellPrice,
  RARITY_META,
  rollWeaponInstance,
  STAR_CORE_MODS,
} from './data/weapons';
import { generateLevel } from './levelGen';
import { generateSectorMap, getSelectableNodeIds } from './mapGen';
import { clamp, lerp, pointOnPlanetAtAngle } from './math';
import {
  addFloatingText,
  createInitialPlayer,
  findPlanetById,
  type MovementInput,
  type PhysicsHooks,
  selectGravityPlanet,
  spawnParticles,
  updatePlanets,
  updatePlayerPhysics,
} from './physics';
import { type CameraState, renderWorld } from './renderer';
import type {
  CharacterId,
  GameScreen,
  LevelState,
  MapNode,
  MapNodeKind,
  PlayerState,
  RunState,
  ShopItem,
  StarCoreModId,
  WeaponId,
  WeaponInstance,
  WeaponRarity,
} from './types';
import {
  type ClickRect,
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
  private activeMapNode: MapNode | null = null;
  private lastStageAttempt: {
    sectorIndex: number;
    nodeKind: MapNodeKind;
    seed: number;
    entryDiamonds: number;
  } | null = null;
  private runSeed = 1;

  private readonly camera: CameraState = { x: 0, y: 0, zoom: 1 };
  private readonly ui: UiState;

  // Dual Input State (Mouse+Keyboard & Pure Keyboard)
  private readonly keys = new Set<string>();
  private mouseLeftDown = false;
  private jumpJustPressed = false;
  private jumpJustReleased = false;
  private tacticalJustPressed = false;
  private swapWeaponJustPressed = false;
  private pickupJustPressed = false;

  // Virtual Multi-Touch Input State
  private touchMoveDir: -1 | 0 | 1 = 0;
  private touchJumpHeld = false;
  private touchFireHeld = false;
  private touchControlsEnabled = false;

  // Developer Cheat Mode State
  private devGodMode = false;
  private devInfiniteMp = false;
  private devDropId = 900_000;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Failed to acquire 2D rendering context');
    }
    this.ctx = ctx;

    const record = this.loadBestRecord();
    this.ui = {
      selectedIndex: 0,
      hoveredId: null,
      clickRects: [],
      rewardChoices: [],
      shopItems: [],
      lastStageSummary: null,
      muted: sfx.isMuted(),
      bestSector: record.bestSector,
      bestStages: record.bestStages,
      trueVictory: false,
    };

    this.handleResize();
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown, { passive: false });
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('pointerup', this.handlePointerUp);
    window.addEventListener('blur', this.handleBlur);
    this.canvas.addEventListener('pointerdown', this.handlePointerDown);
    this.canvas.addEventListener('pointermove', this.handlePointerMove);
    this.canvas.addEventListener('contextmenu', this.handleContextMenu);
    this.canvas.addEventListener('auxclick', this.handleAuxClick);
  }

  public start(): void {
    if (this.rafId !== null) return;
    this.lastTime = performance.now();
    this.rafId = requestAnimationFrame(this.loop);
  }

  public destroy(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('pointerup', this.handlePointerUp);
    window.removeEventListener('blur', this.handleBlur);
    this.canvas.removeEventListener('pointerdown', this.handlePointerDown);
    this.canvas.removeEventListener('pointermove', this.handlePointerMove);
    this.canvas.removeEventListener('contextmenu', this.handleContextMenu);
    this.canvas.removeEventListener('auxclick', this.handleAuxClick);
  }

  private readonly handleResize = (): void => {
    this.width = Math.max(320, this.canvas.clientWidth || window.innerWidth);
    this.height = Math.max(240, this.canvas.clientHeight || window.innerHeight);
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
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

  private hitTestClickRect(x: number, y: number): ClickRect | null {
    for (let i = this.ui.clickRects.length - 1; i >= 0; i--) {
      const r = this.ui.clickRects[i];
      if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) {
        return r;
      }
    }
    return null;
  }

  private readonly handlePointerMove = (e: PointerEvent): void => {
    if (this.screen === 'PLAYING') {
      if (this.ui.hoveredId !== null) {
        this.ui.hoveredId = null;
        this.canvas.style.cursor = 'default';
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

  private syncSelectionFromHover(id: string): void {
    if (this.screen === 'CHAR_SELECT' && id.startsWith('char:')) {
      const idx = Number(id.slice(5));
      if (Number.isInteger(idx) && idx >= 0 && idx < CHARACTERS.length) {
        this.ui.selectedIndex = idx;
      }
    } else if (this.screen === 'MAP' && id.startsWith('map_node:') && this.run) {
      const nodeId = id.slice(9);
      const selectable = getSelectableNodeIds(this.run.sectorMap);
      const idx = selectable.indexOf(nodeId);
      if (idx >= 0) this.ui.selectedIndex = idx;
    } else if (this.screen === 'REWARD' && id.startsWith('reward:')) {
      const idx = Number(id.slice(7));
      if (Number.isInteger(idx) && idx >= 0 && idx < this.ui.rewardChoices.length) {
        this.ui.selectedIndex = idx;
      }
    } else if (this.screen === 'SHOP') {
      if (id.startsWith('shop_item:')) {
        const idx = Number(id.slice(10));
        if (Number.isInteger(idx) && idx >= 0 && idx < this.ui.shopItems.length) {
          this.ui.selectedIndex = idx;
        }
      } else if (id === 'shop_action:sell') {
        this.ui.selectedIndex = this.ui.shopItems.length;
      } else if (id === 'shop_action:reroll') {
        this.ui.selectedIndex = this.ui.shopItems.length + 1;
      } else if (id === 'shop_action:leave') {
        this.ui.selectedIndex = this.ui.shopItems.length + 2;
      }
    } else if (this.screen === 'SECTOR3_CHOICE') {
      if (id === 'sector3:victory') this.ui.selectedIndex = 0;
      else if (id === 'sector3:abyss') this.ui.selectedIndex = 1;
    } else if (this.screen === 'PAUSED') {
      if (id === 'pause:resume') this.ui.selectedIndex = 0;
      else if (id === 'pause:map') this.ui.selectedIndex = 1;
      else if (id === 'pause:abandon') this.ui.selectedIndex = 2;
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

    if (this.screen === 'PLAYING') {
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
    if (e.button === 0) {
      this.mouseLeftDown = false;
    }
  };

  private readonly handleBlur = (): void => {
    this.keys.clear();
    this.mouseLeftDown = false;
    this.clearTouchHeldInputs();
    this.clearTransientInputs();
  };

  private clearTouchHeldInputs(): void {
    this.touchMoveDir = 0;
    this.touchJumpHeld = false;
    this.touchFireHeld = false;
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
    this.tacticalJustPressed = false;
    this.swapWeaponJustPressed = false;
    this.pickupJustPressed = false;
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
          this.setScreen('PAUSED');
          return;
        }
        if (this.isJumpKey(e.code)) {
          this.jumpJustPressed = true;
        } else if (e.code === 'KeyK' || e.code === 'KeyX') {
          this.tacticalJustPressed = true;
        } else if (
          e.code === 'ShiftLeft' ||
          e.code === 'ShiftRight' ||
          e.code === 'KeyQ' ||
          e.code === 'Tab'
        ) {
          this.swapWeaponJustPressed = true;
        } else if (e.code === 'KeyE' || e.code === 'KeyF') {
          this.pickupJustPressed = true;
        }
      }
      return;
    }

    // Menu & Shop keyboard controls
    if (e.repeat) return;

    // Quick swap active weapon inside SHOP!
    if (
      this.screen === 'SHOP' &&
      (e.code === 'ShiftLeft' ||
        e.code === 'ShiftRight' ||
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
    if (this.isTypingInFormControl(e.target)) {
      this.keys.delete(e.code);
      return;
    }
    const wasJump = this.isJumpKey(e.code);
    this.keys.delete(e.code);
    if (this.screen === 'PLAYING' && wasJump && !this.isJumpDown() && !this.touchJumpHeld) {
      this.jumpJustReleased = true;
    }
  };

  private handleClickRect(id: string): void {
    if (id === 'global:mute') {
      this.ui.muted = sfx.toggleMute();
      return;
    }

    switch (this.screen) {
      case 'TITLE': {
        if (id === 'title:start') {
          sfx.uiConfirm();
          this.setScreen('CHAR_SELECT');
        }
        break;
      }

      case 'CHAR_SELECT': {
        if (id === 'char:back') {
          this.handleMenuBack();
        } else if (id === 'char:confirm') {
          this.confirmMenuSelection();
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

      case 'MAP': {
        if (!this.run) return;
        if (id === 'map:enter') {
          this.confirmMenuSelection();
        } else if (id.startsWith('map_node:')) {
          const nodeId = id.slice(9);
          const selectable = getSelectableNodeIds(this.run.sectorMap);
          const idx = selectable.indexOf(nodeId);
          if (idx >= 0) {
            this.ui.selectedIndex = idx;
            const node = this.run.sectorMap.nodes.find((n) => n.id === nodeId);
            if (node) {
              sfx.uiConfirm();
              this.enterMapNode(node);
            }
          }
        }
        break;
      }

      case 'REWARD': {
        if (id === 'reward:skip') {
          sfx.uiConfirm();
          this.setScreen('MAP');
        } else if (id.startsWith('reward:')) {
          const idx = Number(id.slice(7));
          if (Number.isInteger(idx) && idx >= 0 && idx < this.ui.rewardChoices.length) {
            this.ui.selectedIndex = idx;
            this.confirmMenuSelection();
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
        } else if (id.startsWith('shop_item:')) {
          const idx = Number(id.slice(10));
          if (Number.isInteger(idx) && idx >= 0 && idx < this.ui.shopItems.length) {
            this.ui.selectedIndex = idx;
            this.purchaseShopItem(idx);
          }
        } else if (id === 'shop_action:sell') {
          this.sellActiveWeapon();
        } else if (id === 'shop_action:reroll') {
          this.rerollShop();
        } else if (id === 'shop_action:leave') {
          sfx.uiConfirm();
          this.setScreen('MAP');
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
        if (id === 'pause:resume') {
          this.ui.selectedIndex = 0;
          this.confirmMenuSelection();
        } else if (id === 'pause:map') {
          this.ui.selectedIndex = 1;
          this.confirmMenuSelection();
        } else if (id === 'pause:abandon') {
          this.ui.selectedIndex = 2;
          this.confirmMenuSelection();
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
        return 1;
      case 'CHAR_SELECT':
        return CHARACTERS.length;
      case 'MAP':
        return this.run ? getSelectableNodeIds(this.run.sectorMap).length : 0;
      case 'REWARD':
        return Math.max(1, this.ui.rewardChoices.length);
      case 'SHOP':
        return this.ui.shopItems.length + 3; // Sell, Reroll, Leave
      case 'SECTOR3_CHOICE':
        return 2;
      case 'PAUSED':
        return 3;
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
    if (count <= 1) return;
    this.ui.selectedIndex = (this.ui.selectedIndex + delta + count) % count;
    sfx.uiMove();
  }

  private handleMenuBack(): void {
    if (this.screen === 'PAUSED') {
      sfx.uiMove();
      this.setScreen('PLAYING');
    } else if (this.screen === 'CHAR_SELECT') {
      sfx.uiMove();
      this.setScreen('TITLE');
    } else if (this.screen === 'SHOP') {
      sfx.uiConfirm();
      this.setScreen('MAP');
    } else if (this.screen === 'VICTORY' || this.screen === 'GAME_OVER') {
      sfx.uiMove();
      this.resetRunToTitle();
    }
  }

  private resetRunToTitle(): void {
    this.run = null;
    this.level = null;
    this.player = null;
    this.activeMapNode = null;
    this.lastStageAttempt = null;
    this.ui.lastStageSummary = null;
    this.ui.rewardChoices = [];
    this.ui.shopItems = [];
    this.ui.trueVictory = false;
    this.setScreen('TITLE');
  }

  private confirmMenuSelection(): void {
    switch (this.screen) {
      case 'TITLE': {
        sfx.uiConfirm();
        this.setScreen('CHAR_SELECT');
        break;
      }

      case 'CHAR_SELECT': {
        const char = CHARACTERS[this.ui.selectedIndex] ?? CHARACTERS[0];
        sfx.uiConfirm();
        this.startNewRun(char.id);
        break;
      }

      case 'MAP': {
        if (!this.run) return;
        const selectableIds = getSelectableNodeIds(this.run.sectorMap);
        if (selectableIds.length === 0) return;
        const idx = clamp(this.ui.selectedIndex, 0, selectableIds.length - 1);
        const targetId = selectableIds[idx];
        const node = this.run.sectorMap.nodes.find((n) => n.id === targetId);
        if (!node) return;
        sfx.uiConfirm();
        this.enterMapNode(node);
        break;
      }

      case 'REWARD': {
        if (!this.run) return;
        if (this.ui.rewardChoices.length === 0) {
          sfx.uiConfirm();
          this.setScreen('MAP');
          return;
        }
        const idx = clamp(this.ui.selectedIndex, 0, this.ui.rewardChoices.length - 1);
        const relic = this.ui.rewardChoices[idx];
        relic.apply(this.run);
        this.run.relicCounts[relic.id] = (this.run.relicCounts[relic.id] ?? 0) + 1;
        this.ui.rewardChoices = [];
        sfx.uiConfirm();
        this.setScreen('MAP');
        break;
      }

      case 'SHOP': {
        if (!this.run) return;
        const n = this.ui.shopItems.length;
        if (this.ui.selectedIndex < n) {
          this.purchaseShopItem(this.ui.selectedIndex);
        } else if (this.ui.selectedIndex === n) {
          this.sellActiveWeapon();
        } else if (this.ui.selectedIndex === n + 1) {
          this.rerollShop();
        } else {
          sfx.uiConfirm();
          this.setScreen('MAP');
        }
        break;
      }

      case 'SECTOR3_CHOICE': {
        if (!this.run) return;
        sfx.uiConfirm();
        if (this.ui.selectedIndex === 0) {
          // Main Story Victory
          this.ui.trueVictory = false;
          this.saveBestRecord(this.run);
          this.setScreen('VICTORY');
        } else {
          // Enter Sector 4 Bonus Void Abyss!
          this.run.hp = Math.min(this.run.maxHp, this.run.hp + 3);
          this.run.shield = this.run.maxShield;
          this.run.mp = this.run.maxMp;
          this.run.sectorIndex = 3;
          this.run.inVoidAbyss = true;
          this.run.sectorMap = generateSectorMap(3, this.runSeed);
          this.saveBestRecord(this.run);
          this.ui.rewardChoices = rollRelicChoices(this.run, 3, 0.95);
          this.setScreen(this.ui.rewardChoices.length > 0 ? 'REWARD' : 'MAP');
        }
        break;
      }

      case 'PAUSED': {
        if (this.ui.selectedIndex === 0) {
          sfx.uiConfirm();
          this.setScreen('PLAYING');
        } else if (this.ui.selectedIndex === 1) {
          // Return to Star Map safely without skipping/soft-locking the current node
          sfx.uiMove();
          this.level = null;
          this.player = null;
          this.activeMapNode = null;
          this.setScreen(this.run ? 'MAP' : 'TITLE');
        } else {
          // Abandon run
          sfx.hurt();
          this.resetRunToTitle();
        }
        break;
      }

      case 'VICTORY': {
        sfx.uiConfirm();
        if (this.ui.selectedIndex === 1) {
          this.resetRunToTitle();
        } else {
          this.run = null;
          this.level = null;
          this.player = null;
          this.activeMapNode = null;
          this.lastStageAttempt = null;
          this.ui.lastStageSummary = null;
          this.ui.rewardChoices = [];
          this.ui.shopItems = [];
          this.ui.trueVictory = false;
          this.setScreen('CHAR_SELECT');
        }
        break;
      }

      case 'GAME_OVER': {
        sfx.uiConfirm();
        if (this.ui.selectedIndex === 0) {
          this.retryCurrentStage();
        } else if (this.ui.selectedIndex === 2) {
          this.resetRunToTitle();
        } else {
          this.run = null;
          this.level = null;
          this.player = null;
          this.activeMapNode = null;
          this.lastStageAttempt = null;
          this.ui.lastStageSummary = null;
          this.ui.rewardChoices = [];
          this.ui.shopItems = [];
          this.ui.trueVictory = false;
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
    this.canvas.style.cursor = 'default';
    this.clearTransientInputs();
    if (screen !== 'PLAYING') {
      this.mouseLeftDown = false;
      this.clearTouchHeldInputs();
    }
  }

  private startNewRun(characterId: RunState['characterId']): void {
    const char = CHARACTERS.find((c) => c.id === characterId) ?? CHARACTERS[0];
    this.runSeed = Math.floor(Math.random() * 1_000_000_000) + 1;

    const starterWeapon: WeaponInstance = {
      uid: 1,
      weaponId: char.weaponId,
      rarity: 'common',
      mods: [],
    };

    this.run = {
      characterId: char.id,
      sectorIndex: 0,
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
      diamonds: 8,
      totalKills: 0,
      vampireCounter: 0,
      stagesCleared: 0,
      weapons: [starterWeapon],
      activeWeaponIdx: 0,
      nextWeaponUid: 2,
      relicCounts: {},
      mods: createDefaultModifiers(),
      sectorMap: generateSectorMap(0, this.runSeed),
      shopRerollCost: 6,
    };

    this.level = null;
    this.player = null;
    this.activeMapNode = null;
    this.ui.lastStageSummary = null;
    this.ui.rewardChoices = [];
    this.ui.shopItems = [];
    this.ui.trueVictory = false;
    this.setScreen('MAP');
  }

  private enterMapNode(node: MapNode): void {
    if (!this.run) return;

    if (node.kind === 'shop') {
      this.run.sectorMap.currentNodeId = node.id;
      node.cleared = true;
      this.activeMapNode = null;
      this.run.shopRerollCost = 6 + this.run.sectorIndex * 2;
      this.ui.shopItems = this.generateShopItems(this.run);
      this.setScreen('SHOP');
      return;
    }

    this.activeMapNode = node;
    this.lastStageAttempt = {
      sectorIndex: this.run.sectorIndex,
      nodeKind: node.kind,
      seed: node.seed,
      entryDiamonds: this.run.diamonds,
    };
    const level = generateLevel(this.run.sectorIndex, node.kind, node.seed, this.run);

    // Refill shield on stage entry
    this.run.shield = this.run.maxShield;
    this.run.shieldRegenDelay = 0;
    this.run.shieldRegenAccum = 0;

    const player = createInitialPlayer(level, this.run);
    level.lockTarget = findLockTarget(level, player, this.run);

    this.level = level;
    this.player = player;
    this.camera.x = player.x;
    this.camera.y = player.y;
    this.camera.zoom = this.computeTargetZoom(level, player);
    this.setScreen('PLAYING');
  }

  private retryCurrentStage(): void {
    if (!this.run || !this.lastStageAttempt) {
      this.setScreen('CHAR_SELECT');
      return;
    }
    const run = this.run;
    const attempt = this.lastStageAttempt;

    // Restore full vitals & revert stage-entry gold to keep retries clean and fair
    run.hp = run.maxHp;
    run.shield = run.maxShield;
    run.mp = run.maxMp;
    run.shieldRegenDelay = 0;
    run.shieldRegenAccum = 0;
    run.diamonds = Math.min(run.diamonds, attempt.entryDiamonds);

    const level = generateLevel(attempt.sectorIndex, attempt.nodeKind, attempt.seed, run);
    const player = createInitialPlayer(level, run);
    level.lockTarget = findLockTarget(level, player, run);

    this.keys.clear();
    this.mouseLeftDown = false;
    this.clearTransientInputs();
    this.level = level;
    this.player = player;
    this.camera.x = player.x;
    this.camera.y = player.y;
    this.camera.zoom = this.computeTargetZoom(level, player);
    this.setScreen('PLAYING');
  }

  // ==========================================================================
  // Interstellar Shop Logic (Fixed-Rarity Weapons + Star Core Modding)
  // ==========================================================================

  private swapShopActiveWeapon(): void {
    if (!this.run || this.run.weapons.length <= 1) {
      sfx.uiMove();
      return;
    }
    this.run.activeWeaponIdx = (this.run.activeWeaponIdx + 1) % this.run.weapons.length;
    sfx.weaponSwap();
  }

  private generateShopItems(run: RunState): ShopItem[] {
    const items: ShopItem[] = [];
    const ownedWeaponIds = run.weapons.map((w) => w.weaponId);

    // 1. Weapons Shelf (2 weapons; Sector 1 guarantees an early 0-MP melee/crossbow choice)
    const pickedWeaponIds: WeaponId[] = [...ownedWeaponIds];
    for (let i = 0; i < 2; i++) {
      let inst: WeaponInstance;
      if (i === 0 && run.sectorIndex === 0) {
        const earlyZeroMp: WeaponId[] = ['phase_blade', 'quake_hammer', 'recoil_crossbow'].filter(
          (id) => !pickedWeaponIds.includes(id)
        );
        if (earlyZeroMp.length > 0) {
          const chosenId = earlyZeroMp[Math.floor(Math.random() * earlyZeroMp.length)];
          inst = {
            uid: run.nextWeaponUid++,
            weaponId: chosenId,
            rarity: Math.random() < 0.45 ? 'uncommon' : 'common',
            mods: [],
          };
        } else {
          inst = rollWeaponInstance(
            run.nextWeaponUid++,
            run.sectorIndex,
            0.22,
            pickedWeaponIds
          );
        }
      } else {
        inst = rollWeaponInstance(
          run.nextWeaponUid++,
          run.sectorIndex,
          0.25 + run.sectorIndex * 0.1,
          pickedWeaponIds
        );
      }

      pickedWeaponIds.push(inst.weaponId);
      const def = getWeaponDef(inst.weaponId);
      const rar = RARITY_META[inst.rarity];
      const price = rar.basePrice + inst.mods.length * 10 + run.sectorIndex * 3;
      items.push({
        id: `shop_w_${inst.uid}`,
        shelf: 'weapon',
        name: def.name,
        desc: `跳联: ${def.jumpSynergy}`,
        subText: def.desc,
        price,
        color: rar.color,
        icon: def.melee ? '⚔' : '🔫',
        tag: rar.label,
        sold: false,
        weapon: inst,
      });
    }

    // 2. Star Core Mods Shelf (3 distinct mods)
    const modPool = [...ALL_STAR_CORE_MOD_IDS];
    for (let i = 0; i < 3 && modPool.length > 0; i++) {
      const mIdx = Math.floor(Math.random() * modPool.length);
      const modId = modPool.splice(mIdx, 1)[0];
      const mod = STAR_CORE_MODS[modId];
      items.push({
        id: `shop_mod_${modId}_${i}`,
        shelf: 'mod',
        name: mod.name,
        desc: mod.desc,
        subText: '购买即镶嵌至当前操作武器',
        price: mod.price + run.sectorIndex * 2,
        color: mod.color,
        icon: mod.icon,
        tag: '星核芯片',
        sold: false,
        modId,
      });
    }

    // 3. Survival Supplies Shelf (3 items: Heal + Shield/MP Upgrade + Rare/Epic Relic)
    items.push({
      id: 'shop_supply_heal',
      shelf: 'supply',
      name: '星蜜急救包',
      desc: '回复 3 点生命值。',
      subText: `当前生命 ${run.hp}/${run.maxHp}`,
      price: 10 + run.sectorIndex * 2,
      color: '#ff6b81',
      icon: '♥',
      tag: '回复',
      sold: false,
      supplyKind: 'heal',
    });

    if (Math.random() < 0.55) {
      items.push({
        id: 'shop_supply_shield',
        shelf: 'supply',
        name: '星壳扩容核',
        desc: '护盾上限 +2 并回满。',
        subText: `当前护盾上限 ${run.maxShield}`,
        price: 18 + run.sectorIndex * 3,
        color: '#74f2ff',
        icon: '🛡',
        tag: '护盾',
        sold: false,
        supplyKind: 'max_shield',
      });
    } else {
      items.push({
        id: 'shop_supply_mp',
        shelf: 'supply',
        name: '星能储液罐',
        desc: '最大蓝量 +30，并立即回复 30 蓝量。',
        subText: `当前蓝量上限 ${run.maxMp}`,
        price: 14 + run.sectorIndex * 2,
        color: '#54a0ff',
        icon: '💧',
        tag: '蓝量',
        sold: false,
        supplyKind: 'max_mp',
      });
    }

    const relicPick = rollRelicChoices(run, 1, 0.45 + run.sectorIndex * 0.2)[0];
    if (relicPick) {
      const baseP =
        relicPick.rarity === 'epic' ? 24 : relicPick.rarity === 'rare' ? 20 : 16;
      items.push({
        id: `shop_supply_relic_${relicPick.id}`,
        shelf: 'supply',
        name: relicPick.name,
        desc: relicPick.desc,
        subText: `${relicPick.tag}遗物`,
        price: baseP + run.sectorIndex * 2,
        color: relicPick.color,
        icon: relicPick.icon,
        tag: relicPick.rarity === 'epic' ? '史诗遗物' : relicPick.rarity === 'rare' ? '稀有遗物' : '遗物',
        sold: false,
        supplyKind: 'relic',
        relicId: relicPick.id,
      });
    } else {
      items.push({
        id: 'shop_supply_mp_fallback',
        shelf: 'supply',
        name: '星能储液罐',
        desc: '最大蓝量 +30，并立即回复 30 蓝量。',
        price: 14 + run.sectorIndex * 2,
        color: '#54a0ff',
        icon: '💧',
        tag: '蓝量',
        sold: false,
        supplyKind: 'max_mp',
      });
    }

    return items;
  }

  private purchaseShopItem(index: number): void {
    if (!this.run) return;
    const item = this.ui.shopItems[index];
    if (!item || item.sold || this.run.diamonds < item.price) {
      sfx.hurt();
      return;
    }

    // Validate mod slot availability before charging
    if (item.shelf === 'mod') {
      const active = this.run.weapons[this.run.activeWeaponIdx];
      if (!active || active.mods.length >= 2 || !item.modId) {
        sfx.hurt();
        return;
      }
      this.run.diamonds -= item.price;
      item.sold = true;
      active.mods.push(item.modId);
      sfx.uiConfirm();
      return;
    }

    this.run.diamonds -= item.price;
    item.sold = true;

    if (item.shelf === 'weapon' && item.weapon) {
      if (this.run.weapons.length < 2) {
        this.run.weapons.push(item.weapon);
        this.run.activeWeaponIdx = this.run.weapons.length - 1;
      } else {
        this.run.weapons[this.run.activeWeaponIdx] = item.weapon;
      }
      sfx.weaponPickup();
      return;
    }

    if (item.shelf === 'supply') {
      switch (item.supplyKind) {
        case 'heal':
          this.run.hp = Math.min(this.run.maxHp, this.run.hp + 3);
          break;
        case 'max_shield':
          this.run.maxShield += 2;
          this.run.shield = this.run.maxShield;
          break;
        case 'max_mp':
          this.run.maxMp += 30;
          this.run.mp = Math.min(this.run.maxMp, this.run.mp + 30);
          break;
        case 'relic':
          if (item.relicId) {
            const relic = getRelicById(item.relicId);
            if (relic) {
              relic.apply(this.run);
              this.run.relicCounts[relic.id] = (this.run.relicCounts[relic.id] ?? 0) + 1;
            }
          }
          break;
      }
      sfx.uiConfirm();
    }
  }

  private sellActiveWeapon(): void {
    if (!this.run || this.run.weapons.length <= 1) {
      sfx.hurt();
      return;
    }
    const idx = clamp(this.run.activeWeaponIdx, 0, this.run.weapons.length - 1);
    const active = this.run.weapons[idx];
    const sellPrice = getWeaponSellPrice(active);
    this.run.diamonds += sellPrice;
    this.run.weapons.splice(idx, 1);
    this.run.activeWeaponIdx = 0;
    sfx.diamond();
  }

  private rerollShop(): void {
    if (!this.run || this.run.diamonds < this.run.shopRerollCost) {
      sfx.hurt();
      return;
    }
    this.run.diamonds -= this.run.shopRerollCost;
    this.run.shopRerollCost += 4;
    this.ui.shopItems = this.generateShopItems(this.run);
    sfx.uiConfirm();
  }

  // ==========================================================================
  // Main Loop & Gameplay Update
  // ==========================================================================

  private readonly loop = (now: number): void => {
    const dt = Math.min(0.05, Math.max(0, (now - this.lastTime) / 1000));
    this.lastTime = now;
    this.elapsedTime += dt;

    if (this.screen === 'PLAYING') {
      this.updatePlaying(dt);
    }

    this.render();
    this.rafId = requestAnimationFrame(this.loop);
  };

  private updatePlaying(dt: number): void {
    const level = this.level;
    const player = this.player;
    const run = this.run;
    if (!level || !player || !run) return;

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
    };

    const wantTactical = this.tacticalJustPressed;
    const wantSwap = this.swapWeaponJustPressed;
    const wantPickup = this.pickupJustPressed;
    this.clearTransientInputs();

    // 1. Update dynamic planets (rotating, orbiting moons, crumble, molten, phase)
    updatePlanets(level, player, dt, worldScale);

    // 2. Dual-weapon swap & ground weapon pickup/swap
    if (wantSwap) {
      swapActiveWeapon(level, player, run);
    }
    if (wantPickup) {
      pickupOrSwapDroppedWeapon(level, player, run);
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
    };
    updatePlayerPhysics(level, player, run, moveInput, dt, hooks);

    // 5. Enemies, Bosses, Pickups, Summons, Shield/MP Regen, Monster Feeding & VFX
    updateCombatAndWorld(level, player, run, dt, worldScale);

    // 6. Auto-Lock Weapon Fire (Mouse Left, J/Z, or Virtual Touch Fire — passed every frame)
    const holdingFire =
      this.mouseLeftDown ||
      this.keys.has('KeyJ') ||
      this.keys.has('KeyZ') ||
      this.touchFireHeld;
    fireWeapon(level, player, run, dt, holdingFire);

    // Re-enforce dev cheats after combat & weapon fire so lethal hits never kill & MP stays full
    if (this.devGodMode) {
      run.hp = run.maxHp;
      run.shield = run.maxShield;
      run.shieldRegenDelay = 0;
    }
    if (this.devInfiniteMp) {
      run.mp = run.maxMp;
    }

    // 7. Smooth camera tracking
    this.updateCamera(level, player, dt);

    // 8. Check defeat
    if (run.hp <= 0) {
      this.saveBestRecord(run);
      this.setScreen('GAME_OVER');
      return;
    }

    // 9. Settle stage after monster chomp countdown
    if (level.monster.fed) {
      level.stageCompleteTimer -= dt;
      if (level.stageCompleteTimer <= 0) {
        this.completeStage(level, run);
      }
    }
  }

  private computeTargetZoom(level: LevelState, player: PlayerState): number {
    const viewportScale = clamp(
      Math.min(this.width / 1120, this.height / 680),
      0.74,
      1.0
    );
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
  // Stage Settlement & 3+1 Sector Progression
  // ==========================================================================

  private completeStage(level: LevelState, run: RunState): void {
    if (this.activeMapNode) {
      run.sectorMap.currentNodeId = this.activeMapNode.id;
      this.activeMapNode.cleared = true;
      this.activeMapNode = null;
    }

    const clearBonus =
      level.nodeKind === 'boss' ? 7 : level.nodeKind === 'elite' ? 4 : 2;
    run.diamonds += clearBonus;
    run.stagesCleared += 1;
    // Feeding refills Shield, heals +1 HP, and restores 50% MP
    run.hp = Math.min(run.maxHp, run.hp + 1);
    run.shield = run.maxShield;
    run.mp = Math.min(run.maxMp, run.mp + Math.round(run.maxMp * 0.5));

    this.ui.lastStageSummary = {
      diamondsEarned: level.diamondsCollected + clearBonus,
      kills: level.killsInStage,
    };

    this.saveBestRecord(run);

    this.level = null;
    this.player = null;

    if (level.nodeKind === 'boss') {
      // Sector 2 Boss (3rd Sector: 「锻炉暴君」) -> Main Victory vs Void Abyss Choice!
      if (run.sectorIndex === 2) {
        this.setScreen('SECTOR3_CHOICE');
        return;
      }
      // Sector 3 Boss (4th Bonus Sector: 「噬星古神」) -> True Ending Victory!
      if (run.sectorIndex >= 3) {
        this.ui.trueVictory = true;
        this.setScreen('VICTORY');
        return;
      }

      // Sector 0 or 1 Boss -> Advance to next sector + reward
      run.hp = Math.min(run.maxHp, run.hp + 3);
      run.shield = run.maxShield;
      run.mp = run.maxMp;
      run.sectorIndex += 1;
      run.sectorMap = generateSectorMap(run.sectorIndex, this.runSeed);
      this.ui.rewardChoices = rollRelicChoices(run, 3, 0.55);
      this.setScreen(this.ui.rewardChoices.length > 0 ? 'REWARD' : 'MAP');
      return;
    }

    const rarityBoost =
      (level.nodeKind === 'elite' ? 0.35 : 0) +
      (level.nodeKind === 'treasure' ? 0.2 : 0);
    this.ui.rewardChoices = rollRelicChoices(run, 3, rarityBoost);
    this.setScreen(this.ui.rewardChoices.length > 0 ? 'REWARD' : 'MAP');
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
    const ctx = this.ctx;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, this.width, this.height);

    if (
      (this.screen === 'PLAYING' || this.screen === 'PAUSED') &&
      this.level &&
      this.player &&
      this.run
    ) {
      renderWorld(
        ctx,
        this.width,
        this.height,
        this.level,
        this.player,
        this.run,
        this.camera
      );
      renderHud(
        ctx,
        this.width,
        this.height,
        this.level,
        this.player,
        this.run,
        this.ui.muted
      );
      if (this.screen === 'PAUSED') {
        renderMenuScreen(
          ctx,
          this.width,
          this.height,
          'PAUSED',
          this.run,
          this.ui,
          this.elapsedTime
        );
      }
    } else {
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
    rarity: WeaponRarity,
    mods: StarCoreModId[]
  ): void {
    const run = this.ensureDevRun();
    const inst: WeaponInstance = {
      uid: run.nextWeaponUid++,
      weaponId,
      rarity,
      mods: mods.slice(0, 2),
    };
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
      addFloatingText(
        this.level,
        this.player.x,
        this.player.y - 28,
        `装备: ${def.name}`,
        RARITY_META[rarity].color,
        1.1
      );
    }
    sfx.weaponPickup();
  }

  public devDropWeaponAtPlayer(
    weaponId: WeaponId,
    rarity: WeaponRarity,
    mods: StarCoreModId[]
  ): void {
    if (this.screen !== 'PLAYING' || !this.level || !this.player || !this.run) return;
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
    const localAngle =
      Math.atan2(this.player.y - host.y, this.player.x - host.x) -
      host.rotation +
      offsetAngle;
    const pt = pointOnPlanetAtAngle(host, localAngle, 18);
    const inst: WeaponInstance = {
      uid: this.run.nextWeaponUid++,
      weaponId,
      rarity,
      mods: mods.slice(0, 2),
    };

    this.level.droppedWeapons.push({
      id: this.devDropId++,
      weapon: inst,
      planetId: host.id,
      angle: localAngle,
      altitude: 18,
      x: pt.x,
      y: pt.y,
      nx: pt.nx,
      ny: pt.ny,
      bobPhase: 0,
    });

    const def = getWeaponDef(weaponId);
    const color = RARITY_META[rarity].color;
    spawnParticles(this.level, pt.x, pt.y, 12, color, 35, 130, 3, 6, 'diamond');
    addFloatingText(this.level, pt.x, pt.y - 26, `掉落: ${def.name}`, color, 1.05);
    sfx.weaponPickup();
  }

  public devSwitchCharacter(charId: CharacterId): void {
    const run = this.ensureDevRun();
    const char = getCharacter(charId);
    run.characterId = char.id;
    if (this.player) {
      this.player.tacticalMaxCooldown = char.tacticalSkillCooldown;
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

  public devJumpToStage(sectorIndex: number, nodeKind: MapNodeKind): void {
    const run = this.ensureDevRun();
    const clampedSector = clamp(Math.round(sectorIndex), 0, 3);
    run.sectorIndex = clampedSector;
    run.inVoidAbyss = clampedSector === 3;
    run.sectorMap = generateSectorMap(clampedSector, Date.now() & 0x7fffffff);
    this.activeMapNode = null;
    this.keys.clear();
    this.mouseLeftDown = false;
    this.clearTransientInputs();

    if (nodeKind === 'shop') {
      this.level = null;
      this.player = null;
      run.shopRerollCost = 6 + run.sectorIndex * 2;
      this.ui.shopItems = this.generateShopItems(run);
      sfx.uiConfirm();
      this.setScreen('SHOP');
      return;
    }

    const seed = (Date.now() ^ (clampedSector * 997)) >>> 0;
    this.lastStageAttempt = {
      sectorIndex: run.sectorIndex,
      nodeKind,
      seed,
      entryDiamonds: run.diamonds,
    };
    const level = generateLevel(run.sectorIndex, nodeKind, seed, run);
    run.hp = Math.max(1, run.hp);
    run.shield = run.maxShield;
    run.shieldRegenDelay = 0;
    run.shieldRegenAccum = 0;

    const player = createInitialPlayer(level, run);
    level.lockTarget = findLockTarget(level, player, run);

    this.level = level;
    this.player = player;
    this.camera.x = player.x;
    this.camera.y = player.y;
    this.camera.zoom = this.computeTargetZoom(level, player);
    sfx.uiConfirm();
    this.setScreen('PLAYING');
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

  public devOpenReward(): void {
    const run = this.ensureDevRun();
    this.ui.rewardChoices = rollRelicChoices(run, 3, 0.3);
    sfx.uiConfirm();
    this.setScreen('REWARD');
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
    }
    this.touchFireHeld = down;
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
    inPlaying: boolean;
    tacticalCd: number;
    tacticalMaxCd: number;
    hasTwoWeapons: boolean;
    activeWeaponIdx: number;
    hasNearbyWeapon: boolean;
    accentColor: string;
  } {
    return {
      screen: this.screen,
      inPlaying: this.screen === 'PLAYING',
      tacticalCd: this.player?.tacticalCooldown ?? 0,
      tacticalMaxCd: this.player?.tacticalMaxCooldown ?? 1,
      hasTwoWeapons: (this.run?.weapons.length ?? 0) > 1,
      activeWeaponIdx: this.run?.activeWeaponIdx ?? 0,
      hasNearbyWeapon: Boolean(this.level?.nearbyWeapon),
      accentColor: this.run
        ? getCharacter(this.run.characterId).accentColor
        : '#5cf2ff',
    };
  }
}
