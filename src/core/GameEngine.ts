import {
  BASE_INITIAL_LIVES,
  FIXED_DT,
  FRIENDLY_FIRE_BULLETS_DEFAULT,
  HALF_TILE_SIZE,
  HELMET_INVULN_DURATION,
  MAX_FRAME_DT,
  MAX_TEMPORARY_PICKUPS,
  MINE_SWEEPER_DURATION,
  PICKUP_DEFAULT_TTL,
  PLAYER_INITIAL_LIVES,
  PLAYER_INITIAL_SHIELD,
  PLAYER_MAX_SHIELD,
  PLAYER_RESPAWN_DELAY,
  REGULAR_POWERUP_DROP_CHANCE,
  SCORE_PER_ENEMY,
  SHOVEL_FORTIFY_DURATION,
  SPIDER_WEB_DURATION,
  TILE_SIZE,
  WEAPON_DROP_CHANCE,
} from './config/constants.ts';
import {
  LEVELS,
  getLevelSummaries,
  type LevelDefinition,
} from './config/levels.ts';
import { SECONDARY_WEAPON_CONFIGS } from './config/weapons.ts';
import { BaseEagle } from './entities/BaseEagle.ts';
import type { Mine } from './entities/Mine.ts';
import { Pickup, rollPowerupKind } from './entities/Pickup.ts';
import type { Projectile } from './entities/Projectile.ts';
import { Tank } from './entities/Tank.ts';
import { EventQueue } from './events.ts';
import { FireSystem } from './map/FireSystem.ts';
import { TileMap } from './map/TileMap.ts';
import { BasicEnemyAI } from './systems/BasicEnemyAI.ts';
import { CombatSystem, type EquipmentDropInfo } from './systems/CombatSystem.ts';
import { moveTank, rectsOverlap } from './systems/MovementSystem.ts';
import type {
  EnemyType,
  EquipmentType,
  GameEvent,
  GameInputs,
  GameMode,
  GameOverReason,
  GameSnapshot,
  GameStatus,
  LevelSummary,
  PickupKind,
  PlayerId,
  PlayerInput,
  PowerupType,
  SecondaryWeaponType,
} from './types.ts';

export interface GameEngineOptions {
  mode?: GameMode;
  levelIndex?: number;
  levels?: readonly LevelDefinition[];
  friendlyFireBullets?: boolean;
  seed?: number;
  autoStart?: boolean;
}

const EMPTY_INPUT: PlayerInput = {
  direction: null,
  firePrimary: false,
  fireSecondary: false,
};

class EngineRng {
  private state: number;

  constructor(seed: number) {
    this.state = seed >>> 0 || 0x9e3779b9;
  }

