import { sfx } from './audio';
import {
  findLockTarget,
  fireWeapon,
  triggerAegisEmp,
  triggerDash,
  triggerTacticalSkill,
  updateCombatAndWorld,
} from './combat';
import { CHARACTERS, WEAPON_INFO } from './data/characters';
import { createDefaultModifiers, getRelicById, rollRelicChoices } from './data/relics';
import { generateLevel } from './levelGen';
import { generateSectorMap, getSelectableNodeIds } from './mapGen';
import { clamp, lerp } from './math';
import {
  createInitialPlayer,
  type MovementInput,
  updatePlanets,
  updatePlayerPhysics,
} from './physics';
import { type CameraState, renderWorld } from './renderer';
import type {
  GameScreen,
  LevelState,
  MapNode,
  PlayerState,
  RunState,
  ShopOffer,
  WeaponId,
} from './types';
import { renderHud, renderMenuScreen, type UiState } from './ui';

const STORAGE_KEY = 'tntbf_rogue_best_v1';

const PREVENT_DEFAULT_KEYS = new Set<string>([
  'Space',
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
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
  private runSeed = 1;

  private readonly camera: CameraState = { x: 0, y: 0, zoom: 1 };
  private readonly ui: UiState;

  // Input state
  private readonly keys = new Set<string>();
  private jumpJustPressed = false;
  private jumpJustReleased = false;
  private dashJustPressed = false;
  private tacticalJustPressed = false;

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
      hoveredIndex: -1,
      rewardChoices: [],
      shopOffers: [],
      lastStageSummary: null,
      muted: sfx.isMuted(),
      bestSector: record.bestSector,
      bestStages: record.bestStages,
    };

    this.handleResize();
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown, { passive: false });
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
    this.canvas.addEventListener('pointerdown', this.handlePointerDown);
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
    window.removeEventListener('blur', this.handleBlur);
    this.canvas.removeEventListener('pointerdown', this.handlePointerDown);
  }

  private readonly handleResize = (): void => {
    this.width = Math.max(320, this.canvas.clientWidth || window.innerWidth);
    this.height = Math.max(240, this.canvas.clientHeight || window.innerHeight);
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.floor(this.width * this.dpr);
    this.canvas.height = Math.floor(this.height * this.dpr);
  };

  private readonly handlePointerDown = (): void => {
    sfx.unlock();
  };

  private readonly handleBlur = (): void => {
    this.keys.clear();
    this.clearTransientInputs();
  };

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
  }

  private readonly handleKeyDown = (e: KeyboardEvent): void => {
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
        if (this.isJumpKey(e.code)) {
          this.jumpJustPressed = true;
        } else if (
          e.code === 'KeyK' ||
          e.code === 'KeyX' ||
          e.code === 'ShiftLeft' ||
          e.code === 'ShiftRight'
        ) {
          this.dashJustPressed = true;
        } else if (e.code === 'KeyL' || e.code === 'KeyC' || e.code === 'KeyE') {
          this.tacticalJustPressed = true;
        }
      }
      // Escape is intentionally ignored during PLAYING to prevent accidental exits
      return;
    }

    // Menu keyboard navigation
    if (e.repeat) return;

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
    const wasJump = this.isJumpKey(e.code);
    this.keys.delete(e.code);
    if (this.screen === 'PLAYING' && wasJump && !this.isJumpDown()) {
      this.jumpJustReleased = true;
    }
  };

  private getMenuOptionCount(): number {
    switch (this.screen) {
      case 'TITLE':
      case 'VICTORY':
      case 'GAME_OVER':
        return 1;
      case 'CHAR_SELECT':
        return CHARACTERS.length;
      case 'MAP':
        return this.run ? getSelectableNodeIds(this.run.sectorMap).length : 0;
      case 'REWARD':
        return this.ui.rewardChoices.length;
      case 'SHOP':
        return this.ui.shopOffers.length + 1; // last index is "Leave Shop"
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
    if (this.screen === 'CHAR_SELECT') {
      sfx.uiMove();
      this.setScreen('TITLE');
    } else if (this.screen === 'SHOP') {
      sfx.uiConfirm();
      this.setScreen('MAP');
    } else if (this.screen === 'VICTORY' || this.screen === 'GAME_OVER') {
      sfx.uiMove();
      this.run = null;
      this.level = null;
      this.player = null;
      this.ui.lastStageSummary = null;
      this.ui.rewardChoices = [];
      this.ui.shopOffers = [];
      this.setScreen('TITLE');
    }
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
        if (this.ui.selectedIndex >= this.ui.shopOffers.length) {
          sfx.uiConfirm();
          this.setScreen('MAP');
          return;
        }
        this.purchaseShopOffer(this.ui.selectedIndex);
        break;
      }

      case 'VICTORY':
      case 'GAME_OVER': {
        sfx.uiConfirm();
        this.run = null;
        this.level = null;
        this.player = null;
        this.ui.lastStageSummary = null;
        this.ui.rewardChoices = [];
        this.ui.shopOffers = [];
        this.setScreen('CHAR_SELECT');
        break;
      }

      case 'PLAYING':
        break;
    }
  }

  private setScreen(screen: GameScreen): void {
    this.screen = screen;
    this.ui.selectedIndex = 0;
    this.ui.hoveredIndex = -1;
    this.clearTransientInputs();
  }

  private startNewRun(characterId: RunState['characterId']): void {
    const char = CHARACTERS.find((c) => c.id === characterId) ?? CHARACTERS[0];
    this.runSeed = Math.floor(Math.random() * 1_000_000_000) + 1;

    this.run = {
      characterId: char.id,
      sectorIndex: 0,
      totalSectors: 3,
      hp: char.maxHp,
      maxHp: char.maxHp,
      diamonds: 10,
      totalKills: 0,
      vampireCounter: 0,
      stagesCleared: 0,
      weaponId: char.weaponId,
      relicCounts: {},
      mods: createDefaultModifiers(),
      sectorMap: generateSectorMap(0, this.runSeed),
    };

    this.level = null;
    this.player = null;
    this.ui.lastStageSummary = null;
    this.ui.rewardChoices = [];
    this.ui.shopOffers = [];
    this.setScreen('MAP');
  }

  private enterMapNode(node: MapNode): void {
    if (!this.run) return;
    this.run.sectorMap.currentNodeId = node.id;
    node.cleared = true;

    if (node.kind === 'shop') {
      this.ui.shopOffers = this.generateShopOffers(this.run);
      this.setScreen('SHOP');
      return;
    }

    const level = generateLevel(
      this.run.sectorIndex,
      node.kind,
      node.seed,
      this.run.mods.crumbleDelayBonus
    );
    const player = createInitialPlayer(level, this.run);
    level.lockTarget = findLockTarget(level, player, this.run);

    this.level = level;
    this.player = player;
    this.camera.x = player.x;
    this.camera.y = player.y;
    this.camera.zoom = this.computeTargetZoom(level, player);
    this.setScreen('PLAYING');
  }

  private generateShopOffers(run: RunState): ShopOffer[] {
    const offers: ShopOffer[] = [];
    const relicPicks = rollRelicChoices(run, 2, 0.25 + run.sectorIndex * 0.15);

    for (let i = 0; i < relicPicks.length; i++) {
      const r = relicPicks[i];
      const basePrice = r.rarity === 'epic' ? 34 : r.rarity === 'rare' ? 24 : 16;
      const sectorStep = r.rarity === 'epic' ? 5 : r.rarity === 'rare' ? 4 : 3;
      offers.push({
        id: `shop_relic_${r.id}_${i}`,
        kind: 'relic',
        name: r.name,
        desc: r.desc,
        price: basePrice + run.sectorIndex * sectorStep,
        color: r.color,
        tag: r.tag,
        sold: false,
        relicId: r.id,
      });
    }

    // Fallback if relic pool is depleted
    while (offers.length < 2) {
      offers.push({
        id: `shop_max_hp_extra_${offers.length}`,
        kind: 'max_hp',
        name: '星核扩容剂',
        desc: '最大生命 +1，并立即回复 1 点生命。',
        price: 20 + run.sectorIndex * 3,
        color: '#38ef7d',
        tag: '生命',
        sold: false,
      });
    }

    // Offer 3: Heal +2 HP
    offers.push({
      id: 'shop_heal',
      kind: 'heal',
      name: '星蜜急救包',
      desc: '立即回复 2 点生命值。',
      price: 12 + run.sectorIndex * 2,
      color: '#ff4d6d',
      tag: '回复',
      sold: false,
    });

    // Offer 4: Weapon swap to another weapon OR Max HP +1
    const otherWeapons = (Object.keys(WEAPON_INFO) as WeaponId[]).filter(
      (w) => w !== run.weaponId
    );
    if (otherWeapons.length > 0 && Math.random() < 0.6) {
      const swapWeapon = otherWeapons[Math.floor(Math.random() * otherWeapons.length)];
      const info = WEAPON_INFO[swapWeapon];
      offers.push({
        id: `shop_weapon_${swapWeapon}`,
        kind: 'weapon_swap',
        name: `改装 · ${info.name}`,
        desc: `更换主武器：${info.desc}`,
        price: 22 + run.sectorIndex * 3,
        color: info.color,
        tag: '武器',
        sold: false,
        weaponId: swapWeapon,
      });
    } else {
      offers.push({
        id: 'shop_max_hp',
        kind: 'max_hp',
        name: '星核扩容剂',
        desc: '最大生命 +1，并立即回复 1 点生命。',
        price: 20 + run.sectorIndex * 3,
        color: '#38ef7d',
        tag: '生命',
        sold: false,
      });
    }

    return offers;
  }

  private purchaseShopOffer(index: number): void {
    if (!this.run) return;
    const offer = this.ui.shopOffers[index];
    if (!offer || offer.sold || this.run.diamonds < offer.price) {
      sfx.hurt();
      return;
    }

    this.run.diamonds -= offer.price;
    offer.sold = true;

    switch (offer.kind) {
      case 'relic': {
        if (offer.relicId) {
          const relic = getRelicById(offer.relicId);
          if (relic) {
            relic.apply(this.run);
            this.run.relicCounts[relic.id] = (this.run.relicCounts[relic.id] ?? 0) + 1;
          }
        }
        break;
      }
      case 'heal': {
        this.run.hp = Math.min(this.run.maxHp, this.run.hp + 2);
        break;
      }
      case 'max_hp': {
        this.run.maxHp += 1;
        this.run.hp = Math.min(this.run.maxHp, this.run.hp + 1);
        break;
      }
      case 'weapon_swap': {
        if (offer.weaponId) {
          this.run.weaponId = offer.weaponId;
        }
        break;
      }
    }

    sfx.uiConfirm();
  }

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

    if (level.shakeTime > 0) {
      level.shakeTime = Math.max(0, level.shakeTime - dt);
      if (level.shakeTime === 0) {
        level.shakeIntensity = 0;
      }
    }

    if (level.stageBannerTimer > 0) {
      level.stageBannerTimer = Math.max(0, level.stageBannerTimer - dt);
    }

    // Brief freeze frame on heavy impacts without dropping buffered inputs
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
    const moveDir = (right ? 1 : 0) - (left ? 1 : 0);

    const moveInput: MovementInput = {
      moveDir,
      jumpJustPressed: this.jumpJustPressed,
      jumpHeld: this.isJumpDown(),
      jumpJustReleased: this.jumpJustReleased,
    };

    const wantDash = this.dashJustPressed;
    const wantTactical = this.tacticalJustPressed;
    this.clearTransientInputs();

    // 1. Update planet orbits, spins, and crumbling timers
    updatePlanets(level, player, dt, worldScale);

    // 2. Trigger skills on key press
    if (wantDash) {
      triggerDash(level, player, run, moveDir);
    }
    if (wantTactical) {
      triggerTacticalSkill(level, player, run);
    }

    // 3. Player 360° planetary gravity & platforming physics
    updatePlayerPhysics(level, player, run, moveInput, dt, () =>
      triggerAegisEmp(level, player, run)
    );

    // 4. Enemies, hazards, monster feeding, projectiles, pickups & VFX
    updateCombatAndWorld(level, player, run, dt, worldScale);

    // 5. Holdable Auto-Lock Fire
    if (this.keys.has('KeyJ') || this.keys.has('KeyZ')) {
      fireWeapon(level, player, run);
    }

    // 6. Smooth camera tracking
    this.updateCamera(level, player, dt);

    // 7. Check defeat
    if (run.hp <= 0) {
      this.saveBestRecord(run);
      this.setScreen('GAME_OVER');
      return;
    }

    // 8. Check feeding completion countdown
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
      // Gently bias camera toward the central Boss planet so the orbital arena stays readable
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

  private completeStage(level: LevelState, run: RunState): void {
    const flavorBonus = Math.round(level.flavorCollected * 5 * run.mods.flavorBonusMult);
    const clearBonus =
      level.nodeKind === 'boss' ? 15 : level.nodeKind === 'elite' ? 10 : 5;
    const bonusDiamonds = flavorBonus + clearBonus;

    run.diamonds += bonusDiamonds;
    run.stagesCleared += 1;

    this.ui.lastStageSummary = {
      diamondsEarned: level.diamondsCollected + bonusDiamonds,
      flavorCollected: level.flavorCollected,
      flavorBonus,
      kills: level.killsInStage,
    };

    this.saveBestRecord(run);

    this.level = null;
    this.player = null;

    if (level.nodeKind === 'boss') {
      if (run.sectorIndex + 1 >= run.totalSectors) {
        this.setScreen('VICTORY');
        return;
      }

      run.hp = Math.min(run.maxHp, run.hp + 1);
      run.sectorIndex += 1;
      run.sectorMap = generateSectorMap(run.sectorIndex, this.runSeed);
      this.ui.rewardChoices = rollRelicChoices(run, 3, 0.7);
      this.setScreen(this.ui.rewardChoices.length > 0 ? 'REWARD' : 'MAP');
      return;
    }

    const rarityBoost = clamp(
      level.flavorCollected * 0.18 +
        (level.nodeKind === 'elite' ? 0.35 : 0) +
        (level.nodeKind === 'treasure' ? 0.2 : 0),
      0,
      1
    );
    this.ui.rewardChoices = rollRelicChoices(run, 3, rarityBoost);
    this.setScreen(this.ui.rewardChoices.length > 0 ? 'REWARD' : 'MAP');
  }

  private loadBestRecord(): BestRecord {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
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
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota / privacy mode errors
    }
  }

  private render(): void {
    const ctx = this.ctx;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, this.width, this.height);

    if (this.screen === 'PLAYING' && this.level && this.player && this.run) {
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
}