  next(): number {
    // Mulberry32
    let t = (this.state += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
}

function getSpecialistWeaponDrop(enemyType: EnemyType | null): SecondaryWeaponType | null {
  switch (enemyType) {
    case 'FLAME':
      return 'FLAME_SHELL';
    case 'DEMOLITION':
      return 'HE_SHELL';
    case 'ARMOR_PIERCING':
      return 'AP_SHELL';
    case 'MINELAYER':
      return 'MINE';
    case 'RAPID':
    case 'ASSAULT':
      return 'MACHINE_GUN';
    case 'STANDARD':
    default:
      return null;
  }
}

export class GameEngine {
  private readonly levels: readonly LevelDefinition[];
  private readonly friendlyFireBullets: boolean;
  private readonly baseSeed: number;
  private readonly events = new EventQueue();
  private readonly combat = new CombatSystem();
  private readonly fireSystem = new FireSystem();

  private rng!: EngineRng;
  private mode: GameMode;
  private status: GameStatus;
  private levelIndex: number;
  private tick = 0;
  private elapsedSeconds = 0;
  private accumulator = 0;
  private gameOverReason: GameOverReason | null = null;
  private score: Record<PlayerId, number> = { 1: 0, 2: 0 };
  private nextPickupSeq = 1;
  private spiderWebTimer = 0;
  private mineRevealTimer = 0;

  private map!: TileMap;
  private base!: BaseEagle;
  private players: Tank[] = [];
  private enemies: Tank[] = [];
  private projectiles: Projectile[] = [];
  private mines: Mine[] = [];
  private pickups: Pickup[] = [];
  private enemyAI!: BasicEnemyAI;

  constructor(options: GameEngineOptions = {}) {
    this.levels = options.levels && options.levels.length > 0 ? options.levels : LEVELS;
    this.friendlyFireBullets =
      options.friendlyFireBullets ?? FRIENDLY_FIRE_BULLETS_DEFAULT;
    this.baseSeed = options.seed ?? 2004;
    this.mode = options.mode ?? '1P';
    this.levelIndex = this.clampLevelIndex(options.levelIndex ?? 0);
    this.status = options.autoStart ? 'PLAYING' : 'MENU';

    this.loadLevel(this.levelIndex, true);
  }

  getLevels(): LevelSummary[] {
    if (this.levels === LEVELS) {
      return getLevelSummaries();
    }
    return this.levels.map((level, index) => ({
      id: level.id,
      index,
      name: level.name,
      description: level.description,
      cols: level.cols,
      rows: level.rows,
      totalEnemies: level.enemyWave.length,
    }));
  }

  getStatus(): GameStatus {
    return this.status;
  }

  getMode(): GameMode {
    return this.mode;
  }

  startGame(mode: GameMode, levelIndex = 0): void {
    this.mode = mode;
    this.levelIndex = this.clampLevelIndex(levelIndex);
    this.score = { 1: 0, 2: 0 };
    this.status = 'PLAYING';
    this.loadLevel(this.levelIndex, true);
  }

  restartLevel(): void {
    this.status = 'PLAYING';
    this.loadLevel(this.levelIndex, true);
  }

  nextLevel(): boolean {
    if (this.levelIndex + 1 >= this.levels.length) {
      return false;
    }
    this.levelIndex += 1;
    this.status = 'PLAYING';
    this.loadLevel(this.levelIndex, false);
    return true;
  }

  returnToMenu(): void {
    this.status = 'MENU';
    this.accumulator = 0;
  }

  pause(): void {
    if (this.status === 'PLAYING') {
      this.status = 'PAUSED';
    }
  }

  resume(): void {
    if (this.status === 'PAUSED') {
      this.status = 'PLAYING';
    }
  }

  togglePause(): void {
    if (this.status === 'PLAYING') {
      this.status = 'PAUSED';
    } else if (this.status === 'PAUSED') {
      this.status = 'PLAYING';
    }
  }

  /**
   * Advances simulation using a fixed 60Hz timestep accumulator.
   */
  step(dt: number, inputs: GameInputs = {}): void {
    if (this.status !== 'PLAYING') {
      return;
    }
    const clampedDt = Math.max(0, Math.min(MAX_FRAME_DT, dt));
    this.accumulator += clampedDt;

    while (this.accumulator >= FIXED_DT && this.status === 'PLAYING') {
      this.stepFixed(inputs);
      this.accumulator -= FIXED_DT;
    }
  }

  /**
   * Runs exactly one fixed 60Hz simulation tick.
   */
  stepFixed(inputs: GameInputs = {}): void {
    if (this.status !== 'PLAYING') {
      return;
    }

    const dt = FIXED_DT;
    this.tick += 1;
    this.elapsedSeconds += dt;

    // 0. Global timers, base timers, and temporary pickup TTLs
    if (this.spiderWebTimer > 0) {
      this.spiderWebTimer = Math.max(0, this.spiderWebTimer - dt);
    }
    if (this.mineRevealTimer > 0) {
      this.mineRevealTimer = Math.max(0, this.mineRevealTimer - dt);
    }

    const fortifyExpired = this.base.tickTimers(dt);
    if (fortifyExpired) {
      this.map.unfortifyBaseEnclosure(this.base.gridX, this.base.gridY);
    }

    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const pickup = this.pickups[i];
      if (pickup.ttl !== null) {
        pickup.ttl -= dt;
        if (pickup.ttl <= 0) {
          this.pickups.splice(i, 1);
        }
      }
    }

    // 1. Update timers & handle player respawns
    for (const player of this.players) {
      player.tickTimers(dt);
      if (!player.alive && player.lives > 0) {
        player.respawnTimer -= dt;
        if (player.respawnTimer <= 0) {
          const droppedEq = player.respawnAtOrigin();
          if (droppedEq) {
            const pc = player.getCenter();
            this.events.emit({
              type: 'EQUIPMENT_DROPPED',
              equipment: droppedEq,
              fromTankId: player.id,
              x: pc.x,
              y: pc.y,
            });
            this.spawnRandomPickup(droppedEq, null);
          }
          const c = player.getCenter();
          this.events.emit({
            type: 'TANK_SPAWNED',
            tankId: player.id,
            team: 'PLAYER',
            x: c.x,
            y: c.y,
          });
        }
      }
    }

    for (const enemy of this.enemies) {
      if (enemy.alive) {
        enemy.tickTimers(dt);
      }
    }

    const allTanks: Tank[] = [...this.players, ...this.enemies];

    // 2. Player movement, pickup collection, primary & secondary firing (1P / 2P simultaneous)
    for (const player of this.players) {
      if (!player.alive || player.playerId === null) {
        continue;
      }
      const input = inputs[player.playerId] ?? EMPTY_INPUT;
      moveTank(player, input.direction, dt, this.map, allTanks);
      this.collectPickupsForPlayer(player);
      if (input.firePrimary) {
        this.combat.tryFirePrimary(player, this.projectiles, this.events);
      }
      if (input.fireSecondary) {
        this.combat.tryFireSecondary(
          player,
          this.projectiles,
          this.mines,
          this.map,
          this.events,
        );
      }
    }

    // 3. Enemy AI spawning, movement, shooting & mine-laying
    this.enemyAI.step(
      dt,
      this.enemies,
      allTanks,
      this.map,
      this.base,
      this.projectiles,
      this.combat,
      this.events,
      this.mines,
      this.spiderWebTimer,
    );

    // Enemies can pick up EQUIPMENT crates on the map (symmetric multi-tank equipment circulation!)
    for (const enemy of this.enemies) {
      if (enemy.alive) {
        this.collectEquipmentForEnemy(enemy);
      }
    }

    // Refresh allTanks in case enemyAI spawned a new enemy
    const updatedTanks: Tank[] = [...this.players, ...this.enemies];

    const rngFn = () => this.rng.next();

    // 4. Projectiles & combat resolution
    const combatRes = this.combat.stepProjectiles(
      dt,
      this.projectiles,
      this.map,
      this.base,
      updatedTanks,
      this.events,
      {
        friendlyFireBullets: this.friendlyFireBullets,
        mines: this.mines,
        fireSystem: this.fireSystem,
        mineRevealActive: this.mineRevealTimer > 0,
        rng: rngFn,
      },
    );
    this.handleEquipmentDrops(combatRes.equipmentDrops);
    this.handleDestroyedTanks(combatRes.destroyedTanks);
    if (combatRes.baseHitOutcome === 'LIFE_LOST') {
      this.handleBaseLifeLost();
    }

    // 5. Concealed unified mines proximity/sweeper reveal, triggering & 35% launch teleport
    const mineRes = this.combat.stepMines(
      dt,
      this.mines,
      this.map,
      this.base,
      updatedTanks,
      this.events,
      {
        mineRevealActive: this.mineRevealTimer > 0,
        rng: rngFn,
      },
    );
    this.handleEquipmentDrops(mineRes.equipmentDrops);
    this.handleDestroyedTanks(mineRes.destroyedTanks);
    if (mineRes.baseHitOutcome === 'LIFE_LOST') {
      this.handleBaseLifeLost();
    }

    // 6. Spreading forest fire & dual-team continuous burn damage
    const fireRes = this.fireSystem.step(
      dt,
      this.map,
      this.base,
      updatedTanks,
      this.events,
    );
    this.handleEquipmentDrops(fireRes.equipmentDrops);
    this.handleDestroyedTanks(fireRes.destroyedTanks);
    if (fireRes.baseHitOutcome === 'LIFE_LOST') {
      this.handleBaseLifeLost();
    }

    // Remove dead enemies from active list
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      if (!this.enemies[i].alive) {
        this.enemies.splice(i, 1);
      }
    }

    // 7. Win / Lose checks (GDD Section 2)
    if (
      combatRes.baseDestroyed ||
      mineRes.baseDestroyed ||
      fireRes.baseDestroyed ||
      !this.base.alive
    ) {
      this.triggerGameOver('BASE_DESTROYED');
      return;
    }

    const anyPlayerRemaining = this.players.some((p) => p.alive || p.lives > 0);
    if (!anyPlayerRemaining) {
      this.triggerGameOver('PLAYERS_ELIMINATED');
      return;
    }

    if (
      this.enemyAI.getRemainingSpawns() === 0 &&
      this.enemies.length === 0
    ) {
      this.status = 'STAGE_CLEAR';
      this.events.emit({
        type: 'STAGE_CLEAR',
        levelIndex: this.levelIndex,
      });
    }
  }

  consumeEvents(): GameEvent[] {
    return this.events.consume();
  }

  getSnapshot(): GameSnapshot {
    const level = this.levels[this.levelIndex];
    return {
      tick: this.tick,
      elapsedSeconds: this.elapsedSeconds,
      mode: this.mode,
      status: this.status,
      levelIndex: this.levelIndex,
      levelId: level.id,
      levelName: level.name,
      map: this.map.toSnapshot(),
      base: this.base.toState(),
      players: this.players.map((p) => p.toState()),
      enemies: this.enemies.map((e) => e.toState()),
      projectiles: this.projectiles.map((p) => p.toState()),
      mines: this.mines.map((m) => m.toState()),
      fireZones: this.fireSystem.getStates(),
      pickups: this.pickups.map((p) => p.toState()),
      spiderWebTimer: this.spiderWebTimer,
      mineRevealTimer: this.mineRevealTimer,
      remainingEnemySpawns: this.enemyAI.getRemainingSpawns(),
      enemiesAlive: this.enemies.length,
      totalEnemies: level.enemyWave.length,
      score: { 1: this.score[1], 2: this.score[2] },
      gameOverReason: this.gameOverReason,
    };
  }

  // Internal accessors & helpers for deterministic unit tests
  getTileMap(): TileMap {
    return this.map;
  }

  getPlayers(): readonly Tank[] {
    return this.players;
  }

  getEnemies(): readonly Tank[] {
    return this.enemies;
  }

  getBase(): BaseEagle {
    return this.base;
  }

  getProjectiles(): readonly Projectile[] {
    return this.projectiles;
  }

  getMines(): readonly Mine[] {
    return this.mines;
  }

  getFireSystem(): FireSystem {
    return this.fireSystem;
  }

  getPickups(): readonly Pickup[] {
    return this.pickups;
  }

  spawnPickupAt(
    kind: PickupKind,
    col: number,
    row: number,
    ttl: number | null = null,
  ): Pickup {
    const pickup = new Pickup({
      id: `pickup_${this.nextPickupSeq++}`,
      kind,
      col,
      row,
      ttl,
    });
    this.pickups.push(pickup);
    const pc = pickup.getCenter();
    this.events.emit({
      type: 'PICKUP_SPAWNED',
      pickupId: pickup.id,
      kind: pickup.kind,
      category: pickup.category,
      x: pc.x,
      y: pc.y,
    });
    return pickup;
  }

  /**
   * Spawns a pickup at a random valid map location (NOT limited to empty ground!).
   * GDD v1.3: Allowed on ANY tile EXCEPT ENERGY_WALL and BASE_EAGLE (avoids overlapping
   * existing pickups and player spawn tiles).
   */
  spawnRandomPickup(kind: PickupKind, ttl: number | null): Pickup | null {
    const pos = this.findRandomPickupCell();
    if (!pos) {
      return null;
    }
    return this.spawnPickupAt(kind, pos.col, pos.row, ttl);
  }

  private findRandomPickupCell(): { col: number; row: number } | null {
    const level = this.levels[this.levelIndex];
    const spawnFootprints = [level.playerSpawns[1], level.playerSpawns[2]];

    const collectCandidates = (step: number): Array<{ col: number; row: number }> => {
      const candidates: Array<{ col: number; row: number }> = [];
      for (let row = 0; row <= this.map.rows - 2; row += step) {
        for (let col = 0; col <= this.map.cols - 2; col += step) {
          // Reject ENERGY_WALL or BASE_EAGLE in the 2x2 footprint
          let validTerrain = true;
          for (let dr = 0; dr < 2 && validTerrain; dr++) {
            for (let dc = 0; dc < 2; dc++) {
              const cell = this.map.getCell(col + dc, row + dr);
              if (!cell || cell.type === 'ENERGY_WALL' || cell.type === 'BASE_EAGLE') {
                validTerrain = false;
                break;
              }
            }
          }
          if (!validTerrain) continue;

          const x = col * HALF_TILE_SIZE;
          const y = row * HALF_TILE_SIZE;

          // Avoid player spawn footprints
          let overlapsSpawn = false;
          for (const sp of spawnFootprints) {
            if (
              rectsOverlap(
                x,
                y,
                TILE_SIZE,
                TILE_SIZE,
                sp.col * HALF_TILE_SIZE,
                sp.row * HALF_TILE_SIZE,
                TILE_SIZE,
                TILE_SIZE,
              )
            ) {
              overlapsSpawn = true;
              break;
            }
          }
          if (overlapsSpawn) continue;

          // Avoid overlapping an existing pickup
          let overlapsPickup = false;
          for (const existing of this.pickups) {
            if (
              rectsOverlap(
                x,
                y,
                TILE_SIZE,
                TILE_SIZE,
                existing.x,
                existing.y,
                existing.width,
                existing.height,
              )
            ) {
              overlapsPickup = true;
              break;
            }
          }
          if (overlapsPickup) continue;

          candidates.push({ col, row });
        }
      }
      return candidates;
    };

    let candidates = collectCandidates(2);
    if (candidates.length === 0) {
      candidates = collectCandidates(1);
    }
    if (candidates.length === 0) {
      return null;
    }
    const idx = Math.floor(this.rng.next() * candidates.length);
    return candidates[Math.min(candidates.length - 1, idx)];
  }

  private handleBaseLifeLost(): void {
    // Repair damaged base enclosure cells back to BRICK (unless currently STEEL)
    this.map.repairBaseEnclosure(this.base.gridX, this.base.gridY);

    // Clear projectiles immediately around HQ so a volley does not linger over the Eagle
    const bc = this.base.getCenter();
    const clearRadius = TILE_SIZE * 2.5;
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      if (Math.hypot(p.x - bc.x, p.y - bc.y) <= clearRadius) {
        this.projectiles.splice(i, 1);
      }
    }
  }

  private handleEquipmentDrops(drops: readonly EquipmentDropInfo[]): void {
    for (const drop of drops) {
      // Equipment immediately re-spawns at a random map position (ttl: null)
      this.spawnRandomPickup(drop.equipment, null);
    }
  }

  private collectPickupsForPlayer(player: Tank): void {
    if (player.playerId === null || this.pickups.length === 0) {
      return;
    }
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const pickup = this.pickups[i];
      if (
        rectsOverlap(
          player.x,
          player.y,
          player.width,
          player.height,
          pickup.x,
          pickup.y,
          pickup.width,
          pickup.height,
        )
      ) {
        const pc = pickup.getCenter();
        this.pickups.splice(i, 1);

        this.events.emit({
          type: 'PICKUP_COLLECTED',
          pickupId: pickup.id,
          kind: pickup.kind,
          category: pickup.category,
          collectorTeam: 'PLAYER',
          playerId: player.playerId,
          x: pc.x,
          y: pc.y,
        });

        if (pickup.category === 'WEAPON') {
          player.equipSecondary(pickup.kind as SecondaryWeaponType);
        } else if (pickup.category === 'EQUIPMENT') {
          this.equipTankWithCirculation(player, pickup.kind as EquipmentType);
        } else {
          this.applyPowerupToPlayer(player, pickup.kind as PowerupType, pc);
        }
      }
    }
  }

  private collectEquipmentForEnemy(enemy: Tank): void {
    if (this.pickups.length === 0) {
      return;
    }
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const pickup = this.pickups[i];
      if (pickup.category !== 'EQUIPMENT') {
        continue;
      }
      const eqKind = pickup.kind as EquipmentType;
      // Skip if enemy already wears this exact equipment
      if (enemy.equipment === eqKind) {
        continue;
      }
      if (
        rectsOverlap(
          enemy.x,
          enemy.y,
          enemy.width,
          enemy.height,
          pickup.x,
          pickup.y,
          pickup.width,
          pickup.height,
        )
      ) {
        const pc = pickup.getCenter();
        this.pickups.splice(i, 1);

        this.events.emit({
          type: 'PICKUP_COLLECTED',
          pickupId: pickup.id,
          kind: pickup.kind,
          category: pickup.category,
          collectorTeam: 'ENEMY',
          playerId: null,
          x: pc.x,
          y: pc.y,
        });

        this.equipTankWithCirculation(enemy, eqKind);
        break;
      }
    }
  }

  private equipTankWithCirculation(tank: Tank, newEq: EquipmentType): void {
    const oldEq = tank.equipment;
    tank.equipment = newEq;
    if (oldEq !== null && oldEq !== newEq) {
      const tc = tank.getCenter();
      this.events.emit({
        type: 'EQUIPMENT_DROPPED',
        equipment: oldEq,
        fromTankId: tank.id,
        x: tc.x,
        y: tc.y,
      });
      this.spawnRandomPickup(oldEq, null);
    }
  }

  private applyPowerupToPlayer(
    player: Tank,
    kind: PowerupType,
    pickupCenter: { x: number; y: number },
  ): void {
    switch (kind) {
      case 'UPGRADE_PRIMARY':
        player.primaryLevel = Math.min(3, player.primaryLevel + 1);
        break;
      case 'UPGRADE_SPEED':
        player.speedLevel = Math.min(3, player.speedLevel + 1);
        break;
      case 'ARMOR_UP':
        player.shield = Math.min(
          player.maxShield,
          Math.round((player.shield + 1) * 2) / 2,
        );
        break;
      case 'SUPER_STAR':
        player.shield = Math.min(
          player.maxShield,
          Math.round((player.shield + 1) * 2) / 2,
        );
        player.speedLevel = Math.min(3, player.speedLevel + 1);
        player.primaryLevel = Math.min(3, player.primaryLevel + 1);
        break;
      case 'SCORE_200':
      case 'SCORE_500':
      case 'SCORE_1000':
      case 'SCORE_2000': {
        const pts =
          kind === 'SCORE_200'
            ? 200
            : kind === 'SCORE_500'
              ? 500
              : kind === 'SCORE_1000'
                ? 1000
                : 2000;
        if (player.playerId !== null) {
          this.score[player.playerId] = (this.score[player.playerId] ?? 0) + pts;
        }
        break;
      }
      case 'AMMO_CRATE':
        player.refillSecondaryAmmo(0.5);
        break;
      case 'HELMET':
        player.invulnerableTimer = Math.max(
          player.invulnerableTimer,
          HELMET_INVULN_DURATION,
        );
        break;
      case 'SHOVEL': {
        this.map.fortifyBaseEnclosure(this.base.gridX, this.base.gridY);
        this.base.fortifiedTimer = Math.max(
          this.base.fortifiedTimer,
          SHOVEL_FORTIFY_DURATION,
        );
        const bc = this.base.getCenter();
        this.events.emit({
          type: 'BASE_FORTIFIED',
          durationSec: SHOVEL_FORTIFY_DURATION,
          x: bc.x,
          y: bc.y,
        });
        break;
      }
      case 'GOLDEN_EAGLE': {
        this.base.lives += 1;
        this.map.repairBaseEnclosure(this.base.gridX, this.base.gridY);
        const bc = this.base.getCenter();
        this.events.emit({
          type: 'BASE_LIFE_GAINED',
          lives: this.base.lives,
          x: bc.x,
          y: bc.y,
        });
        break;
      }
      case 'SPIDER_WEB': {
        this.spiderWebTimer = Math.max(this.spiderWebTimer, SPIDER_WEB_DURATION);
        for (const enemy of this.enemies) {
          if (enemy.alive) {
            enemy.webbedTimer = Math.max(enemy.webbedTimer, SPIDER_WEB_DURATION);
            enemy.moving = false;
            enemy.sliding = false;
          }
        }
        this.events.emit({
          type: 'SPIDER_WEB_CAST',
          durationSec: SPIDER_WEB_DURATION,
        });
        break;
      }
      case 'GRENADE': {
        let destroyedCount = 0;
        const equipmentToCirculate: EquipmentDropInfo[] = [];

        for (const enemy of this.enemies) {
          if (!enemy.alive) continue;
          const ec = enemy.getCenter();
          if (enemy.equipment !== null) {
            const dropped = enemy.equipment;
            enemy.equipment = null;
            // Only drop equipment onto the map if the destroyed tank had armor (> 0)!
            if (enemy.shield > 0) {
              this.events.emit({
                type: 'EQUIPMENT_DROPPED',
                equipment: dropped,
                fromTankId: enemy.id,
                x: ec.x,
                y: ec.y,
              });
              equipmentToCirculate.push({
                equipment: dropped,
                fromTankId: enemy.id,
                x: ec.x,
                y: ec.y,
              });
            }
          }
          enemy.alive = false;
          enemy.shield = 0;
          enemy.moving = false;
          enemy.sliding = false;
          destroyedCount++;

          this.events.emit({
            type: 'TANK_DESTROYED',
            tankId: enemy.id,
            team: 'ENEMY',
            playerId: null,
            x: ec.x,
            y: ec.y,
          });
          if (player.playerId !== null) {
            this.score[player.playerId] =
              (this.score[player.playerId] ?? 0) + SCORE_PER_ENEMY;
          }
        }

        this.handleEquipmentDrops(equipmentToCirculate);
        this.events.emit({
          type: 'EXPLOSION',
          kind: 'GRENADE',
          x: pickupCenter.x,
          y: pickupCenter.y,
          radiusPx: HALF_TILE_SIZE * 6,
        });
        this.events.emit({
          type: 'GRENADE_BLAST',
          destroyedCount,
          x: pickupCenter.x,
          y: pickupCenter.y,
        });
        break;
      }
      case 'EXTRA_LIFE':
        player.lives += 1;
        break;
      case 'FIRE_EXTINGUISHER': {
        const clearedCount = this.fireSystem.extinguishAll(this.map);
        this.events.emit({
          type: 'FIRE_EXTINGUISHED',
          clearedCount,
        });
        break;
      }
      case 'MINE_SWEEPER': {
        this.mineRevealTimer = Math.max(
          this.mineRevealTimer,
          MINE_SWEEPER_DURATION,
        );
        let revealedCount = 0;
        for (const mine of this.mines) {
          if (mine.alive && mine.ownerTeam === 'ENEMY' && !mine.detected) {
            mine.detected = true;
            revealedCount++;
            this.events.emit({
              type: 'MINE_DETECTED',
              mineId: mine.id,
              x: mine.x,
              y: mine.y,
            });
          }
        }
        this.events.emit({
          type: 'MINE_SWEEPER_ACTIVATED',
          durationSec: MINE_SWEEPER_DURATION,
          revealedCount,
        });
        break;
      }
    }
  }

  private countTemporaryPickups(): number {
    let count = 0;
    for (const p of this.pickups) {
      if (p.ttl !== null) {
        count++;
      }
    }
    return count;
  }

  private handleDestroyedTanks(
    destroyed: ReadonlyArray<{ tank: Tank; killerPlayerId: PlayerId | null }>,
  ): void {
    for (const { tank, killerPlayerId } of destroyed) {
      if (tank.team === 'ENEMY') {
        if (killerPlayerId !== null) {
          this.score[killerPlayerId] =
            (this.score[killerPlayerId] ?? 0) + SCORE_PER_ENEMY;
        }

        // 1. Specialist weapon drop (40% chance if active temporary pickups < MAX_TEMPORARY_PICKUPS)
        const specWeapon = getSpecialistWeaponDrop(tank.enemyType);
        if (
          specWeapon !== null &&
          this.countTemporaryPickups() < MAX_TEMPORARY_PICKUPS &&
          this.rng.next() < WEAPON_DROP_CHANCE
        ) {
          this.spawnRandomPickup(specWeapon, PICKUP_DEFAULT_TTL);
        }

        // 2. Powerup / Ammo drop:
        //    - Red-flashing elite (isElite): GUARANTEED 1 rarity-weighted powerup drop
        //    - Regular enemy: 25% chance to drop 1 rarity-weighted powerup
        if (this.countTemporaryPickups() < MAX_TEMPORARY_PICKUPS) {
          if (tank.isElite || this.rng.next() < REGULAR_POWERUP_DROP_CHANCE) {
            const powerupKind = rollPowerupKind(this.rng.next());
            this.spawnRandomPickup(powerupKind, PICKUP_DEFAULT_TTL);
          }
        }
      } else if (tank.team === 'PLAYER') {
        tank.lives = Math.max(0, tank.lives - 1);
        if (tank.lives > 0) {
          tank.respawnTimer = PLAYER_RESPAWN_DELAY;
        }
      }
    }
  }

  private triggerGameOver(reason: GameOverReason): void {
    this.status = 'GAME_OVER';
    this.gameOverReason = reason;
    this.events.emit({
      type: 'GAME_OVER',
      reason,
    });
  }

  private clampLevelIndex(index: number): number {
    return Math.max(0, Math.min(this.levels.length - 1, Math.floor(index)));
  }

  private loadLevel(index: number, resetPlayers: boolean): void {
    const level = this.levels[index];
    const prevBaseLives =
      !resetPlayers && this.base ? Math.max(1, this.base.lives) : BASE_INITIAL_LIVES;

    this.rng = new EngineRng(this.baseSeed + index * 97 + 13);
    this.map = TileMap.fromLevel(level);
    this.base = new BaseEagle(level.baseGrid.col, level.baseGrid.row, prevBaseLives);
    this.enemies = [];
    this.projectiles = [];
    this.mines = [];
    this.pickups = [];
    this.fireSystem.clear();
    this.enemyAI = new BasicEnemyAI(level, this.baseSeed + index * 31);
    this.tick = 0;
    this.elapsedSeconds = 0;
    this.accumulator = 0;
    this.spiderWebTimer = 0;
    this.mineRevealTimer = 0;
    this.gameOverReason = null;
    this.events.clear();

    if (level.initialPickups) {
      for (const spec of level.initialPickups) {
        this.pickups.push(
          new Pickup({
            id: `pickup_${this.nextPickupSeq++}`,
            kind: spec.kind,
            col: spec.col,
            row: spec.row,
            ttl: spec.ttl ?? null,
          }),
        );
      }
    }

    const prevPlayersById = new Map<PlayerId, Tank>();
    if (!resetPlayers) {
      for (const p of this.players) {
        if (p.playerId !== null) {
          prevPlayersById.set(p.playerId, p);
        }
      }
    }

    const defaultMg = SECONDARY_WEAPON_CONFIGS.MACHINE_GUN;
    const playerIds: PlayerId[] = this.mode === '2P' ? [1, 2] : [1];
    this.players = playerIds.map((pid) => {
      const sp = level.playerSpawns[pid];
      const prev = prevPlayersById.get(pid);
      const tank = new Tank({
        id: `player_${pid}`,
        team: 'PLAYER',
        playerId: pid,
        x: sp.col * HALF_TILE_SIZE,
        y: sp.row * HALF_TILE_SIZE,
        direction: 'UP',
        lives: prev ? Math.max(1, prev.lives) : PLAYER_INITIAL_LIVES,
        shield: prev ? prev.shield : PLAYER_INITIAL_SHIELD,
        maxShield: PLAYER_MAX_SHIELD,
        primaryLevel: prev ? prev.primaryLevel : 0,
        speedLevel: prev ? prev.speedLevel : 0,
        secondary: prev
          ? prev.secondary
            ? { ...prev.secondary }
            : null
          : {
              type: 'MACHINE_GUN',
              ammo: defaultMg.maxAmmo,
              maxAmmo: defaultMg.maxAmmo,
            },
        equipment: prev?.equipment ?? null,
      });

      const c = tank.getCenter();
      this.events.emit({
        type: 'TANK_SPAWNED',
        tankId: tank.id,
        team: 'PLAYER',
        x: c.x,
        y: c.y,
      });
      return tank;
    });
  }
}
